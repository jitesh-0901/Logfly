import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Search, Shield, UserCheck, UserX, Users, ArrowRight } from 'lucide-react';
import { employeesService } from '@/services/employees.service';
import { useAuth } from '@/features/auth/AuthContext';
import type { Profile } from '@/types/database.types';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { getInitials } from '@/utils/formatters';
import { formatISTDate } from '@/utils/timezone';

export function EmployeesPage() {
  const { profile: currentUser } = useAuth();
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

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
          <h1 className="text-2xl font-bold text-[#172033]">Employees</h1>
          <p className="text-sm text-[#64748B] mt-0.5">Manage team members, roles, and account status.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name, email, role..."
            className="w-full h-9.5 pl-9 pr-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
          />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No employees found"
          description="New team members appear here automatically after creating an account."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="py-3 px-5">Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Department &amp; Title</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Joined</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {filtered.map((emp) => (
                  <tr key={emp.id} className="hover:bg-[#F8FAFC]/70 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-[#2563EB]/10 text-[#2563EB] font-semibold text-xs flex items-center justify-center shrink-0">
                          {getInitials(emp.full_name)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#172033] truncate">{emp.full_name}</p>
                          <p className="text-xs text-[#64748B] truncate">{emp.email}</p>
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
                      <p className="text-xs font-medium text-[#172033]">{emp.job_title}</p>
                      <p className="text-xs text-[#64748B]">{emp.department}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone={emp.is_active ? 'success' : 'danger'}>
                        {emp.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#64748B] tabular-nums">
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
                              onClick={() => handleToggleActive(emp)}
                              icon={emp.is_active ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                            >
                              {emp.is_active ? 'Deactivate' : 'Activate'}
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
    </div>
  );
}
