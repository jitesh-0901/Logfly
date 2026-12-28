import { supabase } from '@/services/supabase';
import type { NotificationRecord } from '@/types/database.types';

export const notificationsService = {
  async getMyNotifications(userId: string, limit = 50): Promise<NotificationRecord[]> {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as NotificationRecord[];
  },

  async markAsRead(notificationId: string): Promise<void> {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId);
    if (error) throw error;
  },

  async markAllAsRead(userId: string): Promise<void> {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false);
    if (error) throw error;
  },

  async notifyUserSafe(
    userId: string,
    title: string,
    message: string,
    relatedTaskId: string | null = null
  ): Promise<void> {
    try {
      await supabase.rpc('send_admin_notification', {
        p_user_id: userId,
        p_title: title,
        p_message: message,
        p_related_task_id: relatedTaskId,
      });
    } catch {
      // ignore if RPC is not yet deployed
    }
  },

  async notifyAllEmployeesSafe(title: string, message: string): Promise<void> {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('id')
        .eq('role', 'employee')
        .eq('is_active', true);

      for (const emp of data ?? []) {
        await this.notifyUserSafe(emp.id, title, message);
      }
    } catch {
      // ignore transient notification errors
    }
  },
};
