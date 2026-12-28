import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Pause, Play, Timer } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { tasksService } from '@/services/tasks.service';
import { useServerTimer } from '@/hooks/useServerTimer';
import type { TaskRecord, TaskTimeLog } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { TaskStatusBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman, formatTimerHMS } from '@/utils/formatters';
import { formatISTDateTime } from '@/utils/timezone';

export function TimeTrackerPage() {
  const { user } = useAuth();
  const [activeTimer, setActiveTimer] = useState<TaskTimeLog | null>(null);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [logs, setLogs] = useState<TaskTimeLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [timer, myTasks, myLogs] = await Promise.all([
        tasksService.getActiveTimer(user.id),
        tasksService.getMyTasks(user.id),
        tasksService.getMyTimeLogs(user.id, 30),
      ]);
      setActiveTimer(timer);
      setTasks(myTasks);
      setLogs(myLogs);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load time tracker');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const activeSessionSeconds = useServerTimer(activeTimer?.start_at ?? null, 0);

  const handleStart = async (taskId: string) => {
    setActing(true);
    try {
      await tasksService.startTimer(taskId);
      toast.success('Timer started');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not start timer');
    } finally {
      setActing(false);
    }
  };

  const handlePause = async () => {
    if (!activeTimer) return;
    setActing(true);
    try {
      await tasksService.pauseTimer(activeTimer.task_id);
      toast.info('Timer paused');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not pause timer');
    } finally {
      setActing(false);
    }
  };

  const eligibleTasks = tasks.filter((t) => ['Accepted', 'Paused', 'Revision Required'].includes(t.status));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">Time Tracker</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          One active timer per employee. Recovers automatically on refresh using server timestamps.
        </p>
      </div>

      <Card className="p-6">
        {loading ? (
          <div className="h-16 bg-[#F1F5F9] rounded-xl animate-pulse" />
        ) : activeTimer ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Badge tone="teal">Active Session</Badge>
                <span className="text-xs text-[#64748B]">Started {formatISTDateTime(activeTimer.start_at)}</span>
              </div>
              <h2 className="text-lg font-bold text-[#172033] mt-1.5">{activeTimer.task?.title}</h2>
            </div>
            <div className="flex items-center gap-4">
              <p className="text-3xl font-bold text-[#2563EB] tabular-nums">{formatTimerHMS(activeSessionSeconds)}</p>
              <Button variant="outline" loading={acting} onClick={handlePause} icon={<Pause className="h-4 w-4 text-[#F59E0B]" />}>
                Pause
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#64748B]">
                <Timer className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#172033]">No active task timer</p>
                <p className="text-xs text-[#64748B]">Select an accepted or paused task below to start tracking.</p>
              </div>
            </div>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Ready to Track" subtitle="Accepted, Paused, or Revision Required tasks" />
          <div className="p-5 space-y-3">
            {eligibleTasks.length === 0 ? (
              <EmptyState
                icon={<Timer className="h-5 w-5" />}
                title="No tasks ready"
                description="Accept an assigned task first to start tracking time."
              />
            ) : (
              eligibleTasks.map((t) => (
                <div key={t.id} className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#172033] truncate">{t.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <TaskStatusBadge status={t.status} />
                      <span className="text-xs text-[#64748B] tabular-nums">{formatDurationHuman(t.actual_seconds)}</span>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="success"
                    disabled={Boolean(activeTimer) || acting}
                    onClick={() => handleStart(t.id)}
                    icon={<Play className="h-3.5 w-3.5" />}
                  >
                    Start
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Recent Time Logs" subtitle="Last 30 server-recorded sessions" />
          <div className="divide-y divide-[#E2E8F0]">
            {logs.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#64748B]">No sessions recorded yet.</p>
            ) : (
              logs.map((l) => (
                <div key={l.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#172033] truncate">{l.task?.title ?? 'Task'}</p>
                    <p className="text-[#64748B] tabular-nums">{formatISTDateTime(l.start_at)}</p>
                  </div>
                  <span className="font-semibold text-[#172033] tabular-nums shrink-0">
                    {l.end_at ? formatDurationHuman(l.duration_seconds) : 'Running'}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
