import { supabase } from '@/services/supabase';
import type { MeetingRecord } from '@/types/database.types';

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
    agenda: string;
    assigned_to: string | null;
    created_by: string;
    notifyUserIds: string[];
  }): Promise<MeetingRecord> {
    const { data, error } = await supabase
      .from('meetings')
      .insert({
        title: payload.title.trim(),
        meet_url: payload.meet_url.trim(),
        scheduled_at: payload.scheduled_at,
        duration_minutes: payload.duration_minutes,
        agenda: payload.agenda.trim(),
        assigned_to: payload.assigned_to,
        created_by: payload.created_by,
      })
      .select('*')
      .single();
    if (error) throw error;

    // Notify assigned employee(s)
    for (const uid of payload.notifyUserIds) {
      await supabase.rpc('send_admin_notification', {
        p_user_id: uid,
        p_title: `Meeting Assigned: ${payload.title.trim()}`,
        p_message: `Join link: ${payload.meet_url.trim()}`,
        p_related_task_id: null,
      });
    }

    return data as MeetingRecord;
  },

  async deleteMeeting(id: string): Promise<void> {
    const { error } = await supabase.from('meetings').delete().eq('id', id);
    if (error) throw error;
  },
};
