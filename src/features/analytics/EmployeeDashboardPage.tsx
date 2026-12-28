import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowRight, CheckCircle2, ClipboardList, Clock, Megaphone, RotateCcw } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { tasksService } from '@/services/tasks.service';
import { employeesService } from '@/services/employees.service';
import { AttendanceWidget } from '@/features/attendance/AttendanceWidget';
import type { Announcement, TaskRecord } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { PriorityBadge, TaskStatusBadge } from '@/components/shared/StatusBadge';
import { formatISTDateTime } from '@/utils/timezone';

export function EmployeeDashboardPage() {
  const { user, profile } = useAuth();
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  useEffect(() => {
    if (!user) return;
    Promise.all([tasksService.getMyTasks(user.id), employeesService.getAnnouncements()])
      .then(([t, a]) => {
        setTasks(t);
        setAnnouncements(a);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load dashboard'));
  }, [user]);

  const activeCount = tasks.filter((t) => ['Assigned', 'Accepted', 'In Progress', 'Paused'].includes(t.status)).length;
  const pendingReviewCount = tasks.filter((t) => ['Submitted', 'Under Review'].includes(t.status)).length;
  const revisionCount = tasks.filter((t) => t.status === 'Revision Required').length;
  const verifiedCount = tasks.filter((t) => t.status === 'Verified').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">Welcome back, {profile?.full_name.split(' ')[0]}</h1>
        <p className="text-sm text-[#64748B] mt-0.5">Work smarter. Track better. Grow together.</p>
      </div>

      <AttendanceWidget />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card hover delay={0.02} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Active Tasks</span>
            <ClipboardList className="h-4 w-4 text-[#2563EB]" />
          </div>
          <p className="text-2xl font-bold text-[#172033] mt-2 tabular-nums">{activeCount}</p>
        </Card>
        <Card hover delay={0.05} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Pending Review</span>
            <Clock className="h-4 w-4 text-[#8B5CF6]" />
          </div>
          <p className="text-2xl font-bold text-[#8B5CF6] mt-2 tabular-nums">{pendingReviewCount}</p>
        </Card>
        <Card hover delay={0.08} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Revision Requests</span>
            <RotateCcw className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <p className="text-2xl font-bold text-[#F59E0B] mt-2 tabular-nums">{revisionCount}</p>
        </Card>
        <Card hover delay={0.11} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Verified Tasks</span>
            <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
          </div>
          <p className="text-2xl font-bold text-[#16A34A] mt-2 tabular-nums">{verifiedCount}</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader
            title="My Active Tasks"
            action={
              <Link to="/employee/tasks" className="text-xs font-medium text-[#2563EB] hover:underline flex items-center gap-1">
                All tasks <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="divide-y divide-[#E2E8F0]">
            {tasks.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#64748B]">No tasks assigned to you yet.</p>
            ) : (
              tasks.slice(0, 5).map((t) => (
                <Link
                  key={t.id}
                  to={`/employee/tasks/${t.id}`}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#4D2A00] truncate">{t.title}</p>
                    <p className="text-xs text-[#7A6A58] tabular-nums mt-0.5">
                      {t.deadline ? `Due ${formatISTDateTime(t.deadline)}` : 'No deadline'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PriorityBadge priority={t.priority} />
                    <TaskStatusBadge status={t.status} />
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Company Announcements" />
          <div className="divide-y divide-[#E2E8F0]">
            {announcements.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#64748B]">No announcements right now.</p>
            ) : (
              announcements.slice(0, 4).map((a) => (
                <div key={a.id} className="p-4 flex items-start gap-2.5 text-xs">
                  <Megaphone className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#172033]">{a.title}</p>
                    <p className="text-[#64748B] mt-0.5 line-clamp-2">{a.content}</p>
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
