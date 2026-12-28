import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { PlusCircle } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { employeesService } from '@/services/employees.service';
import { tasksService } from '@/services/tasks.service';
import { createTaskSchema } from '@/validation/schemas';
import type { Profile, TaskPriority } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { istDatetimeLocalToUTCISO } from '@/utils/timezone';

type CreateTaskValues = {
  title: string;
  description: string;
  instructions: string;
  priority: TaskPriority;
  employee_id: string;
  start_date?: string;
  deadline?: string;
  estimated_minutes: number | null;
  reference_links: string;
};

export function CreateTaskPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [employees, setEmployees] = useState<Profile[]>([]);

  const form = useForm<CreateTaskValues>({
    resolver: zodResolver(createTaskSchema) as never,
    defaultValues: {
      title: '',
      description: '',
      instructions: '',
      priority: 'Medium',
      employee_id: '',
      start_date: '',
      deadline: '',
      estimated_minutes: null,
      reference_links: '',
    },
  });

  useEffect(() => {
    employeesService
      .getAllProfiles()
      .then((list) => {
        const active = list.filter((p) => p.is_active);
        setEmployees(active);
        const firstEmp = active.find((p) => p.role === 'employee') ?? active[0];
        if (firstEmp) form.setValue('employee_id', firstEmp.id);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load team members'));
  }, [form]);

  const onSubmit = async (values: CreateTaskValues) => {
    if (!user) return;
    try {
      const links = values.reference_links
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      await tasksService.createAndAssignTask({
        title: values.title.trim(),
        description: values.description.trim(),
        instructions: values.instructions.trim(),
        priority: values.priority,
        employee_id: values.employee_id,
        start_date: values.start_date || null,
        deadline: values.deadline ? istDatetimeLocalToUTCISO(values.deadline) : null,
        estimated_minutes: values.estimated_minutes,
        reference_links: links,
        created_by: user.id,
      });

      toast.success('Task created and assigned!');
      navigate('/admin/tasks');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create task');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">Create Task</h1>
        <p className="text-sm text-[#64748B] mt-0.5">Define deliverables, set deadlines (IST), and assign to a team member.</p>
      </div>

      <Card>
        <CardHeader title="Task Specification" />
        <form onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Task Title *</label>
            <input
              type="text"
              placeholder="e.g., Implement Q4 Payroll Reconciliation"
              {...form.register('title')}
              className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
            {form.formState.errors.title && (
              <p className="text-xs text-[#EF4444] mt-1">{form.formState.errors.title.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Assign To *</label>
              <select
                {...form.register('employee_id')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
              >
                <option value="">Select employee...</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.full_name} ({e.role})
                  </option>
                ))}
              </select>
              {form.formState.errors.employee_id && (
                <p className="text-xs text-[#EF4444] mt-1">{form.formState.errors.employee_id.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Priority *</label>
              <select
                {...form.register('priority')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Start Date</label>
              <input
                type="date"
                {...form.register('start_date')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Deadline (IST)</label>
              <input
                type="datetime-local"
                {...form.register('deadline')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Estimated Duration (minutes)</label>
              <input
                type="number"
                min={1}
                placeholder="e.g., 120"
                {...form.register('estimated_minutes')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Description</label>
            <textarea
              rows={3}
              placeholder="High-level summary of what needs to be accomplished..."
              {...form.register('description')}
              className="w-full p-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Detailed Instructions</label>
            <textarea
              rows={4}
              placeholder="Step-by-step acceptance criteria and guidelines..."
              {...form.register('instructions')}
              className="w-full p-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Reference Links (one URL per line)</label>
            <textarea
              rows={2}
              placeholder="https://docs.company.com/spec"
              {...form.register('reference_links')}
              className="w-full p-3 text-sm bg-white border border-[#E2E8F0] rounded-lg font-mono text-xs"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <Button type="button" variant="outline" onClick={() => navigate('/admin/tasks')}>
              Cancel
            </Button>
            <Button type="submit" loading={form.formState.isSubmitting} icon={<PlusCircle className="h-4 w-4" />}>
              Create &amp; Assign Task
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
