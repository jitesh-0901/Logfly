import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, ExternalLink, FileText, Mail, RotateCcw, Send, ShieldCheck, XCircle } from 'lucide-react';
import { tasksService } from '@/services/tasks.service';
import { employeesService } from '@/services/employees.service';
import { supabase } from '@/services/supabase';
import type { Profile, ReviewDecision, TaskRecord, TaskSubmission } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { PriorityBadge, TaskStatusBadge } from '@/components/shared/StatusBadge';
import { formatDurationHuman } from '@/utils/formatters';
import { formatISTDateTime } from '@/utils/timezone';

interface QueueItem {
  task: TaskRecord;
  latestSubmission: TaskSubmission | null;
}

export function VerificationCenterPage() {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<QueueItem | null>(null);
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [notifyOpen, setNotifyOpen] = useState(false);
  const [notifyTarget, setNotifyTarget] = useState('ALL');
  const [notifyTitle, setNotifyTitle] = useState('');
  const [notifyMessage, setNotifyMessage] = useState('');
  const [notifyAlsoEmail, setNotifyAlsoEmail] = useState(false);
  const [sendingNotify, setSendingNotify] = useState(false);

  const load = useCallback(async () => {
    try {
      const [all, emps] = await Promise.all([
        tasksService.getTasksForAdmin(),
        employeesService.getAllProfiles(),
      ]);
      setEmployees(emps.filter((e) => e.is_active));
      const pending = all.filter((t) => t.status === 'Submitted' || t.status === 'Under Review');
      const items = await Promise.all(
        pending.map(async (task) => {
          const subs = await tasksService.getSubmissionsForTask(task.id);
          return { task, latestSubmission: subs[0] ?? null };
        })
      );
      setQueue(items);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load verification queue');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDecision = async (decision: ReviewDecision) => {
    if (!selected || !selected.latestSubmission) return;
    if (feedback.trim().length < 2) {
      toast.error('Please enter review feedback before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      await tasksService.reviewTask({
        taskId: selected.task.id,
        submissionId: selected.latestSubmission.id,
        decision,
        feedback: feedback.trim(),
      });
      toast.success(
        decision === 'approved'
          ? 'Task verified and approved!'
          : decision === 'revision_required'
          ? 'Revision requested from employee.'
          : 'Task rejected.'
      );
      setSelected(null);
      setFeedback('');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Review failed');
    } finally {
      setSubmitting(false);
    }
  };

  const openAttachment = async (path: string) => {
    try {
      const url = await tasksService.getSignedProofUrl(path);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      toast.error('Could not generate secure download link');
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyTitle.trim() || !notifyMessage.trim()) {
      toast.error('Title and message are required');
      return;
    }
    setSendingNotify(true);
    try {
      const targets =
        notifyTarget === 'ALL'
          ? employees.filter((emp) => emp.role === 'employee')
          : employees.filter((emp) => emp.id === notifyTarget);

      if (targets.length === 0) {
        toast.error('No matching employees found');
        return;
      }

      for (const emp of targets) {
        const { error } = await supabase.rpc('send_admin_notification', {
          p_user_id: emp.id,
          p_title: notifyTitle.trim(),
          p_message: notifyMessage.trim(),
          p_related_task_id: null,
        });
        if (error) throw error;
      }

      if (notifyAlsoEmail) {
        const emails = targets.map((t) => t.email).join(',');
        const mailto = `mailto:${encodeURIComponent(emails)}?subject=${encodeURIComponent(
          notifyTitle.trim()
        )}&body=${encodeURIComponent(notifyMessage.trim())}`;
        window.open(mailto, '_blank');
      }

      toast.success(`Sent notification to ${targets.length} employee(s)`);
      setNotifyOpen(false);
      setNotifyTitle('');
      setNotifyMessage('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send notification');
    } finally {
      setSendingNotify(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#4D2A00]">Verification Center</h1>
          <p className="text-sm text-[#7A6A58] mt-0.5">
            Verify submitted work and send realtime notifications or raise emails to employees.
          </p>
        </div>
        <Button onClick={() => setNotifyOpen(true)} icon={<Send className="h-4 w-4" />}>
          Notify / Raise Email
        </Button>
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : queue.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5" />}
          title="Verification queue is clear"
          description="Submitted employee work awaiting admin review will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {queue.map((item) => (
            <Card key={item.task.id} className="p-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-[#172033]">{item.task.title}</h3>
                    <PriorityBadge priority={item.task.priority} />
                    <TaskStatusBadge status={item.task.status} />
                    {item.latestSubmission && (
                      <Badge tone="violet">Revision #{item.latestSubmission.revision_number}</Badge>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B]">
                    Submitted by <strong>{item.latestSubmission?.submitter?.full_name ?? item.task.assignment?.employee?.full_name ?? 'Employee'}</strong>{' '}
                    · {item.latestSubmission ? formatISTDateTime(item.latestSubmission.submitted_at) : '—'} · Actual Time:{' '}
                    <strong className="text-[#172033] tabular-nums">{formatDurationHuman(item.task.actual_seconds)}</strong>
                  </p>
                  {item.latestSubmission && (
                    <p className="text-xs text-[#172033] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3 mt-2">
                      {item.latestSubmission.remarks}
                    </p>
                  )}
                </div>

                <Button
                  onClick={() => {
                    setSelected(item);
                    setFeedback('');
                  }}
                  className="shrink-0"
                >
                  Review Submission
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.task.title ?? 'Review Submission'}
        subtitle={
          selected?.latestSubmission
            ? `Revision #${selected.latestSubmission.revision_number} · Tracked ${formatDurationHuman(selected.latestSubmission.actual_seconds_at_submission)}`
            : undefined
        }
        maxWidth="lg"
      >
        {selected && selected.latestSubmission && (
          <div className="space-y-5">
            <Card className="bg-[#F8FAFC]">
              <CardHeader title="Employee Remarks" />
              <div className="p-4 text-sm text-[#172033] whitespace-pre-wrap">
                {selected.latestSubmission.remarks}
              </div>
            </Card>

            {selected.latestSubmission.proof_links.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-[#172033] mb-2">Proof Links</h4>
                <div className="space-y-1.5">
                  {selected.latestSubmission.proof_links.map((url, idx) => (
                    <a
                      key={idx}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-xs text-[#2563EB] hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> {url}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {selected.latestSubmission.attachments.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-[#172033] mb-2">Attachments</h4>
                <div className="flex flex-wrap gap-2">
                  {selected.latestSubmission.attachments.map((att, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => openAttachment(att.path)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#172033] hover:bg-[#EFF6FF] cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#2563EB]" />
                      {att.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Admin Review Feedback *</label>
              <textarea
                rows={3}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Provide verification notes, revision instructions, or rejection reason..."
                className="w-full p-3 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2 border-t border-[#E2E8F0]">
              <Button
                variant="danger"
                loading={submitting}
                onClick={() => handleDecision('rejected')}
                icon={<XCircle className="h-4 w-4" />}
              >
                Reject with Reason
              </Button>
              <Button
                variant="outline"
                loading={submitting}
                onClick={() => handleDecision('revision_required')}
                icon={<RotateCcw className="h-4 w-4 text-[#F59E0B]" />}
              >
                Request Revision
              </Button>
              <Button
                variant="success"
                loading={submitting}
                onClick={() => handleDecision('approved')}
                icon={<CheckCircle2 className="h-4 w-4" />}
              >
                Approve &amp; Verify
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={notifyOpen}
        onClose={() => setNotifyOpen(false)}
        title="Notify & Raise Email to Employee"
        subtitle="Delivers an instant in-app Supabase notification and optionally opens your email composer."
      >
        <form onSubmit={handleSendNotification} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#4D2A00] mb-1">Recipient</label>
            <select
              value={notifyTarget}
              onChange={(e) => setNotifyTarget(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
            >
              <option value="ALL">All Employees</option>
              {employees
                .filter((e) => e.role === 'employee')
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.full_name} ({e.email})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4D2A00] mb-1">Subject / Title *</label>
            <input
              type="text"
              value={notifyTitle}
              onChange={(e) => setNotifyTitle(e.target.value)}
              placeholder="e.g., Please submit today's task update"
              className="w-full h-10 px-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4D2A00] mb-1">Message *</label>
            <textarea
              rows={4}
              value={notifyMessage}
              onChange={(e) => setNotifyMessage(e.target.value)}
              placeholder="Write your message for the employee..."
              className="w-full p-3 text-sm bg-white border border-[#E8DFD3] rounded-lg"
            />
          </div>
          <label className="flex items-center gap-2.5 text-xs text-[#4D2A00] cursor-pointer">
            <input
              type="checkbox"
              checked={notifyAlsoEmail}
              onChange={(e) => setNotifyAlsoEmail(e.target.checked)}
              className="h-4 w-4 rounded border-[#E8DFD3]"
            />
            <Mail className="h-3.5 w-3.5 text-[#7A6A58]" />
            <span>Also raise email in my mail client (mailto)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setNotifyOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={sendingNotify} icon={<Send className="h-4 w-4" />}>
              Send Now
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
