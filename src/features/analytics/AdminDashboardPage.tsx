import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertCircle, ArrowRight, CheckSquare, Clock, Megaphone, Users } from 'lucide-react';
import { attendanceService } from '@/services/attendance.service';
import { employeesService } from '@/services/employees.service';
import { tasksService } from '@/services/tasks.service';
import type { Announcement, AttendanceRecord, Profile, TaskRecord } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { AttendanceStatusBadge, TaskStatusBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman } from '@/utils/formatters';
import { formatISTDate, getISTTodayDateString } from '@/utils/timezone';

export function AdminDashboardPage() {
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      employeesService.getAllProfiles(),
      attendanceService.getAllAttendance({ limit: 40 }),
      tasksService.getTasksForAdmin(),
      employeesService.getAnnouncements(),
    ])
      .then(([emps, att, tks, anns]) => {
        setEmployees(emps);
        setAttendance(att);
        setTasks(tks);
        setAnnouncements(anns);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => <CardSkeleton key={i} />)}
      </div>
    );
  }

  const today = getISTTodayDateString();
  const todayAtt = attendance.filter((a) => a.work_date === today);
  const checkedInNow = todayAtt.filter((a) => a.status !== 'checked_out').length;
  const pendingVerification = tasks.filter((t) => t.status === 'Submitted' || t.status === 'Under Review');
  const overdueTasks = tasks.filter(
    (t) => t.deadline && !['Verified', 'Rejected'].includes(t.status) && new Date(t.deadline).getTime() < Date.now()
  );

  // Aggregate net hours by work_date for chart
  const hoursByDate = Object.entries(
    attendance.reduce<Record<string, number>>((acc, a) => {
      acc[a.work_date] = (acc[a.work_date] || 0) + (a.net_seconds || 0) / 3600;
      return acc;
    }, {})
  )
    .slice(0, 7)
    .reverse()
    .map(([date, hours]) => ({ date: formatISTDate(date, 'dd MMM'), hours: Number(hours.toFixed(1)) }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Admin Dashboard</h1>
          <p className="text-sm text-[#64748B] mt-0.5">Company attendance, active work, and verification overview.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/admin/tasks/new">
            <Button size="sm">Create Task</Button>
          </Link>
          <Link to="/admin/verification">
            <Button size="sm" variant="outline">
              Verification Queue ({pendingVerification.length})
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card hover delay={0.02} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Active Team Members</span>
            <Users className="h-4 w-4 text-[#2563EB]" />
          </div>
          <p className="text-2xl font-bold text-[#172033] mt-2 tabular-nums">
            {employees.filter((e) => e.is_active).length}
          </p>
          <p className="text-[11px] text-[#64748B] mt-1">{checkedInNow} checked in right now</p>
        </Card>

        <Card hover delay={0.05} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Pending Verifications</span>
            <CheckSquare className="h-4 w-4 text-[#8B5CF6]" />
          </div>
          <p className="text-2xl font-bold text-[#8B5CF6] mt-2 tabular-nums">{pendingVerification.length}</p>
          <p className="text-[11px] text-[#64748B] mt-1">Awaiting admin approval</p>
        </Card>

        <Card hover delay={0.08} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Overdue Tasks</span>
            <AlertCircle className="h-4 w-4 text-[#EF4444]" />
          </div>
          <p className="text-2xl font-bold text-[#EF4444] mt-2 tabular-nums">{overdueTasks.length}</p>
          <p className="text-[11px] text-[#64748B] mt-1">Past deadline &amp; unverified</p>
        </Card>

        <Card hover delay={0.11} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Verified Tasks</span>
            <Clock className="h-4 w-4 text-[#16A34A]" />
          </div>
          <p className="text-2xl font-bold text-[#16A34A] mt-2 tabular-nums">
            {tasks.filter((t) => t.status === 'Verified').length}
          </p>
          <p className="text-[11px] text-[#64748B] mt-1">Out of {tasks.length} total tasks</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader title="Team Net Working Hours" subtitle="Recent 7-day trend (hours)" />
          <div className="p-5 h-72">
            {hoursByDate.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
                Attendance chart will populate as team members check out.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hoursByDate}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip />
                  <Bar dataKey="hours" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Today's Attendance"
            action={
              <Link to="/admin/attendance" className="text-xs font-medium text-[#2563EB] hover:underline flex items-center gap-1">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="divide-y divide-[#E2E8F0]">
            {todayAtt.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#64748B]">No check-ins recorded today yet.</p>
            ) : (
              todayAtt.map((a) => (
                <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-[#172033]">{a.profile?.full_name ?? 'Employee'}</p>
                    <p className="text-[#64748B] tabular-nums">Net: {formatDurationHuman(a.net_seconds)}</p>
                  </div>
                  <AttendanceStatusBadge status={a.status} />
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader
            title="Recent Tasks"
            action={<Link to="/admin/tasks" className="text-xs font-medium text-[#2563EB] hover:underline">Manage all</Link>}
          />
          <div className="divide-y divide-[#E2E8F0]">
            {tasks.slice(0, 5).map((t) => (
              <div key={t.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#172033] truncate">{t.title}</p>
                  <p className="text-[#64748B]">{t.assignment?.employee?.full_name ?? 'Unassigned'}</p>
                </div>
                <TaskStatusBadge status={t.status} />
              </div>
            ))}
            {tasks.length === 0 && <p className="p-6 text-center text-xs text-[#64748B]">No tasks created yet.</p>}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Announcements"
            action={<Link to="/admin/announcements" className="text-xs font-medium text-[#2563EB] hover:underline">Manage</Link>}
          />
          <div className="divide-y divide-[#E2E8F0]">
            {announcements.slice(0, 4).map((a) => (
              <div key={a.id} className="px-5 py-3 flex items-start gap-3 text-xs">
                <Megaphone className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#172033]">{a.title}</p>
                  <p className="text-[#64748B] line-clamp-1">{a.content}</p>
                </div>
              </div>
            ))}
            {announcements.length === 0 && <p className="p-6 text-center text-xs text-[#64748B]">No announcements posted.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}
