import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Calendar, Copy, ExternalLink, Plus, Trash2, Video } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { meetingsService } from '@/services/meetings.service';
import { employeesService } from '@/services/employees.service';
import type { MeetingRecord, Profile, TaskPriority } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PriorityBadge } from '@/components/shared/StatusBadge';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatISTDateTime, istDatetimeLocalToUTCISO } from '@/utils/timezone';

export function MeetingsPage() {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === 'admin';

  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState('');
  const [meetUrl, setMeetUrl] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [assignedTo, setAssignedTo] = useState('ALL');
  const [agenda, setAgenda] = useState('');

  const load = useCallback(async () => {
    try {
      const [m, e] = await Promise.all([
        meetingsService.getMeetings(),
        isAdmin ? employeesService.getAllProfiles() : Promise.resolve([]),
      ]);
      setMeetings(m);
      setEmployees(e.filter((p) => p.is_active && p.role === 'employee'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load meetings');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (title.trim().length < 2 || !meetUrl.trim() || !scheduledAt) {
      toast.error('Please fill in Meeting Title, Meet Link URL, and Date/Time.');
      return;
    }

    let normalizedUrl = meetUrl.trim();
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    const targetIds =
      assignedTo === 'ALL'
        ? employees.map((emp) => emp.id)
        : [assignedTo];

    setSubmitting(true);
    try {
      await meetingsService.createMeeting({
        title,
        meet_url: normalizedUrl,
        scheduled_at: istDatetimeLocalToUTCISO(scheduledAt),
        duration_minutes: Number(durationMinutes) || 30,
        priority,
        agenda,
        assigned_to: assignedTo === 'ALL' ? null : assignedTo,
        created_by: user.id,
        notifyUserIds: targetIds,
      });
      toast.success('Meeting link assigned and employees notified!');
      setTitle('');
      setMeetUrl('');
      setScheduledAt('');
      setPriority('Medium');
      setAgenda('');
      setAssignedTo('ALL');
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : (err as { message?: string })?.message;
      toast.error(msg || 'Failed to assign meeting');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await meetingsService.deleteMeeting(id);
      setMeetings((prev) => prev.filter((m) => m.id !== id));
      toast.success('Meeting removed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove meeting');
    }
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Meet link copied');
    } catch {
      toast.error('Could not copy link');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#4D2A00]">Meetings</h1>
        <p className="text-sm text-[#7A6A58] mt-0.5">
          {isAdmin
            ? 'Assign Google Meet / Zoom / Teams links to employees or the whole team.'
            : 'View your scheduled meetings and join with one click.'}
        </p>
      </div>

      {isAdmin && (
        <Card>
          <CardHeader title="Assign Meeting Link" subtitle="Scheduled in Asia/Kolkata (IST)" />
          <form onSubmit={handleCreate} className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4D2A00] mb-1">Meeting Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Daily Standup / Sprint Review"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4D2A00] mb-1">Meet Link URL *</label>
                <input
                  type="text"
                  value={meetUrl}
                  onChange={(e) => setMeetUrl(e.target.value)}
                  placeholder="https://meet.google.com/abc-defg-hij"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4D2A00] mb-1">Assign To *</label>
                <select
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
                >
                  <option value="ALL">All Employees</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4D2A00] mb-1">Date &amp; Time (IST) *</label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4D2A00] mb-1">Duration (minutes)</label>
                <input
                  type="number"
                  min={5}
                  max={480}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4D2A00] mb-1">Priority *</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>

              <div className="sm:col-span-2 lg:col-span-2">
                <label className="block text-xs font-medium text-[#4D2A00] mb-1">Agenda / Notes</label>
                <input
                  type="text"
                  value={agenda}
                  onChange={(e) => setAgenda(e.target.value)}
                  placeholder="Optional discussion topics..."
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" loading={submitting} icon={<Plus className="h-4 w-4" />}>
                Assign Meet Link
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <TableSkeleton rows={4} />
      ) : meetings.length === 0 ? (
        <EmptyState
          icon={<Video className="h-5 w-5" />}
          title="No meetings scheduled"
          description={
            isAdmin
              ? 'Use the form above to assign a meeting link to your team.'
              : 'Assigned meeting links from your Admin will appear here.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {meetings.map((m) => (
            <Card key={m.id} hover className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-[#F5EFE6] text-[#4D2A00] flex items-center justify-center shrink-0">
                      <Video className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#4D2A00]">{m.title}</h3>
                      <p className="text-[11px] text-[#7A6A58] flex items-center gap-1 tabular-nums">
                        <Calendar className="h-3 w-3" /> {formatISTDateTime(m.scheduled_at)} · {m.duration_minutes}m
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <PriorityBadge priority={m.priority ?? 'Medium'} />
                    <Badge tone={m.assigned_to ? 'blue' : 'violet'}>
                      {m.assigned_to ? m.assignee?.full_name ?? 'Assigned' : 'All Team'}
                    </Badge>
                  </div>
                </div>

                {m.agenda && <p className="text-xs text-[#7A6A58]">{m.agenda}</p>}
                <p className="text-[11px] font-mono text-[#2563EB] truncate">{m.meet_url}</p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E8DFD3]">
                <div className="flex items-center gap-2">
                  <a href={m.meet_url} target="_blank" rel="noopener noreferrer">
                    <Button size="sm" icon={<ExternalLink className="h-3.5 w-3.5" />}>
                      Join Meet
                    </Button>
                  </a>
                  <Button size="sm" variant="outline" onClick={() => copyLink(m.meet_url)} icon={<Copy className="h-3.5 w-3.5" />}>
                    Copy
                  </Button>
                </div>
                {isAdmin && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDelete(m.id)}
                    icon={<Trash2 className="h-3.5 w-3.5 text-[#EF4444]" />}
                  />
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
