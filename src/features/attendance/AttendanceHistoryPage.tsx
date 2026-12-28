import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Download, History } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { attendanceService } from '@/services/attendance.service';
import type { AttendanceRecord } from '@/types/database.types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { AttendanceStatusBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman } from '@/utils/formatters';
import { computeAttendancePeriodSummary } from '@/utils/attendanceCalculations';
import { exportToCsv } from '@/utils/csv';
import { formatISTDate, formatISTTime, getISTTodayDateString } from '@/utils/timezone';

export function AttendanceHistoryPage() {
  const { user } = useAuth();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const hist = await attendanceService.getMyAttendanceHistory(user.id, 500);
      setRecords(hist);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load history');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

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

  const periods = computeAttendancePeriodSummary(records, getISTTodayDateString());

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#4D2A00]">Attendance History</h1>
          <p className="text-sm text-[#7A6A58] mt-0.5">Review your historical attendance and export CSV reports.</p>
        </div>
        <Button variant="outline" onClick={handleExport} icon={<Download className="h-4 w-4" />} disabled={records.length === 0}>
          Export CSV
        </Button>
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
                <tr className="border-b border-[#E8DFD3] bg-[#FDFBF7] text-[11px] font-semibold uppercase tracking-wider text-[#7A6A58]">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Check In</th>
                  <th className="py-3 px-4">Check Out</th>
                  <th className="py-3 px-4">Gross</th>
                  <th className="py-3 px-4">Break</th>
                  <th className="py-3 px-4">Net</th>
                  <th className="py-3 px-4">Flags</th>
                  <th className="py-3 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD3]">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FDFBF7]/70">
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
                        {!r.is_late && !r.is_half_day && <span className="text-[#A39585]">—</span>}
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
    </div>
  );
}
