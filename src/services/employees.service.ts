import { createEphemeralSupabaseClient, supabase } from '@/services/supabase';
import { notificationsService } from '@/services/notifications.service';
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
    payload: Partial<Pick<Profile, 'full_name' | 'phone' | 'job_title' | 'department' | 'avatar_url' | 'role' | 'is_active'>>
  ): Promise<Profile> {
    const { data, error } = await supabase.from('profiles').update(payload).eq('id', id).select('*').single();
    if (error) throw error;
    return data as Profile;
  },

  async updateRole(id: string, role: UserRole): Promise<Profile> {
    const updated = await this.updateProfile(id, { role });
    await notificationsService.notifyUserSafe(
      id,
      'Account Role Updated',
      `Your workspace role has been updated to ${role}.`
    );
    return updated;
  },

  async createEmployeeAccount(payload: {
    email: string;
    password: string;
    full_name: string;
    job_title: string;
    department: string;
    phone?: string;
  }): Promise<{ userId: string; needsEmailConfirmation: boolean }> {
    const ephemeral = createEphemeralSupabaseClient();
    const { data, error } = await ephemeral.auth.signUp({
      email: payload.email.trim(),
      password: payload.password,
      options: {
        data: { full_name: payload.full_name.trim() },
      },
    });
    if (error) throw error;
    if (!data.user) throw new Error('User creation failed');

    // Wait briefly for handle_new_user trigger, then update job_title/department/phone as Admin
    await new Promise((r) => setTimeout(r, 400));
    await supabase
      .from('profiles')
      .update({
        full_name: payload.full_name.trim(),
        job_title: payload.job_title.trim(),
        department: payload.department.trim(),
        phone: payload.phone?.trim() || null,
        role: 'employee',
      })
      .eq('id', data.user.id);

    await notificationsService.notifyUserSafe(
      data.user.id,
      'Welcome to Logfly',
      `Your account has been provisioned by Admin (${payload.job_title} · ${payload.department}).`
    );

    return {
      userId: data.user.id,
      needsEmailConfirmation: !data.session,
    };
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
    await notificationsService.notifyAllEmployeesSafe(
      `Announcement: ${payload.title}`,
      payload.content
    );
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
