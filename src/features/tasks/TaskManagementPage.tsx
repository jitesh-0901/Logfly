import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertCircle, ClipboardList, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { tasksService } from '@/services/tasks.service';
import { employeesService } from '@/services/employees.service';
import type { Profile, TaskPriority, TaskRecord, TaskStatus } from '@/types/database.types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { PriorityBadge, TaskStatusBadge } from '@/components/shared/StatusBadge';
import { formatISTDateTime, istDatetimeLocalToUTCISO, toISTDatetimeLocalValue } from '@/utils/timezone';

export function TaskManagementPage() {
  const [searchParams] = useSearchParams();
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [employeeFilter, setEmployeeFilter] = useState<string>('ALL');
  const [editing, setEditing] = useState<TaskRecord | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPriority, setEditPriority] = useState<TaskPriority>('Medium');
  const [editDeadline, setEditDeadline] = useState('');
  const [editAssignee, setEditAssignee] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingTask, setDeletingTask] = useState<TaskRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const [t, e] = await Promise.all([tasksService.getTasksForAdmin(), employeesService.getAllProfiles()]);
      setTasks(t);
      setEmployees(e.filter((p) => p.is_active));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openEdit = (t: TaskRecord) => {
    setEditing(t);
    setEditTitle(t.title);
    setEditPriority(t.priority);
    setEditDeadline(t.deadline ? toISTDatetimeLocalValue(t.deadline) : '');
    setEditAssignee(t.assignment?.employee_id ?? '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await tasksService.updateTask(editing.id, {
        title: editTitle.trim(),
        priority: editPriority,
        deadline: editDeadline ? istDatetimeLocalToUTCISO(editDeadline) : null,
      });
      if (editAssignee && editAssignee !== editing.assignment?.employee_id) {
        await tasksService.reassignTask(editing.id, editAssignee);
      }
      toast.success('Task updated');
      setEditing(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update task');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTask = async () => {
    if (!deletingTask) return;
    setDeleting(true);
    try {
      await tasksService.deleteTask(deletingTask.id);
      toast.success('Task deleted');
      setDeletingTask(null);
      setEditing(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete task');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = tasks.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      (t.assignment?.employee?.full_name ?? '').toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    const matchesEmployee = employeeFilter === 'ALL' || t.assignment?.employee_id === employeeFilter;
    return matchesSearch && matchesStatus && matchesEmployee;
  });

  const summaryVerified = filtered.filter((t) => t.status === 'Verified').length;
  const summaryPending = filtered.filter((t) => ['Submitted', 'Under Review'].includes(t.status)).length;
  const summaryInProgress = filtered.filter((t) => ['Accepted', 'In Progress'].includes(t.status)).length;

  const isOverdue = (t: TaskRecord) => {
    if (!t.deadline || ['Verified', 'Rejected'].includes(t.status)) return false;
    return new Date(t.deadline).getTime() < Date.now();
  };

  const statuses: TaskStatus[] = [
    'Assigned',
    'Accepted',
    'In Progress',
    'Paused',
    'Submitted',
    'Under Review',
    'Revision Required',
    'Verified',
    'Rejected',
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Task Management</h1>
          <p className="text-sm text-[#64748B] mt-0.5">Track progress, deadlines, and assignments across the team.</p>
        </div>
        <Link to="/admin/tasks/new">
          <Button icon={<Plus className="h-4 w-4" />}>Create Task</Button>
        </Link>
      </div>

      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by task title or assignee..."
            className="w-full h-9.5 pl-9 pr-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
          />
        </div>
        <select
          value={employeeFilter}
          onChange={(e) => setEmployeeFilter(e.target.value)}
          aria-label="Filter by employee"
          className="h-9.5 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
        >
          <option value="ALL">All Employees</option>
          {employees.map((emp) => (
            <option key={emp.id} value={emp.id}>{emp.full_name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="h-9.5 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
        >
          <option value="ALL">All Statuses</option>
          {statuses.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </Card>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-3.5">
          <p className="text-[11px] text-[#7A6A58]">Filtered Tasks</p>
          <p className="text-lg font-bold text-[#4D2A00] tabular-nums">{filtered.length}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-[#7A6A58]">Active / Accepted</p>
          <p className="text-lg font-bold text-[#2563EB] tabular-nums">{summaryInProgress}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-[#7A6A58]">Verified</p>
          <p className="text-lg font-bold text-[#16A34A] tabular-nums">{summaryVerified}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-[#7A6A58]">Pending Review</p>
          <p className="text-lg font-bold text-[#8B5CF6] tabular-nums">{summaryPending}</p>
        </Card>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title="No tasks found"
          description="Create a new task and assign it to an employee to begin tracking."
          action={
            <Link to="/admin/tasks/new">
              <Button size="sm">Create Task</Button>
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="py-3 px-5">Task</th>
                  <th className="py-3 px-4">Assignee</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Deadline (IST)</th>
                  <th className="py-3 px-5 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-[#F8FAFC]/60">
                    <td className="py-3.5 px-5 font-medium text-[#172033]">
                      <div className="flex items-center gap-2">
                        <span className="truncate max-w-xs">{t.title}</span>
                        {isOverdue(t) && (
                          <span title="Overdue" className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#EF4444]">
                            <AlertCircle className="h-3 w-3" /> Overdue
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#64748B]">
                      {t.assignment?.employee?.full_name ?? 'Unassigned'}
                    </td>
                    <td className="py-3.5 px-4"><PriorityBadge priority={t.priority} /></td>
                    <td className="py-3.5 px-4"><TaskStatusBadge status={t.status} /></td>
                    <td className="py-3.5 px-4 text-xs text-[#64748B] tabular-nums">{formatISTDateTime(t.deadline)}</td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button size="sm" variant="ghost" onClick={() => openEdit(t)} icon={<Edit3 className="h-3.5 w-3.5" />}>
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeletingTask(t)}
                          aria-label={`Delete ${t.title}`}
                          icon={<Trash2 className="h-3.5 w-3.5 text-[#EF4444]" />}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Task">
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Title</label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-[#E2E8F0] rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Priority</label>
              <select
                value={editPriority}
                onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                className="w-full h-10 px-3 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Assignee</label>
              <select
                value={editAssignee}
                onChange={(e) => setEditAssignee(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#E2E8F0] rounded-lg"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Deadline (IST)</label>
            <input
              type="datetime-local"
              value={editDeadline}
              onChange={(e) => setEditDeadline(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-[#E2E8F0] rounded-lg"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {editing && (
              <Button
                type="button"
                variant="danger"
                onClick={() => setDeletingTask(editing)}
                icon={<Trash2 className="h-4 w-4" />}
              >
                Delete Task
              </Button>
            )}
            <div className="flex items-center gap-2 ml-auto">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save Changes</Button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleDeleteTask}
        title="Delete Task"
        description={`Are you sure you want to delete "${deletingTask?.title ?? 'this task'}"? This will permanently remove the task and notify the assigned employee.`}
        confirmLabel="Delete Task"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
