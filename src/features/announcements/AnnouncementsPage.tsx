import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Megaphone, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { employeesService } from '@/services/employees.service';
import { announcementSchema } from '@/validation/schemas';
import type { Announcement, AnnouncementPriority } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatISTDateTime } from '@/utils/timezone';

type AnnouncementValues = {
  title: string;
  content: string;
  priority: AnnouncementPriority;
};

export function AnnouncementsPage() {
  const { user, profile } = useAuth();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  const form = useForm<AnnouncementValues>({
    resolver: zodResolver(announcementSchema),
    defaultValues: { title: '', content: '', priority: 'normal' },
  });

  const load = useCallback(async () => {
    try {
      const data = await employeesService.getAnnouncements();
      setItems(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load announcements');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onSubmit = async (values: AnnouncementValues) => {
    if (!user) return;
    try {
      await employeesService.createAnnouncement({
        title: values.title,
        content: values.content,
        priority: values.priority,
        created_by: user.id,
      });
      toast.success('Announcement published');
      form.reset({ title: '', content: '', priority: 'normal' });
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to publish announcement');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await employeesService.deleteAnnouncement(id);
      toast.success('Announcement removed');
      setItems((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete');
    }
  };

  const priorityTone = (p: AnnouncementPriority) =>
    p === 'urgent' ? 'danger' : p === 'important' ? 'warning' : 'blue';

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">Announcements</h1>
        <p className="text-sm text-[#64748B] mt-0.5">Company-wide updates and policy notices.</p>
      </div>

      {profile?.role === 'admin' && (
        <Card>
          <CardHeader title="Publish Announcement" />
          <form onSubmit={form.handleSubmit(onSubmit)} className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#172033] mb-1">Title</label>
                <input
                  type="text"
                  {...form.register('title')}
                  placeholder="e.g., Holiday Schedule Update"
                  className="w-full h-9.5 px-3 text-sm border border-[#E2E8F0] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1">Priority</label>
                <select {...form.register('priority')} className="w-full h-9.5 px-3 text-sm border border-[#E2E8F0] rounded-lg">
                  <option value="normal">Normal</option>
                  <option value="important">Important</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1">Message</label>
              <textarea
                rows={3}
                {...form.register('content')}
                placeholder="Write announcement details..."
                className="w-full p-3 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={form.formState.isSubmitting} icon={<Plus className="h-4 w-4" />}>
                Publish
              </Button>
            </div>
          </form>
        </Card>
      )}

      {!loading && items.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-5 w-5" />}
          title="No announcements"
          description="Company updates posted by admins will appear here."
        />
      ) : (
        <div className="space-y-4">
          {items.map((a) => (
            <Card key={a.id} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-[#172033]">{a.title}</h3>
                    <Badge tone={priorityTone(a.priority)}>{a.priority}</Badge>
                  </div>
                  <p className="text-sm text-[#172033] whitespace-pre-wrap">{a.content}</p>
                  <p className="text-[11px] text-[#64748B]">
                    Posted by {a.author?.full_name ?? 'Admin'} · {formatISTDateTime(a.created_at)}
                  </p>
                </div>
                {profile?.role === 'admin' && (
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(a.id)} icon={<Trash2 className="h-3.5 w-3.5 text-[#EF4444]" />} />
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
