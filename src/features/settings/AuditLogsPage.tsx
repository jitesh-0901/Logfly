import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { History } from 'lucide-react';
import { employeesService } from '@/services/employees.service';
import type { ActivityLog } from '@/types/database.types';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatISTDateTime } from '@/utils/timezone';

export function AuditLogsPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    employeesService
      .getActivityLogs(120)
      .then(setLogs)
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load audit logs'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">Audit Logs</h1>
        <p className="text-sm text-[#64748B] mt-0.5">Immutable server-generated audit trail of critical actions.</p>
      </div>

      {loading ? (
        <TableSkeleton rows={8} />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="No audit events yet"
          description="Critical attendance, task, and verification actions are logged here automatically."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="py-3 px-5">Timestamp (IST)</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Entity</th>
                  <th className="py-3 px-5">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-[#F8FAFC]/60">
                    <td className="py-3 px-5 text-[#64748B] tabular-nums whitespace-nowrap">{formatISTDateTime(l.created_at)}</td>
                    <td className="py-3 px-4 font-medium text-[#172033]">{l.actor?.full_name ?? 'System'}</td>
                    <td className="py-3 px-4"><Badge tone="blue">{l.action}</Badge></td>
                    <td className="py-3 px-4 text-[#64748B]">{l.entity_type}</td>
                    <td className="py-3 px-5 font-mono text-[11px] text-[#64748B] max-w-xs truncate">
                      {JSON.stringify(l.metadata)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
