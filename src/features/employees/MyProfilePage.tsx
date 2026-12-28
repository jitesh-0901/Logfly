import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Camera, Save, Shield } from 'lucide-react';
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

async function resizeImageToDataUrl(file: File, maxSize = 200): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas not supported'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function MyProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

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

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 200);
      await employeesService.updateProfile(profile.id, { avatar_url: dataUrl });
      await refreshProfile();
      toast.success('Profile photo updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update profile photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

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
        <h1 className="text-2xl font-bold text-[#4D2A00]">My Profile</h1>
        <p className="text-sm text-[#7A6A58] mt-0.5">Manage your profile photo, contact, and role details.</p>
      </div>

      <Card>
        <CardHeader title="Account Overview" />
        <div className="p-6 flex items-center gap-4 border-b border-[#E8DFD3]">
          <div className="relative group shrink-0">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name}
                className="h-16 w-16 rounded-2xl object-cover border border-[#E8DFD3]"
              />
            ) : (
              <div className="h-16 w-16 rounded-2xl bg-[#F5EFE6] text-[#4D2A00] font-bold text-lg flex items-center justify-center border border-[#E8DFD3]">
                {getInitials(profile?.full_name)}
              </div>
            )}
            <label
              title="Upload profile photo"
              className="absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-full bg-[#4D2A00] text-[#FDFBF7] flex items-center justify-center shadow-sm cursor-pointer hover:bg-[#331B00] transition-colors"
            >
              <Camera className="h-3.5 w-3.5" />
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                disabled={uploadingPhoto}
                onChange={handlePhotoChange}
              />
            </label>
          </div>

          <div>
            <p className="text-base font-semibold text-[#4D2A00]">{profile?.full_name}</p>
            <p className="text-xs text-[#7A6A58]">{profile?.email}</p>
            <div className="mt-1.5 flex items-center gap-2">
              <Badge tone={profile?.role === 'admin' ? 'violet' : 'blue'}>
                <Shield className="h-3 w-3" /> {profile?.role}
              </Badge>
              {uploadingPhoto && <span className="text-[11px] text-[#7A6A58]">Uploading photo...</span>}
            </div>
          </div>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#4D2A00] mb-1.5">Full Name</label>
              <input
                type="text"
                {...form.register('full_name')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D2A00]/20 focus:border-[#4D2A00]"
              />
              {form.formState.errors.full_name && (
                <p className="text-xs text-[#EF4444] mt-1">{form.formState.errors.full_name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4D2A00] mb-1.5">Phone</label>
              <input
                type="text"
                placeholder="+91 98765 43210"
                {...form.register('phone')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D2A00]/20 focus:border-[#4D2A00]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4D2A00] mb-1.5">Job Title</label>
              <input
                type="text"
                {...form.register('job_title')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D2A00]/20 focus:border-[#4D2A00]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4D2A00] mb-1.5">Department</label>
              <input
                type="text"
                {...form.register('department')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D2A00]/20 focus:border-[#4D2A00]"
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
