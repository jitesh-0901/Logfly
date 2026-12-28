import { supabase } from '@/services/supabase';
import { notificationsService } from '@/services/notifications.service';
import type { MeetingRecord, TaskPriority } from '@/types/database.types';

export const meetingsService = {
  async getMeetings(): Promise<MeetingRecord[]> {
    const { data, error } = await supabase
      .from('meetings')
      .select(`
        *,
        assignee:profiles!meetings_assigned_to_fkey(*),
        creator:profiles!meetings_created_by_fkey(*)
      `)
      .order('scheduled_at', { ascending: true });
    if (error) throw error;
    return (data ?? []) as MeetingRecord[];
  },

  async createMeeting(payload: {
    title: string;
    meet_url: string;
    scheduled_at: string;
    duration_minutes: number;
    priority: TaskPriority;
    agenda: string;
    assigned_to: string | null;
    created_by: string;
    notifyUserIds: string[];
  }): Promise<MeetingRecord> {
    const baseRow = {
      title: payload.title.trim(),
      meet_url: payload.meet_url.trim(),
      scheduled_at: payload.scheduled_at,
      duration_minutes: payload.duration_minutes,
      agenda: payload.agenda.trim(),
      assigned_to: payload.assigned_to,
      created_by: payload.created_by,
    };

    let { data, error } = await supabase
      .from('meetings')
      .insert({ ...baseRow, priority: payload.priority })
      .select('*')
      .single();

    // Fallback if 007_meeting_priority.sql has not been applied yet
    if (error && (error.code === '42703' || error.message?.includes('priority'))) {
      const retry = await supabase.from('meetings').insert(baseRow).select('*').single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;

    // Notify assigned employee(s) without blocking meeting creation
    const whenText = new Date(payload.scheduled_at).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    for (const uid of payload.notifyUserIds) {
      await notificationsService.notifyUserSafe(
        uid,
        `Meeting Assigned (${payload.priority}): ${payload.title.trim()}`,
        `${whenText} IST · Join: ${payload.meet_url.trim()}`
      );
    }

    return data as MeetingRecord;
  },

  async deleteMeeting(id: string): Promise<void> {
    const { error } = await supabase.from('meetings').delete().eq('id', id);
    if (error) throw error;
  },
};
