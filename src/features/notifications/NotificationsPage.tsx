import { useState } from 'react';
import { Bell, BellRing, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/AuthContext';
import { useRealtimeNotifications } from '@/hooks/useRealtimeNotifications';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatISTDateTime } from '@/utils/timezone';

export function NotificationsPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { notifications, unreadCount, loading, markRead, markAllRead } = useRealtimeNotifications(profile?.id);
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const requestDevicePermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast.error('This browser does not support device notifications.');
      return;
    }
    const result = await Notification.requestPermission();
    setPerm(result);
    if (result === 'granted') {
      toast.success('Device notifications enabled!');
      new window.Notification('Logfly Notifications Active', {
        body: 'You will now receive realtime alerts on this device.',
        icon: '/favicon.svg',
      });
    } else if (result === 'denied') {
      toast.error('Device notifications were blocked in browser settings.');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#4D2A00]">Notifications</h1>
          <p className="text-sm text-[#7A6A58] mt-0.5">Realtime alerts for tasks, meetings, reviews, and deadlines.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {perm === 'default' && (
            <Button variant="outline" size="sm" onClick={requestDevicePermission} icon={<BellRing className="h-4 w-4" />}>
              Enable Device Alerts
            </Button>
          )}
          {perm === 'granted' && <Badge tone="success">Device Alerts On</Badge>}
          {perm === 'denied' && <Badge tone="warning">Device Alerts Blocked</Badge>}
          {unreadCount > 0 && (
            <Button variant="outline" size="sm" onClick={markAllRead} icon={<CheckCheck className="h-4 w-4" />}>
              Mark all read ({unreadCount})
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="All caught up"
          description="You have no notifications right now."
        />
      ) : (
        <Card className="overflow-hidden divide-y divide-[#E8DFD3]">
          {notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={async () => {
                if (!n.is_read) await markRead(n.id);
                if (n.related_task_id) {
                  navigate(profile?.role === 'admin' ? '/admin/tasks' : `/employee/tasks/${n.related_task_id}`);
                }
              }}
              className={`w-full text-left p-4 hover:bg-[#FDFBF7] transition-colors flex items-start justify-between gap-4 cursor-pointer ${
                !n.is_read ? 'bg-[#F5EFE6]/50' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!n.is_read && <span className="h-2 w-2 rounded-full bg-[#4D2A00]" />}
                  <p className="text-sm font-semibold text-[#4D2A00]">{n.title}</p>
                </div>
                <p className="text-xs text-[#7A6A58]">{n.message}</p>
              </div>
              <span className="text-[11px] text-[#A39585] tabular-nums shrink-0">{formatISTDateTime(n.created_at)}</span>
            </button>
          ))}
        </Card>
      )}
    </div>
  );
}
