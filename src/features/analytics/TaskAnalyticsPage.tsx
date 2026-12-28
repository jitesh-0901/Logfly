import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { tasksService } from '@/services/tasks.service';
import type { TaskRecord } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { formatDurationHuman } from '@/utils/formatters';
import { exportToCsv } from '@/utils/csv';
import { formatISTDateTime } from '@/utils/timezone';

const COLORS = ['#2563EB', '#14B8A6', '#8B5CF6', '#F59E0B', '#16A34A', '#EF4444'];

export function TaskAnalyticsPage() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tasksService
      .getTasksForAdmin()
      .then(setTasks)
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => <CardSkeleton key={i} />)}
      </div>
    );
  }

  const verified = tasks.filter((t) => t.status === 'Verified');
  const pendingReview = tasks.filter((t) => t.status === 'Submitted' || t.status === 'Under Review');
  const revisionReq = tasks.filter((t) => t.status === 'Revision Required');
  const overdue = tasks.filter(
    (t) => t.deadline && !['Verified', 'Rejected'].includes(t.status) && new Date(t.deadline).getTime() < Date.now()
  );

  const statusCounts = Object.entries(
    tasks.reduce<Record<string, number>>((acc, t) => {
      acc[t.status] = (acc[t.status] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value }));

  const durationData = tasks.slice(0, 8).map((t) => ({
    name: t.title.length > 16 ? t.title.slice(0, 16) + '…' : t.title,
    minutes: Math.round((t.actual_seconds || 0) / 60),
  }));

  const handleExport = () => {
    exportToCsv(
      'task-analytics.csv',
      ['Title', 'Assignee', 'Priority', 'Status', 'Tracked Minutes', 'Deadline'],
      tasks.map((t) => [
        t.title,
        t.assignment?.employee?.full_name ?? 'Unassigned',
        t.priority,
        t.status,
        Math.round((t.actual_seconds || 0) / 60),
        formatISTDateTime(t.deadline),
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Task Analytics</h1>
          <p className="text-sm text-[#64748B] mt-0.5">Completion velocity, verification queue, and tracked task durations.</p>
        </div>
        <Button variant="outline" onClick={handleExport} icon={<Download className="h-4 w-4" />} disabled={tasks.length === 0}>
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-xs text-[#64748B]">Total Tasks</p>
          <p className="text-2xl font-bold text-[#172033] mt-1 tabular-nums">{tasks.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#64748B]">Verified Completed</p>
          <p className="text-2xl font-bold text-[#16A34A] mt-1 tabular-nums">{verified.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#64748B]">Pending Reviews</p>
          <p className="text-2xl font-bold text-[#8B5CF6] mt-1 tabular-nums">{pendingReview.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#64748B]">Overdue / Revisions</p>
          <p className="text-2xl font-bold text-[#EF4444] mt-1 tabular-nums">
            {overdue.length} <span className="text-xs font-normal text-[#64748B]">/ {revisionReq.length} rev</span>
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Tracked Task Duration (Minutes)" subtitle="Actual server-recorded work time (not double-counted as attendance)" />
          <div className="p-5 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={durationData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="minutes" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Task Status Distribution" />
          <div className="p-5 h-72 flex items-center justify-center">
            {statusCounts.length === 0 ? (
              <p className="text-xs text-[#64748B]">No task data yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusCounts} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                    {statusCounts.map((_entry, index) => (
                      <Cell key={index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Total Tracked Effort" subtitle={`Combined task time: ${formatDurationHuman(tasks.reduce((s, t) => s + (t.actual_seconds || 0), 0))}`} />
      </Card>
    </div>
  );
}
