import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Eye, EyeOff, KeyRound, Search, Shield, Trash2, UserCheck, UserPlus, Users, ArrowRight } from 'lucide-react';
import { employeesService } from '@/services/employees.service';
import { supabase } from '@/services/supabase';
import { useAuth } from '@/features/auth/AuthContext';
import { createEmployeeSchema } from '@/validation/schemas';
import type { Profile } from '@/types/database.types';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { getInitials } from '@/utils/formatters';
import { formatISTDate } from '@/utils/timezone';

type CreateEmployeeValues = {
  full_name: string;
  email: string;
  password: string;
  job_title: string;
  department: string;
  phone?: string;
};

export function EmployeesPage() {
  const { profile: currentUser } = useAuth();
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [removingEmp, setRemovingEmp] = useState<Profile | null>(null);

  const form = useForm<CreateEmployeeValues>({
    resolver: zodResolver(createEmployeeSchema),
    defaultValues: {
      full_name: '',
      email: '',
      password: '',
      job_title: 'Team Member',
      department: 'General',
      phone: '',
    },
  });

  const load = async () => {
    try {
      const data = await employeesService.getAllProfiles();
      setEmployees(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = employees.filter((emp) => {
    const q = search.toLowerCase();
    return (
      emp.full_name.toLowerCase().includes(q) ||
      emp.email.toLowerCase().includes(q) ||
      emp.department.toLowerCase().includes(q) ||
      emp.job_title.toLowerCase().includes(q)
    );
  });

  const onCreateEmployee = async (values: CreateEmployeeValues) => {
    try {
      const res = await employeesService.createEmployeeAccount(values);
      toast.success(
        res.needsEmailConfirmation
          ? `Employee ${values.full_name} created! Confirmation email sent.`
          : `Employee ${values.full_name} created and ready to sign in!`
      );
      form.reset();
      setCreateOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create employee');
    }
  };

  const handleSendPasswordReset = async (emp: Profile) => {
    setUpdatingId(emp.id);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(emp.email, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) throw error;
      toast.success(`Password reset email sent to ${emp.email}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send password reset');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRemoveUser = async () => {
    if (!removingEmp) return;
    setUpdatingId(removingEmp.id);
    try {
      const updated = await employeesService.updateProfile(removingEmp.id, { is_active: false });
      setEmployees((prev) => prev.map((p) => (p.id === removingEmp.id ? updated : p)));
      toast.success(`${removingEmp.full_name} has been deactivated and removed from active access.`);
      setRemovingEmp(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove user');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleActive = async (emp: Profile) => {
    if (emp.id === currentUser?.id) {
      toast.error('You cannot deactivate your own admin account.');
      return;
    }
    setUpdatingId(emp.id);
    try {
      const updated = await employeesService.updateProfile(emp.id, { is_active: !emp.is_active });
      setEmployees((prev) => prev.map((p) => (p.id === emp.id ? updated : p)));
      toast.success(`${emp.full_name} is now ${updated.is_active ? 'active' : 'inactive'}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleRole = async (emp: Profile) => {
    if (emp.id === currentUser?.id) {
      toast.error('You cannot demote your own admin account.');
      return;
    }
    const nextRole = emp.role === 'admin' ? 'employee' : 'admin';
    setUpdatingId(emp.id);
    try {
      const updated = await employeesService.updateRole(emp.id, nextRole);
      setEmployees((prev) => prev.map((p) => (p.id === emp.id ? updated : p)));
      toast.success(`${emp.full_name} role updated to ${nextRole}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update role');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#4D2A00]">Employees</h1>
          <p className="text-sm text-[#7A6A58] mt-0.5">Create employee logins, manage roles, and control account status.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-[#7A6A58] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by name, email..."
              className="w-full h-9.5 pl-9 pr-3 text-sm bg-white border border-[#E8DFD3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D2A00]/20 focus:border-[#4D2A00]"
            />
          </div>
          <Button onClick={() => setCreateOpen(true)} icon={<UserPlus className="h-4 w-4" />}>
            Create Employee
          </Button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No employees found"
          description="Click Create Employee above to provision a new employee account."
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)} icon={<UserPlus className="h-4 w-4" />}>
              Create Employee
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E8DFD3] bg-[#FDFBF7] text-[11px] font-semibold uppercase tracking-wider text-[#7A6A58]">
                  <th className="py-3 px-5">Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Department &amp; Title</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Joined</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD3] text-sm">
                {filtered.map((emp) => (
                  <tr key={emp.id} className="hover:bg-[#FDFBF7]/80 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-[#F5EFE6] text-[#4D2A00] font-semibold text-xs flex items-center justify-center shrink-0">
                          {getInitials(emp.full_name)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#4D2A00] truncate">{emp.full_name}</p>
                          <p className="text-xs text-[#7A6A58] truncate">{emp.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone={emp.role === 'admin' ? 'violet' : 'blue'}>
                        <Shield className="h-3 w-3" />
                        {emp.role === 'admin' ? 'Admin' : 'Employee'}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs font-medium text-[#4D2A00]">{emp.job_title}</p>
                      <p className="text-xs text-[#7A6A58]">{emp.department}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone={emp.is_active ? 'success' : 'danger'}>
                        {emp.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#7A6A58] tabular-nums">
                      {formatISTDate(emp.created_at)}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {emp.id !== currentUser?.id && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              loading={updatingId === emp.id}
                              onClick={() => handleToggleRole(emp)}
                            >
                              {emp.role === 'admin' ? 'Make Employee' : 'Make Admin'}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              loading={updatingId === emp.id}
                              onClick={() => handleSendPasswordReset(emp)}
                              title="Send password reset email"
                              icon={<KeyRound className="h-3.5 w-3.5" />}
                            >
                              Reset Pass
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              loading={updatingId === emp.id}
                              onClick={() => (emp.is_active ? setRemovingEmp(emp) : handleToggleActive(emp))}
                              icon={emp.is_active ? <Trash2 className="h-3.5 w-3.5 text-[#EF4444]" /> : <UserCheck className="h-3.5 w-3.5" />}
                            >
                              {emp.is_active ? 'Remove' : 'Activate'}
                            </Button>
                          </>
                        )}
                        <Link
                          to={`/admin/employees/${emp.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#2563EB] hover:bg-[#EFF6FF] transition-colors"
                        >
                          Details <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Employee Account"
        subtitle="Provision login credentials for a new team member."
      >
        <form onSubmit={form.handleSubmit(onCreateEmployee)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#4D2A00] mb-1">Full Name *</label>
              <input
                type="text"
                placeholder="Priya Nair"
                {...form.register('full_name')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
              />
              {form.formState.errors.full_name && (
                <p className="text-xs text-[#EF4444] mt-1">{form.formState.errors.full_name.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D2A00] mb-1">Work Email *</label>
              <input
                type="email"
                placeholder="priya@logfly.com"
                {...form.register('email')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
              />
              {form.formState.errors.email && (
                <p className="text-xs text-[#EF4444] mt-1">{form.formState.errors.email.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D2A00] mb-1">Password *</label>
              <div className="relative">
                <input
                  type={showCreatePassword ? 'text' : 'password'}
                  placeholder="Minimum 8 characters"
                  {...form.register('password')}
                  className="w-full h-10 pl-3 pr-10 text-sm bg-white border border-[#E8DFD3] rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => setShowCreatePassword((v) => !v)}
                  aria-label={showCreatePassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#7A6A58] hover:text-[#4D2A00] cursor-pointer"
                >
                  {showCreatePassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.formState.errors.password && (
                <p className="text-xs text-[#EF4444] mt-1">{form.formState.errors.password.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D2A00] mb-1">Phone</label>
              <input
                type="text"
                placeholder="+91 98765 43210"
                {...form.register('phone')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D2A00] mb-1">Job Title *</label>
              <input
                type="text"
                {...form.register('job_title')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D2A00] mb-1">Department *</label>
              <select
                {...form.register('department')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg text-[#4D2A00] focus:outline-none focus:ring-2 focus:ring-[#4D2A00]/20 focus:border-[#4D2A00]"
              >
                <option value="General">General</option>
                <option value="Engineering">Engineering</option>
                <option value="Design">Design</option>
                <option value="Operations">Operations</option>
                <option value="Marketing">Marketing</option>
                <option value="Sales">Sales</option>
                <option value="HR & Finance">HR &amp; Finance</option>
                <option value="Customer Support">Customer Support</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={form.formState.isSubmitting} icon={<UserPlus className="h-4 w-4" />}>
              Create Employee
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(removingEmp)}
        onClose={() => setRemovingEmp(null)}
        onConfirm={handleRemoveUser}
        title="Remove User Access"
        description={`Are you sure you want to remove ${removingEmp?.full_name ?? 'this user'}? Their account will be deactivated and blocked from signing in while preserving audit history.`}
        confirmLabel="Remove User"
        variant="danger"
        loading={updatingId === removingEmp?.id}
      />
    </div>
  );
}
