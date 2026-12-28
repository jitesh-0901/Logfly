import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, CalendarCheck, CheckCircle2, Clock, Mail, Phone, Briefcase } from 'lucide-react';
import { employeesService } from '@/services/employees.service';
import { attendanceService } from '@/services/attendance.service';
import { tasksService } from '@/services/tasks.service';
import type { AttendanceRecord, Profile, TaskRecord } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { CardSkeleton, TableSkeleton } from '@/components/ui/Skeleton';
import { AttendanceStatusBadge, PriorityBadge, TaskStatusBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman, getInitials } from '@/utils/formatters';
import { formatISTDate, formatISTTime } from '@/utils/timezone';

export function EmployeeDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [employee, setEmployee] = useState<Profile | null>(null);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      try {
        const [prof, att, allTasks] = await Promise.all([
          employeesService.getProfileById(id),
          attendanceService.getAllAttendance({ userId: id, limit: 30 }),
          tasksService.getTasksForAdmin(),
        ]);
        setEmployee(prof);
        setAttendance(att);
        setTasks(allTasks.filter((t) => t.assignment?.employee_id === id));
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to load employee details');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-6">
        <CardSkeleton />
        <TableSkeleton rows={4} />
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="space-y-4">
        <Link to="/admin/employees" className="inline-flex items-center gap-1.5 text-sm text-[#2563EB] hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to Employees
        </Link>
        <Card className="p-8 text-center text-sm text-[#64748B]">Employee not found.</Card>
      </div>
    );
  }

  const totalNetSeconds = attendance.reduce((sum, a) => sum + (a.net_seconds || 0), 0);
  const verifiedCount = tasks.filter((t) => t.status === 'Verified').length;

  return (
    <div className="space-y-6">
      <Link to="/admin/employees" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#172033]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Employees
      </Link>

      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-[#2563EB]/10 text-[#2563EB] font-bold text-lg flex items-center justify-center">
              {getInitials(employee.full_name)}
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-bold text-[#172033]">{employee.full_name}</h1>
                <Badge tone={employee.role === 'admin' ? 'violet' : 'blue'}>{employee.role}</Badge>
                <Badge tone={employee.is_active ? 'success' : 'danger'}>
                  {employee.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {employee.job_title} · {employee.department}</span>
                <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {employee.email}</span>
                {employee.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {employee.phone}</span>}
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">30-Day Net Hours</span>
            <Clock className="h-4 w-4 text-[#2563EB]" />
          </div>
          <p className="text-2xl font-bold text-[#172033] mt-2 tabular-nums">{formatDurationHuman(totalNetSeconds)}</p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Attendance Days</span>
            <CalendarCheck className="h-4 w-4 text-[#14B8A6]" />
          </div>
          <p className="text-2xl font-bold text-[#172033] mt-2 tabular-nums">{attendance.length}</p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Verified Tasks</span>
            <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
          </div>
          <p className="text-2xl font-bold text-[#172033] mt-2 tabular-nums">
            {verifiedCount} / {tasks.length}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="overflow-hidden">
          <CardHeader title="Recent Attendance" subtitle="Last 30 days (IST)" />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] font-semibold">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-3">In</th>
                  <th className="py-2.5 px-3">Out</th>
                  <th className="py-2.5 px-3">Net</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {attendance.length === 0 ? (
                  <tr><td colSpan={5} className="py-6 text-center text-[#64748B]">No attendance records yet.</td></tr>
                ) : (
                  attendance.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 px-4 font-medium tabular-nums">{formatISTDate(a.work_date)}</td>
                      <td className="py-2.5 px-3 tabular-nums">{formatISTTime(a.check_in_at)}</td>
                      <td className="py-2.5 px-3 tabular-nums">{formatISTTime(a.check_out_at)}</td>
                      <td className="py-2.5 px-3 tabular-nums font-medium">{formatDurationHuman(a.net_seconds)}</td>
                      <td className="py-2.5 px-4"><AttendanceStatusBadge status={a.status} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Assigned Tasks" subtitle="Current and historical assignments" />
          <div className="divide-y divide-[#E2E8F0]">
            {tasks.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#64748B]">No tasks assigned.</p>
            ) : (
              tasks.map((t) => (
                <div key={t.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#4D2A00] truncate">{t.title}</p>
                    <p className="text-xs text-[#7A6A58] mt-0.5 tabular-nums">
                      {t.deadline ? `Due ${formatISTDate(t.deadline)}` : 'No deadline'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PriorityBadge priority={t.priority} />
                    <TaskStatusBadge status={t.status} />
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
