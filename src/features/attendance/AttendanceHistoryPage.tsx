import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Download, FileEdit, History } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { attendanceService } from '@/services/attendance.service';
import { correctionRequestSchema } from '@/validation/schemas';
import type { AttendanceCorrectionRequest, AttendanceRecord } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { AttendanceStatusBadge, CorrectionStatusBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman } from '@/utils/formatters';
import { exportToCsv } from '@/utils/csv';
import {
  formatISTDate,
  formatISTDateTime,
  formatISTTime,
  istDatetimeLocalToUTCISO,
  toISTDatetimeLocalValue,
} from '@/utils/timezone';

type CorrectionValues = {
  attendance_id: string;
  requested_check_in: string;
  requested_check_out?: string;
  reason: string;
};

export function AttendanceHistoryPage() {
  const { user } = useAuth();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [corrections, setCorrections] = useState<AttendanceCorrectionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const form = useForm<CorrectionValues>({
    resolver: zodResolver(correctionRequestSchema),
    defaultValues: { attendance_id: '', requested_check_in: '', requested_check_out: '', reason: '' },
  });

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [hist, reqs] = await Promise.all([
        attendanceService.getMyAttendanceHistory(user.id, 90),
        attendanceService.getCorrectionRequests(user.id),
      ]);
      setRecords(hist);
      setCorrections(reqs);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load history');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const openCorrectionFor = (att: AttendanceRecord) => {
    form.reset({
      attendance_id: att.id,
      requested_check_in: toISTDatetimeLocalValue(att.check_in_at),
      requested_check_out: att.check_out_at ? toISTDatetimeLocalValue(att.check_out_at) : '',
      reason: '',
    });
    setModalOpen(true);
  };

  const onSubmitCorrection = async (values: CorrectionValues) => {
    if (!user) return;
    try {
      await attendanceService.createCorrectionRequest({
        attendance_id: values.attendance_id,
        user_id: user.id,
        requested_check_in: istDatetimeLocalToUTCISO(values.requested_check_in),
        requested_check_out: values.requested_check_out
          ? istDatetimeLocalToUTCISO(values.requested_check_out)
          : null,
        reason: values.reason,
      });
      toast.success('Correction request submitted for admin review');
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit correction request');
    }
  };

  const handleExport = () => {
    exportToCsv(
      'my-attendance-history.csv',
      ['Date', 'Check In (IST)', 'Check Out (IST)', 'Gross', 'Break', 'Net', 'Late', 'Half Day', 'Status'],
      records.map((r) => [
        formatISTDate(r.work_date),
        formatISTTime(r.check_in_at),
        formatISTTime(r.check_out_at),
        formatDurationHuman(r.gross_seconds),
        formatDurationHuman(r.break_seconds),
        formatDurationHuman(r.net_seconds),
        r.is_late ? 'Yes' : 'No',
        r.is_half_day ? 'Yes' : 'No',
        r.status,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Attendance History</h1>
          <p className="text-sm text-[#64748B] mt-0.5">Review your historical attendance and submit correction requests.</p>
        </div>
        <Button variant="outline" onClick={handleExport} icon={<Download className="h-4 w-4" />} disabled={records.length === 0}>
          Export CSV
        </Button>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : records.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="No attendance records"
          description="Your daily check-ins and check-outs will appear here."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Check In</th>
                  <th className="py-3 px-4">Check Out</th>
                  <th className="py-3 px-4">Gross</th>
                  <th className="py-3 px-4">Break</th>
                  <th className="py-3 px-4">Net</th>
                  <th className="py-3 px-4">Flags</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Correction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFC]/60">
                    <td className="py-3 px-5 font-medium tabular-nums">{formatISTDate(r.work_date)}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{formatISTTime(r.check_in_at)}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{formatISTTime(r.check_out_at)}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{formatDurationHuman(r.gross_seconds)}</td>
                    <td className="py-3 px-4 text-xs tabular-nums text-[#D97706]">{formatDurationHuman(r.break_seconds)}</td>
                    <td className="py-3 px-4 text-xs font-semibold tabular-nums">{formatDurationHuman(r.net_seconds)}</td>
                    <td className="py-3 px-4 text-xs">
                      <div className="flex items-center gap-1">
                        {r.is_late && <span className="px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#D97706] text-[10px] font-semibold">Late</span>}
                        {r.is_half_day && <span className="px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#DC2626] text-[10px] font-semibold">Half-day</span>}
                        {!r.is_late && !r.is_half_day && <span className="text-[#94A3B8]">—</span>}
                      </div>
                    </td>
                    <td className="py-3 px-4"><AttendanceStatusBadge status={r.status} /></td>
                    <td className="py-3 px-5 text-right">
                      <Button size="sm" variant="ghost" onClick={() => openCorrectionFor(r)} icon={<FileEdit className="h-3.5 w-3.5" />}>
                        Request
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {corrections.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader title="My Correction Requests" subtitle="Admin review status" />
          <div className="divide-y divide-[#E2E8F0]">
            {corrections.map((c) => (
              <div key={c.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-[#172033]">
                    Requested: {formatISTDateTime(c.requested_check_in)} → {formatISTDateTime(c.requested_check_out)}
                  </p>
                  <p className="text-[#64748B] mt-0.5">Reason: {c.reason}</p>
                  {c.review_notes && <p className="text-[#2563EB] mt-0.5">Admin note: {c.review_notes}</p>}
                </div>
                <CorrectionStatusBadge status={c.status} />
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Request Attendance Correction" subtitle="Times are in Asia/Kolkata (IST)">
        <form onSubmit={form.handleSubmit(onSubmitCorrection)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Requested Check-In (IST)</label>
            <input
              type="datetime-local"
              {...form.register('requested_check_in')}
              className="w-full h-10 px-3 text-sm border border-[#E2E8F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Requested Check-Out (IST)</label>
            <input
              type="datetime-local"
              {...form.register('requested_check_out')}
              className="w-full h-10 px-3 text-sm border border-[#E2E8F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Reason</label>
            <textarea
              rows={3}
              placeholder="Explain why this attendance record needs correction..."
              {...form.register('reason')}
              className="w-full p-3 text-sm border border-[#E2E8F0] rounded-lg"
            />
            {form.formState.errors.reason && (
              <p className="text-xs text-[#EF4444] mt-1">{form.formState.errors.reason.message}</p>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={form.formState.isSubmitting}>Submit Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
