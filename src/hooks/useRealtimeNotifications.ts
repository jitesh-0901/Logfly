import { useCallback, useEffect, useId, useState } from 'react';
import { toast } from 'sonner';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { notificationsService } from '@/services/notifications.service';
import type { NotificationRecord } from '@/types/database.types';

export function useRealtimeNotifications(userId: string | undefined) {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const instanceId = useId();

  const load = useCallback(async () => {
    if (!userId || !isSupabaseConfigured) {
      setNotifications([]);
      setLoading(false);
      return;
    }
    try {
      const rows = await notificationsService.getMyNotifications(userId);
      setNotifications(rows);
    } catch {
      // ignore transient errors
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  // Periodically trigger automatic deadline approaching & overdue notifications
  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;

    let timerId: number | undefined;
    const checkDeadlines = async () => {
      try {
        const { error } = await supabase.rpc('check_and_notify_deadlines');
        if (error && error.code === 'PGRST202' && timerId !== undefined) {
          window.clearInterval(timerId);
        }
      } catch {
        // ignore if 008_deadline_notifications.sql has not been applied yet
      }
    };

    checkDeadlines();
    timerId = window.setInterval(checkDeadlines, 5 * 60 * 1000);
    return () => {
      if (timerId !== undefined) window.clearInterval(timerId);
    };
  }, [userId]);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;

    const channelName = `notifications:${userId}:${instanceId}:${Math.random().toString(36).slice(2, 8)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const item = payload.new as NotificationRecord;
          setNotifications((prev) => [item, ...prev]);
          toast.info(item.title, { description: item.message });
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try {
              new window.Notification(item.title, {
                body: item.message,
                icon: '/favicon.svg',
              });
            } catch {
              // ignore browser notification restriction
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const updated = payload.new as NotificationRecord;
          setNotifications((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, instanceId]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    await notificationsService.markAsRead(id);
  };

  const markAllRead = async () => {
    if (!userId) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await notificationsService.markAllAsRead(userId);
  };

  return { notifications, unreadCount, loading, reload: load, markRead, markAllRead };
}
