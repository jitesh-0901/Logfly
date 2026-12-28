import { useCallback, useEffect, useState } from 'react';
import { Coffee, Clock } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { attendanceService } from '@/services/attendance.service';
import type { AttendanceRecord } from '@/types/database.types';
import { AttendanceWidget } from '@/features/attendance/AttendanceWidget';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { AttendanceStatusBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman } from '@/utils/formatters';
import { formatISTDate, formatISTTime, getISTTodayDateString } from '@/utils/timezone';

export function MyAttendancePage() {
  const { user } = useAuth();
  const [recent, setRecent] = useState<AttendanceRecord[]>([]);
  const [openAttendance, setOpenAttendance] = useState<AttendanceRecord | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const [hist, open] = await Promise.all([
      attendanceService.getMyAttendanceHistory(user.id, 14),
      attendanceService.getOpenAttendance(user.id),
    ]);
    setRecent(hist);
    setOpenAttendance(open);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const today = getISTTodayDateString();
  const todayRecord = openAttendance ?? (recent[0]?.work_date === today ? recent[0] : null);
  const todayBreaks = todayRecord?.breaks ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">My Attendance</h1>
        <p className="text-sm text-[#64748B] mt-0.5">Server-verified check-in, breaks, and daily working hours (Asia/Kolkata).</p>
      </div>

      <AttendanceWidget onStateChange={load} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Today's Break Log" subtitle="All breaks deducted from gross working time" />
          <div className="p-5">
            {todayBreaks.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#64748B] flex flex-col items-center gap-2">
                <Coffee className="h-5 w-5 text-[#94A3B8]" />
                No breaks recorded for the current session.
              </div>
            ) : (
              <div className="space-y-3">
                {todayBreaks.map((b) => (
                  <div key={b.id} className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div>
                      <p className="text-xs font-semibold text-[#172033] capitalize">{b.break_type} Break</p>
                      <p className="text-[11px] text-[#64748B] tabular-nums mt-0.5">
                        {formatISTTime(b.start_at)} — {b.end_at ? formatISTTime(b.end_at) : 'Active'}
                      </p>
                    </div>
                    <Badge tone={b.end_at ? 'neutral' : 'warning'}>
                      {b.end_at ? formatDurationHuman(b.duration_seconds) : 'In Progress'}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Recent Daily Summary" subtitle="Last 14 attendance days" />
          <div className="divide-y divide-[#E2E8F0]">
            {recent.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#64748B] flex flex-col items-center gap-2">
                <Clock className="h-5 w-5 text-[#94A3B8]" />
                No attendance history yet.
              </div>
            ) : (
              recent.slice(0, 7).map((a) => (
                <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#172033] tabular-nums">{formatISTDate(a.work_date)}</p>
                    <p className="text-[#64748B] tabular-nums">
                      {formatISTTime(a.check_in_at)} – {formatISTTime(a.check_out_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-[#172033] tabular-nums">
                      {formatDurationHuman(a.net_seconds)}
                    </span>
                    <AttendanceStatusBadge status={a.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
