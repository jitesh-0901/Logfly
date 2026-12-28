import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Clock, Plus } from 'lucide-react';
import { tasksService } from '@/services/tasks.service';
import type { TaskRecord, TaskStatus } from '@/types/database.types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PriorityBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman } from '@/utils/formatters';
import { formatISTDate } from '@/utils/timezone';

const BOARD_COLUMNS: Array<{ title: string; statuses: TaskStatus[]; accent: string }> = [
  { title: 'Assigned & Accepted', statuses: ['Assigned', 'Accepted'], accent: 'bg-[#2563EB]' },
  { title: 'In Progress & Paused', statuses: ['In Progress', 'Paused'], accent: 'bg-[#14B8A6]' },
  { title: 'Pending Verification', statuses: ['Submitted', 'Under Review', 'Revision Required'], accent: 'bg-[#8B5CF6]' },
  { title: 'Completed / Closed', statuses: ['Verified', 'Rejected'], accent: 'bg-[#16A34A]' },
];

export function TaskBoardPage() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tasksService
      .getTasksForAdmin()
      .then(setTasks)
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load task board'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Task Board</h1>
          <p className="text-sm text-[#64748B] mt-0.5">Live pipeline view across assignment, execution, and verification.</p>
        </div>
        <Link to="/admin/tasks/new">
          <Button icon={<Plus className="h-4 w-4" />}>Create Task</Button>
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-64 rounded-xl bg-white border border-[#E2E8F0] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {BOARD_COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => col.statuses.includes(t.status));
            return (
              <div key={col.title} className="bg-[#F1F5F9]/70 border border-[#E2E8F0] rounded-xl p-3 space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${col.accent}`} />
                    <h3 className="text-xs font-semibold text-[#172033]">{col.title}</h3>
                  </div>
                  <span className="text-[11px] font-semibold text-[#64748B] bg-white px-2 py-0.5 rounded-full border border-[#E2E8F0] tabular-nums">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colTasks.length === 0 ? (
                    <p className="text-[11px] text-[#94A3B8] text-center py-6">No tasks</p>
                  ) : (
                    colTasks.map((t) => (
                      <motion.div key={t.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                        <Card hover className="p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[#172033] leading-snug">{t.title}</p>
                            <PriorityBadge priority={t.priority} />
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                            <span>{t.assignment?.employee?.full_name ?? 'Unassigned'}</span>
                            <span className="font-medium text-[#172033]">{t.status}</span>
                          </div>
                          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B] tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" /> {formatDurationHuman(t.actual_seconds)}
                            </span>
                            <span>{t.deadline ? `Due ${formatISTDate(t.deadline)}` : 'No deadline'}</span>
                          </div>
                        </Card>
                      </motion.div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
