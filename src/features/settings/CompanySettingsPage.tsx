import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Save } from 'lucide-react';
import { attendanceService } from '@/services/attendance.service';
import { companySettingsSchema } from '@/validation/schemas';
import type { CompanySettings } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { CardSkeleton } from '@/components/ui/Skeleton';

type SettingsFormValues = {
  company_name: string;
  work_start_time: string;
  work_end_time: string;
  late_threshold_minutes: number;
  half_day_threshold_minutes: number;
  auto_pause_task_on_break: boolean;
};

export function CompanySettingsPage() {
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [loading, setLoading] = useState(true);

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(companySettingsSchema) as never,
    defaultValues: {
      company_name: 'Logfly',
      work_start_time: '09:30',
      work_end_time: '18:30',
      late_threshold_minutes: 15,
      half_day_threshold_minutes: 240,
      auto_pause_task_on_break: true,
    },
  });

  useEffect(() => {
    attendanceService
      .getCompanySettings()
      .then((data) => {
        if (data) {
          setSettings(data);
          form.reset({
            company_name: data.company_name,
            work_start_time: data.work_start_time.slice(0, 5),
            work_end_time: data.work_end_time.slice(0, 5),
            late_threshold_minutes: data.late_threshold_minutes,
            half_day_threshold_minutes: data.half_day_threshold_minutes,
            auto_pause_task_on_break: data.auto_pause_task_on_break,
          });
        }
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load settings'))
      .finally(() => setLoading(false));
  }, [form]);

  const onSubmit = async (values: SettingsFormValues) => {
    if (!settings) return;
    try {
      const updated = await attendanceService.updateCompanySettings(settings.id, {
        ...values,
        work_start_time: values.work_start_time.length === 5 ? `${values.work_start_time}:00` : values.work_start_time,
        work_end_time: values.work_end_time.length === 5 ? `${values.work_end_time}:00` : values.work_end_time,
      });
      setSettings(updated);
      toast.success('Company settings saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save settings');
    }
  };

  if (loading) return <CardSkeleton />;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">Company Settings</h1>
        <p className="text-sm text-[#64748B] mt-0.5">Configure working hours, late arrival rules, and timer policies (Asia/Kolkata).</p>
      </div>

      <Card>
        <CardHeader title="Attendance & Timer Policy" subtitle="Enforced server-side in PostgreSQL functions" />
        <form onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Company Name</label>
            <input
              type="text"
              {...form.register('company_name')}
              className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Work Start Time (IST)</label>
              <input
                type="time"
                {...form.register('work_start_time')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Work End Time (IST)</label>
              <input
                type="time"
                {...form.register('work_end_time')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Late Threshold (minutes)</label>
              <input
                type="number"
                {...form.register('late_threshold_minutes')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Half-Day Threshold (minutes)</label>
              <input
                type="number"
                {...form.register('half_day_threshold_minutes')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg tabular-nums"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer">
            <input
              type="checkbox"
              {...form.register('auto_pause_task_on_break')}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
            />
            <div>
              <p className="text-xs font-semibold text-[#172033]">Auto-pause active task timer on break start</p>
              <p className="text-[11px] text-[#64748B]">When enabled, starting a break automatically pauses any running task timer.</p>
            </div>
          </label>

          <div className="pt-2 flex justify-end">
            <Button type="submit" loading={form.formState.isSubmitting} icon={<Save className="h-4 w-4" />}>
              Save Settings
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
