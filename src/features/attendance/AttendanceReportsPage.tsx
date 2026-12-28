import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Download, FileBarChart2 } from 'lucide-react';
import { attendanceService } from '@/services/attendance.service';
import { employeesService } from '@/services/employees.service';
import type { AttendanceRecord, Profile } from '@/types/database.types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { AttendanceStatusBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman } from '@/utils/formatters';
import { exportToCsv } from '@/utils/csv';
import { formatISTDate, formatISTTime, getISTTodayDateString } from '@/utils/timezone';

export function AttendanceReportsPage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [toDate, setToDate] = useState(() => getISTTodayDateString());
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [att, profs] = await Promise.all([
        attendanceService.getAllAttendance({
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          userId: selectedUser || undefined,
          limit: 500,
        }),
        employeesService.getAllProfiles(),
      ]);
      setRecords(att);
      setEmployees(profs);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load attendance report');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, selectedUser]);

  useEffect(() => {
    load();
  }, [load]);

  const totalNet = records.reduce((s, r) => s + (r.net_seconds || 0), 0);
  const totalBreak = records.reduce((s, r) => s + (r.break_seconds || 0), 0);
  const lateCount = records.filter((r) => r.is_late).length;
  const halfDayCount = records.filter((r) => r.is_half_day).length;

  const handleExport = () => {
    exportToCsv(
      `attendance-report-${fromDate}-to-${toDate}.csv`,
      ['Employee', 'Email', 'Date', 'Check In', 'Check Out', 'Gross', 'Break', 'Net', 'Late', 'Half Day', 'Status'],
      records.map((r) => [
        r.profile?.full_name ?? '',
        r.profile?.email ?? '',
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
          <h1 className="text-2xl font-bold text-[#172033]">Attendance Reports</h1>
          <p className="text-sm text-[#64748B] mt-0.5">Filter daily, weekly, and monthly attendance and export CSV.</p>
        </div>
        <Button variant="outline" onClick={handleExport} icon={<Download className="h-4 w-4" />} disabled={records.length === 0}>
          Export CSV
        </Button>
      </div>

      <Card className="p-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs font-medium text-[#64748B] mb-1">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-9.5 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#64748B] mb-1">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-9.5 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#64748B] mb-1">Employee</label>
          <select
            value={selectedUser}
            onChange={(e) => setSelectedUser(e.target.value)}
            className="h-9.5 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg min-w-44"
          >
            <option value="">All Employees</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>{e.full_name}</option>
            ))}
          </select>
        </div>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs text-[#64748B]">Total Net Hours</p>
          <p className="text-xl font-bold text-[#172033] mt-1 tabular-nums">{formatDurationHuman(totalNet)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#64748B]">Total Break Duration</p>
          <p className="text-xl font-bold text-[#D97706] mt-1 tabular-nums">{formatDurationHuman(totalBreak)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#64748B]">Late Arrivals</p>
          <p className="text-xl font-bold text-[#172033] mt-1 tabular-nums">{lateCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#64748B]">Half Days</p>
          <p className="text-xl font-bold text-[#EF4444] mt-1 tabular-nums">{halfDayCount}</p>
        </Card>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : records.length === 0 ? (
        <EmptyState
          icon={<FileBarChart2 className="h-5 w-5" />}
          title="No matching records"
          description="Try widening the date range or selecting all employees."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="py-3 px-5">Employee</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Check In</th>
                  <th className="py-3 px-4">Check Out</th>
                  <th className="py-3 px-4">Break</th>
                  <th className="py-3 px-4">Net</th>
                  <th className="py-3 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFC]/60">
                    <td className="py-3 px-5 font-medium text-[#172033]">{r.profile?.full_name ?? '—'}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{formatISTDate(r.work_date)}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{formatISTTime(r.check_in_at)}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{formatISTTime(r.check_out_at)}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{formatDurationHuman(r.break_seconds)}</td>
                    <td className="py-3 px-4 text-xs font-semibold tabular-nums">{formatDurationHuman(r.net_seconds)}</td>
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
