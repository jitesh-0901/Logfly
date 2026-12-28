import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Check, ExternalLink, FileUp } from 'lucide-react';
import { tasksService } from '@/services/tasks.service';
import type { TaskRecord, TaskReview, TaskSubmission } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { PriorityBadge, TaskStatusBadge } from '@/components/shared/StatusBadge';
import { formatISTDateTime } from '@/utils/timezone';

export function TaskDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [task, setTask] = useState<TaskRecord | null>(null);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [reviews, setReviews] = useState<TaskReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [t, s, r] = await Promise.all([
        tasksService.getTaskById(id),
        tasksService.getSubmissionsForTask(id),
        tasksService.getReviewsForTask(id),
      ]);
      setTask(t);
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

  const handleAccept = async () => {
    if (!task) return;
    setActing(true);
    try {
      await tasksService.acceptTask(task.id);
      toast.success('Task accepted');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActing(false);
    }
  };

  if (loading) return <CardSkeleton />;
  if (!task) return <Card className="p-8 text-center text-sm text-[#7A6A58]">Task not found.</Card>;

  const canSubmit = ['Accepted', 'In Progress', 'Paused', 'Revision Required'].includes(task.status);

  return (
    <div className="space-y-6">
      <Link to="/employee/tasks" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7A6A58] hover:text-[#4D2A00]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to My Tasks
      </Link>

      <Card className="p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#4D2A00]">{task.title}</h1>
              <PriorityBadge priority={task.priority} />
              <TaskStatusBadge status={task.status} />
            </div>
            <p className="text-xs text-[#7A6A58]">
              Deadline: <strong className="text-[#4D2A00]">{formatISTDateTime(task.deadline)}</strong>
              {task.estimated_minutes ? ` · Estimated: ${task.estimated_minutes}m` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {task.status === 'Assigned' && (
              <Button loading={acting} onClick={handleAccept} icon={<Check className="h-4 w-4" />}>
                Accept Task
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Description & Instructions" />
          <div className="p-5 space-y-4 text-sm text-[#4D2A00]">
            <div>
              <p className="text-xs font-semibold text-[#7A6A58] uppercase mb-1">Description</p>
              <p className="whitespace-pre-wrap">{task.description || 'No description provided.'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#7A6A58] uppercase mb-1">Instructions</p>
              <p className="whitespace-pre-wrap">{task.instructions || 'No additional instructions.'}</p>
            </div>
            {task.reference_links?.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-[#7A6A58] uppercase mb-1.5">References</p>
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
          <div className="divide-y divide-[#E8DFD3]">
            {submissions.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#7A6A58]">No submissions yet.</p>
            ) : (
              submissions.map((sub) => {
                const review = reviews.find((r) => r.submission_id === sub.id);
                return (
                  <div key={sub.id} className="p-5 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <Badge tone="violet">Revision #{sub.revision_number}</Badge>
                      <span className="text-[#7A6A58] tabular-nums">{formatISTDateTime(sub.submitted_at)}</span>
                    </div>
                    <p className="text-sm text-[#4D2A00]">{sub.remarks}</p>
                    {review && (
                      <div className="mt-2 p-3 rounded-lg bg-[#FDFBF7] border border-[#E8DFD3]">
                        <p className="font-semibold text-[#4D2A00] capitalize">
                          Admin Decision: {review.decision.replace('_', ' ')}
                        </p>
                        <p className="text-[#7A6A58] mt-0.5">{review.feedback}</p>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
