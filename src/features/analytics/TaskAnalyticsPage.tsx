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
import { exportToCsv } from '@/utils/csv';
import { formatISTDateTime } from '@/utils/timezone';

const COLORS = ['#4D2A00', '#2563EB', '#14B8A6', '#8B5CF6', '#F59E0B', '#16A34A', '#EF4444'];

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

  const priorityOrder = ['Low', 'Medium', 'High', 'Urgent'] as const;
  const priorityData = priorityOrder.map((p) => ({
    name: p,
    count: tasks.filter((t) => t.priority === p).length,
  }));

  const handleExport = () => {
    exportToCsv(
      'task-analytics.csv',
      ['Title', 'Assignee', 'Priority', 'Status', 'Deadline (IST)'],
      tasks.map((t) => [
        t.title,
        t.assignment?.employee?.full_name ?? 'Unassigned',
        t.priority,
        t.status,
        formatISTDateTime(t.deadline),
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#4D2A00]">Task Analytics</h1>
          <p className="text-sm text-[#7A6A58] mt-0.5">Task completion velocity, verification queue, and priority breakdown.</p>
        </div>
        <Button variant="outline" onClick={handleExport} icon={<Download className="h-4 w-4" />} disabled={tasks.length === 0}>
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-xs text-[#7A6A58]">Total Tasks</p>
          <p className="text-2xl font-bold text-[#4D2A00] mt-1 tabular-nums">{tasks.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#7A6A58]">Verified Completed</p>
          <p className="text-2xl font-bold text-[#16A34A] mt-1 tabular-nums">{verified.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#7A6A58]">Pending Reviews</p>
          <p className="text-2xl font-bold text-[#8B5CF6] mt-1 tabular-nums">{pendingReview.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#7A6A58]">Overdue / Revisions</p>
          <p className="text-2xl font-bold text-[#EF4444] mt-1 tabular-nums">
            {overdue.length} <span className="text-xs font-normal text-[#7A6A58]">/ {revisionReq.length} rev</span>
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Tasks by Priority" subtitle="Workload distribution across priority levels" />
          <div className="p-5 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8DFD3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#7A6A58' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#7A6A58' }} />
                <Tooltip />
                <Bar dataKey="count" name="Tasks" fill="#4D2A00" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Task Status Distribution" />
          <div className="p-5 h-72 flex items-center justify-center">
            {statusCounts.length === 0 ? (
              <p className="text-xs text-[#7A6A58]">No task data yet.</p>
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
    </div>
  );
}
