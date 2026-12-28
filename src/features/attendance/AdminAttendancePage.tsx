import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CalendarCheck, Check, X } from 'lucide-react';
import { attendanceService } from '@/services/attendance.service';
import { employeesService } from '@/services/employees.service';
import type { AttendanceCorrectionRequest, AttendanceRecord, Profile } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { AttendanceStatusBadge, CorrectionStatusBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman } from '@/utils/formatters';
import { computeAttendancePeriodSummary } from '@/utils/attendanceCalculations';
import { formatISTDate, formatISTDateTime, formatISTTime, getISTTodayDateString } from '@/utils/timezone';

export function AdminAttendancePage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [employeeFilter, setEmployeeFilter] = useState<string>('ALL');
  const [corrections, setCorrections] = useState<AttendanceCorrectionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewingReq, setReviewingReq] = useState<AttendanceCorrectionRequest | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const [att, reqs, emps] = await Promise.all([
        attendanceService.getAllAttendance({ limit: 1000 }),
        attendanceService.getCorrectionRequests(),
        employeesService.getAllProfiles(),
      ]);
      setRecords(att);
      setCorrections(reqs);
      setEmployees(emps.filter((e) => e.is_active));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load attendance');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleReview = async (decision: 'approved' | 'rejected') => {
    if (!reviewingReq) return;
    setSubmitting(true);
    try {
      await attendanceService.reviewCorrectionRequest(reviewingReq.id, decision, reviewNotes);
      toast.success(`Correction request ${decision}`);
      setReviewingReq(null);
      setReviewNotes('');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to review request');
    } finally {
      setSubmitting(false);
    }
  };

  const pendingCorrections = corrections.filter((c) => c.status === 'pending');
  const filteredRecords = records.filter((r) => employeeFilter === 'ALL' || r.user_id === employeeFilter);
  const periods = computeAttendancePeriodSummary(filteredRecords, getISTTodayDateString());

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#4D2A00]">Attendance Oversight</h1>
          <p className="text-sm text-[#7A6A58] mt-0.5">Employee-wise attendance calculations, breaks, and correction approvals.</p>
        </div>
        <select
          value={employeeFilter}
          onChange={(e) => setEmployeeFilter(e.target.value)}
          aria-label="Filter attendance by employee"
          className="h-9.5 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg min-w-48"
        >
          <option value="ALL">All Employees</option>
          {employees.map((e) => (
            <option key={e.id} value={e.id}>{e.full_name}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-[11px] font-medium text-[#7A6A58]">1 Day (Today IST)</p>
          <p className="text-xl font-bold text-[#4D2A00] mt-1 tabular-nums">{formatDurationHuman(periods.day1.netSeconds)}</p>
          <p className="text-[11px] text-[#7A6A58] mt-0.5 tabular-nums">{periods.day1.sessions} session(s)</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-medium text-[#7A6A58]">1 Week (Last 7 Days)</p>
          <p className="text-xl font-bold text-[#2563EB] mt-1 tabular-nums">{formatDurationHuman(periods.week1.netSeconds)}</p>
          <p className="text-[11px] text-[#7A6A58] mt-0.5 tabular-nums">{periods.week1.sessions} session(s)</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-medium text-[#7A6A58]">1 Month (Last 30 Days)</p>
          <p className="text-xl font-bold text-[#14B8A6] mt-1 tabular-nums">{formatDurationHuman(periods.month1.netSeconds)}</p>
          <p className="text-[11px] text-[#7A6A58] mt-0.5 tabular-nums">{periods.month1.sessions} session(s)</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-medium text-[#7A6A58]">1 Year (Last 365 Days)</p>
          <p className="text-xl font-bold text-[#16A34A] mt-1 tabular-nums">{formatDurationHuman(periods.year1.netSeconds)}</p>
          <p className="text-[11px] text-[#7A6A58] mt-0.5 tabular-nums">{periods.year1.sessions} session(s)</p>
        </Card>
      </div>

      {pendingCorrections.length > 0 && (
        <Card className="overflow-hidden border-[#FDE68A]">
          <CardHeader
            title={`Pending Correction Requests (${pendingCorrections.length})`}
            subtitle="Approve or reject employee attendance adjustments"
          />
          <div className="divide-y divide-[#E2E8F0]">
            {pendingCorrections.map((c) => (
              <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-[#172033]">
                    {c.profile?.full_name ?? 'Employee'} · {formatISTDate(c.attendance?.work_date)}
                  </p>
                  <p className="text-[#64748B]">
                    Requested: <span className="font-medium text-[#172033]">{formatISTDateTime(c.requested_check_in)}</span> →{' '}
                    <span className="font-medium text-[#172033]">{formatISTDateTime(c.requested_check_out)}</span>
                  </p>
                  <p className="text-[#64748B]">Reason: {c.reason}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setReviewingReq(c);
                      setReviewNotes('');
                    }}
                  >
                    Review
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {loading ? (
        <TableSkeleton rows={6} />
      ) : records.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck className="h-5 w-5" />}
          title="No attendance records yet"
          description="Employee check-ins will appear here in real time."
        />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader title="Recent Attendance Logs" subtitle="All times displayed in Asia/Kolkata" />
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="py-3 px-5">Employee</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">In</th>
                  <th className="py-3 px-4">Out</th>
                  <th className="py-3 px-4">Break</th>
                  <th className="py-3 px-4">Net</th>
                  <th className="py-3 px-4">Flags</th>
                  <th className="py-3 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFC]/60">
                    <td className="py-3 px-5 font-medium text-[#172033]">{r.profile?.full_name ?? '—'}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{formatISTDate(r.work_date)}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{formatISTTime(r.check_in_at)}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{formatISTTime(r.check_out_at)}</td>
                    <td className="py-3 px-4 text-xs tabular-nums text-[#D97706]">{formatDurationHuman(r.break_seconds)}</td>
                    <td className="py-3 px-4 text-xs font-semibold tabular-nums">{formatDurationHuman(r.net_seconds)}</td>
                    <td className="py-3 px-4 text-xs">
                      <div className="flex items-center gap-1">
                        {r.is_late && <span className="px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#D97706] text-[10px] font-semibold">Late</span>}
                        {r.is_half_day && <span className="px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#DC2626] text-[10px] font-semibold">Half-day</span>}
                        {!r.is_late && !r.is_half_day && <span className="text-[#94A3B8]">—</span>}
                      </div>
                    </td>
                    <td className="py-3 px-5"><AttendanceStatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {corrections.filter((c) => c.status !== 'pending').length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader title="Reviewed Corrections" />
          <div className="divide-y divide-[#E2E8F0]">
            {corrections
              .filter((c) => c.status !== 'pending')
              .slice(0, 10)
              .map((c) => (
                <div key={c.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-semibold text-[#172033]">{c.profile?.full_name}</span> · {c.reason}
                  </div>
                  <CorrectionStatusBadge status={c.status} />
                </div>
              ))}
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(reviewingReq)}
        onClose={() => setReviewingReq(null)}
        title="Review Correction Request"
        subtitle={reviewingReq?.profile?.full_name}
      >
        {reviewingReq && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1.5">
              <p><span className="text-[#64748B]">Requested Check-In:</span> <strong>{formatISTDateTime(reviewingReq.requested_check_in)}</strong></p>
              <p><span className="text-[#64748B]">Requested Check-Out:</span> <strong>{formatISTDateTime(reviewingReq.requested_check_out)}</strong></p>
              <p><span className="text-[#64748B]">Reason:</span> {reviewingReq.reason}</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Review Notes (optional)</label>
              <textarea
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Add approval or rejection notes..."
                className="w-full p-3 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="danger"
                loading={submitting}
                onClick={() => handleReview('rejected')}
                icon={<X className="h-4 w-4" />}
              >
                Reject
              </Button>
              <Button
                variant="success"
                loading={submitting}
                onClick={() => handleReview('approved')}
                icon={<Check className="h-4 w-4" />}
              >
                Approve &amp; Recalculate
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
