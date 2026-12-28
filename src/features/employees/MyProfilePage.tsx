import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Save, Shield } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { employeesService } from '@/services/employees.service';
import { profileUpdateSchema } from '@/validation/schemas';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { getInitials } from '@/utils/formatters';

type ProfileFormValues = {
  full_name: string;
  phone?: string;
  job_title: string;
  department: string;
};

export function MyProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      full_name: profile?.full_name ?? '',
      phone: profile?.phone ?? '',
      job_title: profile?.job_title ?? '',
      department: profile?.department ?? '',
    },
  });

  useEffect(() => {
    if (profile) {
      form.reset({
        full_name: profile.full_name,
        phone: profile.phone ?? '',
        job_title: profile.job_title,
        department: profile.department,
      });
    }
  }, [profile, form]);

  const onSubmit = async (values: ProfileFormValues) => {
    if (!profile) return;
    try {
      await employeesService.updateProfile(profile.id, {
        full_name: values.full_name,
        phone: values.phone || null,
        job_title: values.job_title,
        department: values.department,
      });
      await refreshProfile();
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update profile');
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">My Profile</h1>
        <p className="text-sm text-[#64748B] mt-0.5">Keep your contact and role details up to date.</p>
      </div>

      <Card>
        <CardHeader title="Account Overview" />
        <div className="p-6 flex items-center gap-4 border-b border-[#E2E8F0]">
          <div className="h-14 w-14 rounded-2xl bg-[#2563EB]/10 text-[#2563EB] font-bold text-lg flex items-center justify-center">
            {getInitials(profile?.full_name)}
          </div>
          <div>
            <p className="text-base font-semibold text-[#172033]">{profile?.full_name}</p>
            <p className="text-xs text-[#64748B]">{profile?.email}</p>
            <div className="mt-1.5">
              <Badge tone="blue">
                <Shield className="h-3 w-3" /> {profile?.role}
              </Badge>
            </div>
          </div>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Full Name</label>
              <input
                type="text"
                {...form.register('full_name')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
              {form.formState.errors.full_name && (
                <p className="text-xs text-[#EF4444] mt-1">{form.formState.errors.full_name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Phone</label>
              <input
                type="text"
                placeholder="+91 98765 43210"
                {...form.register('phone')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Job Title</label>
              <input
                type="text"
                {...form.register('job_title')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Department</label>
              <input
                type="text"
                {...form.register('department')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="submit" loading={form.formState.isSubmitting} icon={<Save className="h-4 w-4" />}>
              Save Changes
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
