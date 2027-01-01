import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Download, FileBarChart2, FileSpreadsheet } from 'lucide-react';
import { attendanceService } from '@/services/attendance.service';
import { employeesService } from '@/services/employees.service';
import type { AttendanceRecord, Profile } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { AttendanceStatusBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman } from '@/utils/formatters';
import { computeMonthlyPayrollSummary } from '@/utils/attendanceCalculations';
import { exportToCsv } from '@/utils/csv';
import {
  formatISTDate,
  formatISTTime,
  getISTCurrentYearMonth,
  getISTMonthStartDateString,
  getISTTodayDateString,
} from '@/utils/timezone';

export function AttendanceReportsPage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [monthRecords, setMonthRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [fromDate, setFromDate] = useState(() => getISTMonthStartDateString());
  const [toDate, setToDate] = useState(() => getISTTodayDateString());
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [payrollMonth, setPayrollMonth] = useState(() => getISTCurrentYearMonth());
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const monthStart = `${payrollMonth}-01`;
      const [att, mAtt, profs] = await Promise.all([
        attendanceService.getAllAttendance({
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          userId: selectedUser || undefined,
          limit: 1000,
        }),
        attendanceService.getAllAttendance({
          fromDate: monthStart,
          limit: 1000,
        }),
        employeesService.getAllProfiles(),
      ]);
      setRecords(att);
      setMonthRecords(mAtt);
      setEmployees(profs);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load attendance report');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, selectedUser, payrollMonth]);

  useEffect(() => {
    load();
  }, [load]);

  const totalNet = records.reduce((s, r) => s + (r.net_seconds || 0), 0);
  const totalBreak = records.reduce((s, r) => s + (r.break_seconds || 0), 0);
  const lateCount = records.filter((r) => r.is_late).length;
  const halfDayCount = records.filter((r) => r.is_half_day).length;

  const payrollRows = computeMonthlyPayrollSummary(employees, monthRecords, payrollMonth);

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

  const handleExportPayroll = () => {
    exportToCsv(
      `payroll-summary-${payrollMonth}.csv`,
      ['Employee', 'Email', 'Department', 'Present Days', 'Check-In Sessions', 'Late Days', 'Half Days', 'Break Time', 'Net Working Hours', 'Avg Hours / Day'],
      payrollRows.map((p) => [
        p.fullName,
        p.email,
        p.department,
        p.presentDays,
        p.sessionsCount,
        p.lateDays,
        p.halfDays,
        formatDurationHuman(p.totalBreakSeconds),
        formatDurationHuman(p.totalNetSeconds),
        p.avgHoursPerDay,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#4D2A00]">Attendance &amp; Payroll Reports</h1>
          <p className="text-sm text-[#7A6A58] mt-0.5">Monthly payroll summary sheet, detailed attendance filters, and CSV exports.</p>
        </div>
        <Button variant="outline" onClick={handleExport} icon={<Download className="h-4 w-4" />} disabled={records.length === 0}>
          Export Detailed CSV
        </Button>
      </div>

      {/* Monthly Payroll Summary Sheet */}
      <Card className="overflow-hidden">
        <CardHeader
          title="Monthly Payroll / Attendance Summary Sheet"
          subtitle="Aggregated per employee across all daily check-ins (IST)"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={payrollMonth}
                onChange={(e) => setPayrollMonth(e.target.value)}
                aria-label="Payroll month"
                className="h-8.5 px-2.5 text-xs bg-white border border-[#E8DFD3] rounded-lg"
              />
              <Button size="sm" onClick={handleExportPayroll} icon={<FileSpreadsheet className="h-3.5 w-3.5" />} disabled={payrollRows.length === 0}>
                Export Payroll CSV
              </Button>
            </div>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E8DFD3] bg-[#FDFBF7] text-[11px] font-semibold uppercase tracking-wider text-[#7A6A58]">
                <th className="py-3 px-5">Employee</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Present Days</th>
                <th className="py-3 px-4">Sessions</th>
                <th className="py-3 px-4">Late Days</th>
                <th className="py-3 px-4">Half Days</th>
                <th className="py-3 px-4">Break Time</th>
                <th className="py-3 px-4">Net Working</th>
                <th className="py-3 px-5 text-right">Avg / Day</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD3]">
              {payrollRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-xs text-[#7A6A58]">
                    No active employees found.
                  </td>
                </tr>
              ) : (
                payrollRows.map((p) => (
                  <tr key={p.userId} className="hover:bg-[#FDFBF7]/70">
                    <td className="py-3 px-5">
                      <p className="font-semibold text-[#4D2A00] text-xs">{p.fullName}</p>
                      <p className="text-[11px] text-[#7A6A58]">{p.email}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#7A6A58]">{p.department}</td>
                    <td className="py-3 px-4 text-xs font-semibold tabular-nums">{p.presentDays}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{p.sessionsCount}</td>
                    <td className="py-3 px-4 text-xs tabular-nums text-[#D97706]">{p.lateDays}</td>
                    <td className="py-3 px-4 text-xs tabular-nums text-[#EF4444]">{p.halfDays}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{formatDurationHuman(p.totalBreakSeconds)}</td>
                    <td className="py-3 px-4 text-xs font-bold text-[#16A34A] tabular-nums">{formatDurationHuman(p.totalNetSeconds)}</td>
                    <td className="py-3 px-5 text-xs font-medium text-right tabular-nums">{p.avgHoursPerDay}h</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Detailed Date-Range Filter */}
      <Card className="p-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs font-medium text-[#7A6A58] mb-1">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-9.5 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#7A6A58] mb-1">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-9.5 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#7A6A58] mb-1">Employee</label>
          <select
            value={selectedUser}
            onChange={(e) => setSelectedUser(e.target.value)}
            className="h-9.5 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg min-w-44"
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
          <p className="text-xs text-[#7A6A58]">Total Net Hours</p>
          <p className="text-xl font-bold text-[#4D2A00] mt-1 tabular-nums">{formatDurationHuman(totalNet)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#7A6A58]">Total Break Duration</p>
          <p className="text-xl font-bold text-[#D97706] mt-1 tabular-nums">{formatDurationHuman(totalBreak)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#7A6A58]">Late Arrivals</p>
          <p className="text-xl font-bold text-[#4D2A00] mt-1 tabular-nums">{lateCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#7A6A58]">Half Days</p>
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
                <tr className="border-b border-[#E8DFD3] bg-[#FDFBF7] text-[11px] font-semibold uppercase tracking-wider text-[#7A6A58]">
                  <th className="py-3 px-5">Employee</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Check In</th>
                  <th className="py-3 px-4">Check Out</th>
                  <th className="py-3 px-4">Break</th>
                  <th className="py-3 px-4">Net</th>
                  <th className="py-3 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD3]">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FDFBF7]/70">
                    <td className="py-3 px-5 font-medium text-[#4D2A00]">{r.profile?.full_name ?? '—'}</td>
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
