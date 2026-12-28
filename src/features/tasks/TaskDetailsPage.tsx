import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Check, ExternalLink, FileUp, Pause, Play } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { tasksService } from '@/services/tasks.service';
import { useServerTimer } from '@/hooks/useServerTimer';
import type { TaskRecord, TaskReview, TaskSubmission, TaskTimeLog } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { PriorityBadge, TaskStatusBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman, formatTimerHMS } from '@/utils/formatters';
import { formatISTDateTime } from '@/utils/timezone';

export function TaskDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [task, setTask] = useState<TaskRecord | null>(null);
  const [logs, setLogs] = useState<TaskTimeLog[]>([]);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [reviews, setReviews] = useState<TaskReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [t, l, s, r] = await Promise.all([
        tasksService.getTaskById(id),
        tasksService.getTimeLogsForTask(id),
        tasksService.getSubmissionsForTask(id),
        tasksService.getReviewsForTask(id),
      ]);
      setTask(t);
      setLogs(l);
      setSubmissions(s);
      setReviews(r);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load task details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const activeLog = logs.find((l) => l.end_at === null && l.user_id === user?.id) ?? null;
  const liveTotalSeconds = useServerTimer(activeLog?.start_at ?? null, task?.actual_seconds ?? 0);

  const handleAction = async (fn: () => Promise<unknown>, successMsg: string) => {
    setActing(true);
    try {
      await fn();
      toast.success(successMsg);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActing(false);
    }
  };

  if (loading) return <CardSkeleton />;
  if (!task) return <Card className="p-8 text-center text-sm text-[#64748B]">Task not found.</Card>;

  const canStart = ['Accepted', 'Paused', 'Revision Required'].includes(task.status);
  const canSubmit = ['Accepted', 'In Progress', 'Paused', 'Revision Required'].includes(task.status);

  return (
    <div className="space-y-6">
      <Link to="/employee/tasks" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#172033]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to My Tasks
      </Link>

      <Card className="p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#172033]">{task.title}</h1>
              <PriorityBadge priority={task.priority} />
              <TaskStatusBadge status={task.status} />
            </div>
            <p className="text-xs text-[#64748B]">
              Deadline: <strong className="text-[#172033]">{formatISTDateTime(task.deadline)}</strong>
              {task.estimated_minutes ? ` · Estimated: ${task.estimated_minutes}m` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-right">
              <p className="text-[10px] uppercase font-semibold text-[#64748B]">Actual Tracked Time</p>
              <p className="text-xl font-bold text-[#172033] tabular-nums">{formatTimerHMS(liveTotalSeconds)}</p>
            </div>

            {task.status === 'Assigned' && (
              <Button loading={acting} onClick={() => handleAction(() => tasksService.acceptTask(task.id), 'Task accepted')} icon={<Check className="h-4 w-4" />}>
                Accept Task
              </Button>
            )}

            {canStart && (
              <Button variant="success" loading={acting} onClick={() => handleAction(() => tasksService.startTimer(task.id), 'Timer started')} icon={<Play className="h-4 w-4" />}>
                {task.status === 'Paused' ? 'Resume Timer' : 'Start Timer'}
              </Button>
            )}

            {activeLog && (
              <Button variant="outline" loading={acting} onClick={() => handleAction(() => tasksService.pauseTimer(task.id), 'Timer paused')} icon={<Pause className="h-4 w-4 text-[#F59E0B]" />}>
                Pause Timer
              </Button>
            )}

            {canSubmit && (
              <Button variant="primary" onClick={() => navigate(`/employee/submit?taskId=${task.id}`)} icon={<FileUp className="h-4 w-4" />}>
                Submit Work
              </Button>
            )}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader title="Description & Instructions" />
            <div className="p-5 space-y-4 text-sm text-[#172033]">
              <div>
                <p className="text-xs font-semibold text-[#64748B] uppercase mb-1">Description</p>
                <p className="whitespace-pre-wrap">{task.description || 'No description provided.'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#64748B] uppercase mb-1">Instructions</p>
                <p className="whitespace-pre-wrap">{task.instructions || 'No additional instructions.'}</p>
              </div>
              {task.reference_links?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#64748B] uppercase mb-1.5">References</p>
                  <div className="space-y-1">
                    {task.reference_links.map((link, i) => (
                      <a key={i} href={link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs text-[#2563EB] hover:underline">
                        <ExternalLink className="h-3.5 w-3.5" /> {link}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Submission & Review History" subtitle="Immutable audit trail of all revisions" />
            <div className="divide-y divide-[#E2E8F0]">
              {submissions.length === 0 ? (
                <p className="p-6 text-center text-xs text-[#64748B]">No submissions yet.</p>
              ) : (
                submissions.map((sub) => {
                  const review = reviews.find((r) => r.submission_id === sub.id);
                  return (
                    <div key={sub.id} className="p-5 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <Badge tone="violet">Revision #{sub.revision_number}</Badge>
                        <span className="text-[#64748B] tabular-nums">{formatISTDateTime(sub.submitted_at)}</span>
                      </div>
                      <p className="text-sm text-[#172033]">{sub.remarks}</p>
                      <p className="text-[#64748B]">Tracked at submission: {formatDurationHuman(sub.actual_seconds_at_submission)}</p>
                      {review && (
                        <div className="mt-2 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                          <p className="font-semibold text-[#172033] capitalize">
                            Admin Decision: {review.decision.replace('_', ' ')}
                          </p>
                          <p className="text-[#64748B] mt-0.5">{review.feedback}</p>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        </div>

        <Card>
          <CardHeader title="Time Sessions" subtitle="Server-recorded work intervals" />
          <div className="divide-y divide-[#E2E8F0]">
            {logs.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#64748B]">No time sessions recorded yet.</p>
            ) : (
              logs.map((l) => (
                <div key={l.id} className="px-5 py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-medium text-[#172033] tabular-nums">{formatISTDateTime(l.start_at)}</p>
                    <p className="text-[11px] text-[#64748B] capitalize">{l.stop_reason?.replace(/_/g, ' ') ?? 'Running'}</p>
                  </div>
                  <span className="font-semibold text-[#172033] tabular-nums">
                    {l.end_at ? formatDurationHuman(l.duration_seconds) : 'Active'}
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
