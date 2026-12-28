import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useRealtimeNotifications } from '@/hooks/useRealtimeNotifications';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatISTDateTime } from '@/utils/timezone';

export function NotificationsPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { notifications, unreadCount, loading, markRead, markAllRead } = useRealtimeNotifications(profile?.id);

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Notifications</h1>
          <p className="text-sm text-[#64748B] mt-0.5">Realtime alerts for tasks, reviews, and attendance.</p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllRead} icon={<CheckCheck className="h-4 w-4" />}>
            Mark all read ({unreadCount})
          </Button>
        )}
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
        <Card className="overflow-hidden divide-y divide-[#E2E8F0]">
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
              className={`w-full text-left p-4 hover:bg-[#F8FAFC] transition-colors flex items-start justify-between gap-4 cursor-pointer ${
                !n.is_read ? 'bg-[#EFF6FF]/40' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!n.is_read && <span className="h-2 w-2 rounded-full bg-[#2563EB]" />}
                  <p className="text-sm font-semibold text-[#172033]">{n.title}</p>
                </div>
                <p className="text-xs text-[#64748B]">{n.message}</p>
              </div>
              <span className="text-[11px] text-[#94A3B8] tabular-nums shrink-0">{formatISTDateTime(n.created_at)}</span>
            </button>
          ))}
        </Card>
      )}
    </div>
  );
}
