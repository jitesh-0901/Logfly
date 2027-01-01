import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Coffee, LogIn, LogOut, Play, Clock } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { attendanceService } from '@/services/attendance.service';
import { useServerTimer } from '@/hooks/useServerTimer';
import type { AttendanceRecord, BreakRecord, BreakType } from '@/types/database.types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { AttendanceStatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { formatTimerHMS } from '@/utils/formatters';
import { formatISTTime } from '@/utils/timezone';

export function AttendanceWidget({ onStateChange }: { onStateChange?: () => void }) {
  const { user } = useAuth();
  const [attendance, setAttendance] = useState<AttendanceRecord | null>(null);
  const [activeBreak, setActiveBreak] = useState<BreakRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [breakType, setBreakType] = useState<BreakType>('short');
  const [confirmCheckout, setConfirmCheckout] = useState(false);

  const loadState = useCallback(async () => {
    if (!user) return;
    try {
      const [openAtt, openBrk] = await Promise.all([
        attendanceService.getOpenAttendance(user.id),
        attendanceService.getActiveBreak(user.id),
      ]);
      setAttendance(openAtt);
      setActiveBreak(openBrk);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load attendance state');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const activeBreakElapsed = useServerTimer(activeBreak?.start_at ?? null, 0);
  const closedBreaksSeconds = attendance?.break_seconds ?? 0;
  const totalBreakSeconds = closedBreaksSeconds + (activeBreak ? activeBreakElapsed : 0);

  // Net working seconds = (now - check_in_at) - totalBreakSeconds
  const netWorkSeconds = useServerTimer(
    attendance?.check_in_at ?? null,
    0,
    totalBreakSeconds
  );

  const handleCheckIn = async () => {
    setActing(true);
    try {
      await attendanceService.checkIn();
      toast.success('Checked in! Have a productive day.');
      await loadState();
      onStateChange?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Check-in failed');
    } finally {
      setActing(false);
    }
  };

  const handleStartBreak = async () => {
    setActing(true);
    try {
      await attendanceService.startBreak(breakType);
      toast.info('Break started. Active task timers paused if configured.');
      await loadState();
      onStateChange?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not start break');
    } finally {
      setActing(false);
    }
  };

  const handleEndBreak = async () => {
    setActing(true);
    try {
      await attendanceService.endBreak();
      toast.success('Break ended. You may resume your task when ready.');
      await loadState();
      onStateChange?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not end break');
    } finally {
      setActing(false);
    }
  };

  const handleCheckOut = async () => {
    setActing(true);
    try {
      await attendanceService.checkOut();
      toast.success('Checked out successfully. Attendance saved.');
      setConfirmCheckout(false);
      await loadState();
      onStateChange?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Check-out failed');
    } finally {
      setActing(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-6 animate-pulse">
        <div className="h-6 w-40 bg-[#E2E8F0] rounded mb-4" />
        <div className="h-12 w-48 bg-[#E2E8F0] rounded" />
      </Card>
    );
  }

  return (
    <>
      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold text-[#172033]">Today&apos;s Attendance</h2>
              {attendance ? (
                <AttendanceStatusBadge status={attendance.status} />
              ) : (
                <span className="text-xs font-medium text-[#64748B] bg-[#F1F5F9] px-2.5 py-0.5 rounded-full">
                  Not Checked In
                </span>
              )}
            </div>

            {attendance ? (
              <div className="mt-3 flex flex-wrap items-baseline gap-6">
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B]">Net Working Time</p>
                  <motion.p
                    key={attendance.status}
                    initial={{ opacity: 0.7, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-3xl font-bold text-[#172033] tabular-nums mt-0.5"
                  >
                    {formatTimerHMS(netWorkSeconds)}
                  </motion.p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B]">Break Time</p>
                  <p className="text-lg font-semibold text-[#F59E0B] tabular-nums mt-0.5">
                    {formatTimerHMS(totalBreakSeconds)}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B]">Checked In (IST)</p>
                  <p className="text-sm font-medium text-[#172033] tabular-nums mt-1 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#64748B]" />
                    {formatISTTime(attendance.check_in_at)}
                    {attendance.is_late && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]">
                        Late
                      </span>
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#64748B] mt-2">
                Start your workday to enable attendance tracking and task timers.
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 w-full sm:w-auto shrink-0">
            {!attendance && (
              <Button size="lg" className="w-full sm:w-auto" onClick={handleCheckIn} loading={acting} icon={<LogIn className="h-4 w-4" />}>
                Check In
              </Button>
            )}

            {attendance && attendance.status === 'checked_in' && (
              <>
                <select
                  value={breakType}
                  onChange={(e) => setBreakType(e.target.value as BreakType)}
                  aria-label="Break type"
                  className="h-11 sm:h-9.5 px-3 text-xs font-medium bg-[#F8FAFC] border border-[#E8DFD3] rounded-lg text-[#4D2A00]"
                >
                  <option value="short">Short Break</option>
                  <option value="lunch">Lunch Break</option>
                  <option value="personal">Personal Break</option>
                </select>
                <Button
                  variant="outline"
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0"
                  onClick={handleStartBreak}
                  loading={acting}
                  icon={<Coffee className="h-4 w-4 text-[#F59E0B]" />}
                >
                  Start Break
                </Button>
                <Button
                  variant="danger"
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0"
                  onClick={() => setConfirmCheckout(true)}
                  disabled={acting}
                  icon={<LogOut className="h-4 w-4" />}
                >
                  Check Out
                </Button>
              </>
            )}

            {attendance && attendance.status === 'on_break' && (
              <Button
                variant="success"
                size="lg"
                className="w-full sm:w-auto"
                onClick={handleEndBreak}
                loading={acting}
                icon={<Play className="h-4 w-4" />}
              >
                End Break
              </Button>
            )}
          </div>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmCheckout}
        onClose={() => setConfirmCheckout(false)}
        onConfirm={handleCheckOut}
        title="Confirm Check Out"
        description="Checking out will close today's attendance, stop any active task timer, and calculate your final net working hours."
        confirmLabel="Check Out Now"
        variant="danger"
        loading={acting}
      />
    </>
  );
}
