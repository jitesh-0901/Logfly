import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { tasksService } from '@/services/tasks.service';
import type { TaskRecord, TaskSubmission } from '@/types/database.types';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { TaskStatusBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman } from '@/utils/formatters';
import { formatISTDateTime } from '@/utils/timezone';

export function SubmissionHistoryPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Array<TaskSubmission & { task?: TaskRecord }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    tasksService
      .getMySubmissions(user.id)
      .then(setItems)
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load submission history'))
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">Submission History</h1>
        <p className="text-sm text-[#64748B] mt-0.5">Immutable log of all your submitted work and revision numbers.</p>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5" />}
          title="No submissions yet"
          description="Your submitted tasks and revision history will appear here."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-[#E2E8F0]">
            {items.map((sub) => (
              <div key={sub.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#172033]">{sub.task?.title ?? 'Task'}</span>
                    <Badge tone="violet">Rev #{sub.revision_number}</Badge>
                    {sub.task && <TaskStatusBadge status={sub.task.status} />}
                  </div>
                  <p className="text-xs text-[#64748B]">{sub.remarks}</p>
                </div>
                <div className="text-right text-xs text-[#64748B] tabular-nums shrink-0">
                  <p className="font-semibold text-[#172033]">{formatDurationHuman(sub.actual_seconds_at_submission)}</p>
                  <p>{formatISTDateTime(sub.submitted_at)}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
