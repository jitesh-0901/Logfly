import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { FileUp, Upload } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { tasksService } from '@/services/tasks.service';
import { submitTaskSchema } from '@/validation/schemas';
import type { AttachmentMeta, TaskRecord } from '@/types/database.types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { formatDurationHuman } from '@/utils/formatters';

type SubmitValues = {
  remarks: string;
  proof_links: string;
};

export function SubmitWorkPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState(searchParams.get('taskId') ?? '');
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);

  const form = useForm<SubmitValues>({
    resolver: zodResolver(submitTaskSchema) as never,
    defaultValues: { remarks: '', proof_links: '' },
  });

  useEffect(() => {
    if (!user) return;
    tasksService.getMyTasks(user.id).then((list) => {
      const eligible = list.filter((t) =>
        ['Accepted', 'In Progress', 'Paused', 'Revision Required'].includes(t.status)
      );
      setTasks(eligible);
      if (!selectedTaskId && eligible[0]) {
        setSelectedTaskId(eligible[0].id);
      }
    });
  }, [user, selectedTaskId]);

  const onSubmit = async (values: SubmitValues) => {
    if (!user || !selectedTaskId) {
      toast.error('Please select a task to submit');
      return;
    }
    setUploading(true);
    try {
      const uploadedAttachments: AttachmentMeta[] = [];
      for (const file of files) {
        const meta = await tasksService.uploadProofFile(user.id, selectedTaskId, file);
        uploadedAttachments.push(meta);
      }

      const proofLinks = values.proof_links
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      await tasksService.submitTask({
        taskId: selectedTaskId,
        remarks: values.remarks,
        proofLinks,
        attachments: uploadedAttachments,
      });

      toast.success('Work submitted for mandatory admin verification!');
      navigate('/employee/submissions');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setUploading(false);
    }
  };

  const selectedTask = tasks.find((t) => t.id === selectedTaskId);

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">Submit Work</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Submit completion remarks and proof for admin verification. Active task timers stop automatically.
        </p>
      </div>

      <Card>
        <CardHeader title="Work Submission Form" />
        <form onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Select Task *</label>
            <select
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
            >
              <option value="">Choose an eligible task...</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.status} · {formatDurationHuman(t.actual_seconds)})
                </option>
              ))}
            </select>
          </div>

          {selectedTask && (
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#64748B]">
              Current tracked time: <strong className="text-[#172033] tabular-nums">{formatDurationHuman(selectedTask.actual_seconds)}</strong>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Completion Remarks *</label>
            <textarea
              rows={4}
              placeholder="Summarize what you completed, key outcomes, and any notes for the reviewer..."
              {...form.register('remarks')}
              className="w-full p-3 text-sm bg-white border border-[#E2E8F0] rounded-lg"
            />
            {form.formState.errors.remarks && (
              <p className="text-xs text-[#EF4444] mt-1">{form.formState.errors.remarks.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Proof / Reference Links (one per line)</label>
            <textarea
              rows={2}
              placeholder="https://github.com/org/repo/pull/42"
              {...form.register('proof_links')}
              className="w-full p-3 text-xs font-mono bg-white border border-[#E2E8F0] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Proof Attachments (stored in private bucket)</label>
            <label className="flex items-center justify-center gap-2 p-4 border border-dashed border-[#CBD5E1] rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF]/40 cursor-pointer text-xs text-[#64748B]">
              <Upload className="h-4 w-4 text-[#2563EB]" />
              <span>{files.length > 0 ? `${files.length} file(s) selected` : 'Click to attach screenshots, PDFs, or reports'}</span>
              <input
                type="file"
                multiple
                className="hidden"
                onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
              />
            </label>
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="submit" loading={uploading} disabled={!selectedTaskId} icon={<FileUp className="h-4 w-4" />}>
              Submit for Verification
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
