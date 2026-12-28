import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Check, ClipboardList, Clock, Pause, Play, Search, ArrowRight } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { tasksService } from '@/services/tasks.service';
import type { TaskRecord, TaskTimeLog } from '@/types/database.types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { PriorityBadge, TaskStatusBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman } from '@/utils/formatters';
import { formatISTDateTime } from '@/utils/timezone';

export function MyTasksPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [activeTimer, setActiveTimer] = useState<TaskTimeLog | null>(null);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [search, setSearch] = useState(searchParams.get('q') ?? '');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [list, timer] = await Promise.all([
        tasksService.getMyTasks(user.id),
        tasksService.getActiveTimer(user.id),
      ]);
      setTasks(list);
      setActiveTimer(timer);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAccept = async (taskId: string) => {
    setActingId(taskId);
    try {
      await tasksService.acceptTask(taskId);
      toast.success('Task accepted');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not accept task');
    } finally {
      setActingId(null);
    }
  };

  const handleStart = async (taskId: string) => {
    setActingId(taskId);
    try {
      await tasksService.startTimer(taskId);
      toast.success('Task timer started');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not start timer');
    } finally {
      setActingId(null);
    }
  };

  const handlePause = async (taskId: string) => {
    setActingId(taskId);
    try {
      await tasksService.pauseTimer(taskId);
      toast.info('Task timer paused');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not pause timer');
    } finally {
      setActingId(null);
    }
  };

  const filtered = tasks.filter((t) => t.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">My Tasks</h1>
          <p className="text-sm text-[#64748B] mt-0.5">Accept tasks, track server-verified work time, and submit for review.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search my tasks..."
            className="w-full h-9.5 pl-9 pr-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
          />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title="No assigned tasks"
          description="Tasks assigned to you by an admin will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((t) => {
            const isRunning = activeTimer?.task_id === t.id;
            const canStart = ['Accepted', 'Paused', 'Revision Required'].includes(t.status);
            return (
              <Card key={t.id} hover className="p-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/employee/tasks/${t.id}`} className="text-base font-semibold text-[#172033] hover:text-[#2563EB] transition-colors">
                        {t.title}
                      </Link>
                      <PriorityBadge priority={t.priority} />
                      <TaskStatusBadge status={t.status} />
                    </div>
                    {t.description && <p className="text-xs text-[#64748B] line-clamp-2">{t.description}</p>}
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#64748B] pt-1 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> Tracked: <strong className="text-[#172033]">{formatDurationHuman(t.actual_seconds)}</strong>
                      </span>
                      {t.deadline && <span>Deadline: {formatISTDateTime(t.deadline)}</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {t.status === 'Assigned' && (
                      <Button
                        size="sm"
                        loading={actingId === t.id}
                        onClick={() => handleAccept(t.id)}
                        icon={<Check className="h-3.5 w-3.5" />}
                      >
                        Accept Task
                      </Button>
                    )}

                    {canStart && (
                      <Button
                        size="sm"
                        variant="success"
                        loading={actingId === t.id}
                        onClick={() => handleStart(t.id)}
                        icon={<Play className="h-3.5 w-3.5" />}
                      >
                        {t.status === 'Paused' ? 'Resume Timer' : 'Start Timer'}
                      </Button>
                    )}

                    {isRunning && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={actingId === t.id}
                        onClick={() => handlePause(t.id)}
                        icon={<Pause className="h-3.5 w-3.5 text-[#F59E0B]" />}
                      >
                        Pause Timer
                      </Button>
                    )}

                    <Link to={`/employee/tasks/${t.id}`}>
                      <Button size="sm" variant="ghost" icon={<ArrowRight className="h-3.5 w-3.5" />}>
                        Details
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
