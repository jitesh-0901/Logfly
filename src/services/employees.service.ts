import { supabase } from '@/services/supabase';
import type { ActivityLog, Announcement, AnnouncementPriority, Profile, UserRole } from '@/types/database.types';

export const employeesService = {
  async getAllProfiles(): Promise<Profile[]> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []) as Profile[];
  },

  async getProfileById(id: string): Promise<Profile | null> {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data as Profile | null;
  },

  async updateProfile(
    id: string,
    payload: Partial<Pick<Profile, 'full_name' | 'phone' | 'job_title' | 'department' | 'role' | 'is_active'>>
  ): Promise<Profile> {
    const { data, error } = await supabase.from('profiles').update(payload).eq('id', id).select('*').single();
    if (error) throw error;
    return data as Profile;
  },

  async updateRole(id: string, role: UserRole): Promise<Profile> {
    return this.updateProfile(id, { role });
  },

  async getAnnouncements(): Promise<Announcement[]> {
    const { data, error } = await supabase
      .from('announcements')
      .select('*, author:profiles!announcements_created_by_fkey(*)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as Announcement[];
  },

  async createAnnouncement(payload: {
    title: string;
    content: string;
    priority: AnnouncementPriority;
    created_by: string;
  }): Promise<Announcement> {
    const { data, error } = await supabase.from('announcements').insert(payload).select('*').single();
    if (error) throw error;
    return data as Announcement;
  },

  async deleteAnnouncement(id: string): Promise<void> {
    const { error } = await supabase.from('announcements').delete().eq('id', id);
    if (error) throw error;
  },

  async getActivityLogs(limit = 100): Promise<ActivityLog[]> {
    const { data, error } = await supabase
      .from('activity_logs')
      .select('*, actor:profiles(*)')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as ActivityLog[];
  },
};
