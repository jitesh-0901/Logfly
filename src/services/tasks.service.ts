import { supabase } from '@/services/supabase';
import { notificationsService } from '@/services/notifications.service';
import type {
  AttachmentMeta,
  ReviewDecision,
  TaskPriority,
  TaskRecord,
  TaskReview,
  TaskStatus,
  TaskSubmission,
  TaskTimeLog,
} from '@/types/database.types';

export const tasksService = {
  async getAllTasks(): Promise<TaskRecord[]> {
    const { data, error } = await supabase
      .from('tasks')
      .select(`
        *,
        creator:profiles!tasks_created_by_fkey(*),
        task_assignments!inner(
          *,
          employee:profiles!task_assignments_employee_id_fkey(*)
        )
      `)
      .eq('task_assignments.is_active', true)
      .order('created_at', { ascending: false });

    if (error) {
      // Fallback if tasks have no active assignment yet
      const { data: fallback, error: fbErr } = await supabase
        .from('tasks')
        .select('*, creator:profiles!tasks_created_by_fkey(*)')
        .order('created_at', { ascending: false });
      if (fbErr) throw fbErr;
      return (fallback ?? []) as TaskRecord[];
    }

    return (data ?? []).map((row: Record<string, unknown>) => {
      const assignments = (row.task_assignments as Array<Record<string, unknown>>) ?? [];
      return {
        ...row,
        assignment: assignments[0] ?? undefined,
      } as unknown as TaskRecord;
    });
  },

  async getTasksForAdmin(): Promise<TaskRecord[]> {
    const { data, error } = await supabase
      .from('tasks')
      .select(`
        *,
        creator:profiles!tasks_created_by_fkey(*),
        task_assignments(
          *,
          employee:profiles!task_assignments_employee_id_fkey(*)
        )
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return (data ?? []).map((row: Record<string, unknown>) => {
      const assignments = ((row.task_assignments as Array<Record<string, unknown>>) ?? []).filter(
        (a) => a.is_active === true
      );
      return {
        ...row,
        assignment: assignments[0] ?? undefined,
      } as unknown as TaskRecord;
    });
  },

  async getMyTasks(userId: string): Promise<TaskRecord[]> {
    const { data, error } = await supabase
      .from('tasks')
      .select(`
        *,
        creator:profiles!tasks_created_by_fkey(*),
        task_assignments!inner(
          *,
          employee:profiles!task_assignments_employee_id_fkey(*)
        )
      `)
      .eq('task_assignments.employee_id', userId)
      .eq('task_assignments.is_active', true)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return (data ?? []).map((row: Record<string, unknown>) => {
      const assignments = (row.task_assignments as Array<Record<string, unknown>>) ?? [];
      return {
        ...row,
        assignment: assignments[0] ?? undefined,
      } as unknown as TaskRecord;
    });
  },

  async getTaskById(taskId: string): Promise<TaskRecord | null> {
    const { data, error } = await supabase
      .from('tasks')
      .select(`
        *,
        creator:profiles!tasks_created_by_fkey(*),
        task_assignments(
          *,
          employee:profiles!task_assignments_employee_id_fkey(*)
        )
      `)
      .eq('id', taskId)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    const row = data as Record<string, unknown>;
    const assignments = ((row.task_assignments as Array<Record<string, unknown>>) ?? []).filter(
      (a) => a.is_active === true
    );
    return {
      ...row,
      assignment: assignments[0] ?? undefined,
    } as unknown as TaskRecord;
  },

  async createAndAssignTask(payload: {
    title: string;
    description: string;
    instructions: string;
    priority: TaskPriority;
    start_date: string | null;
    deadline: string | null;
    estimated_minutes: number | null;
    reference_links: string[];
    created_by: string;
    employee_id: string;
  }): Promise<TaskRecord> {
    const { data: task, error: taskErr } = await supabase
      .from('tasks')
      .insert({
        title: payload.title,
        description: payload.description,
        instructions: payload.instructions,
        priority: payload.priority,
        status: 'Assigned' as TaskStatus,
        start_date: payload.start_date,
        deadline: payload.deadline,
        estimated_minutes: payload.estimated_minutes,
        reference_links: payload.reference_links,
        created_by: payload.created_by,
      })
      .select('*')
      .single();

    if (taskErr) throw taskErr;

    const { error: assignErr } = await supabase.rpc('assign_task', {
      p_task_id: task.id,
      p_employee_id: payload.employee_id,
    });

    if (assignErr) throw assignErr;

    return task as TaskRecord;
  },

  async updateTask(
    taskId: string,
    payload: Partial<
      Pick<
        TaskRecord,
        'title' | 'description' | 'instructions' | 'priority' | 'start_date' | 'deadline' | 'estimated_minutes' | 'reference_links'
      >
    >
  ): Promise<TaskRecord> {
    const { data, error } = await supabase.from('tasks').update(payload).eq('id', taskId).select('*').single();
    if (error) throw error;

    const { data: assignment } = await supabase
      .from('task_assignments')
      .select('employee_id')
      .eq('task_id', taskId)
      .eq('is_active', true)
      .maybeSingle();

    if (assignment?.employee_id) {
      await notificationsService.notifyUserSafe(
        assignment.employee_id,
        'Task Details Updated',
        `Admin updated "${(data as TaskRecord).title}" (Priority: ${(data as TaskRecord).priority}).`,
        taskId
      );
    }

    return data as TaskRecord;
  },

  async reassignTask(taskId: string, employeeId: string): Promise<void> {
    const { error } = await supabase.rpc('assign_task', {
      p_task_id: taskId,
      p_employee_id: employeeId,
    });
    if (error) throw error;
  },

  async deleteTask(taskId: string): Promise<void> {
    const { data: task } = await supabase
      .from('tasks')
      .select('title')
      .eq('id', taskId)
      .maybeSingle();

    const { data: assignment } = await supabase
      .from('task_assignments')
      .select('employee_id')
      .eq('task_id', taskId)
      .eq('is_active', true)
      .maybeSingle();

    const { error } = await supabase.from('tasks').delete().eq('id', taskId);
    if (error) throw error;

    if (assignment?.employee_id && task?.title) {
      await notificationsService.notifyUserSafe(
        assignment.employee_id,
        'Task Removed',
        `Admin removed the task "${task.title}".`
      );
    }
  },

  async acceptTask(taskId: string): Promise<TaskRecord> {
    const { data, error } = await supabase.rpc('accept_task', { p_task_id: taskId });
    if (error) throw error;
    return data as TaskRecord;
  },

  async startTimer(taskId: string): Promise<TaskTimeLog> {
    const { data, error } = await supabase.rpc('start_task_timer', { p_task_id: taskId });
    if (error) throw error;
    return data as TaskTimeLog;
  },

  async pauseTimer(taskId: string): Promise<TaskTimeLog> {
    const { data, error } = await supabase.rpc('pause_task_timer', {
      p_task_id: taskId,
      p_reason: 'manual_pause',
    });
    if (error) throw error;
    return data as TaskTimeLog;
  },

  async resumeTimer(taskId: string): Promise<TaskTimeLog> {
    const { data, error } = await supabase.rpc('resume_task_timer', { p_task_id: taskId });
    if (error) throw error;
    return data as TaskTimeLog;
  },

  async getActiveTimer(userId: string): Promise<TaskTimeLog | null> {
    const { data, error } = await supabase
      .from('task_time_logs')
      .select('*, task:tasks(id, title, status, priority)')
      .eq('user_id', userId)
      .is('end_at', null)
      .maybeSingle();
    if (error) throw error;
    return data as TaskTimeLog | null;
  },

  async getTimeLogsForTask(taskId: string): Promise<TaskTimeLog[]> {
    const { data, error } = await supabase
      .from('task_time_logs')
      .select('*')
      .eq('task_id', taskId)
      .order('start_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as TaskTimeLog[];
  },

  async getMyTimeLogs(userId: string, limit = 50): Promise<TaskTimeLog[]> {
    const { data, error } = await supabase
      .from('task_time_logs')
      .select('*, task:tasks(id, title, status, priority)')
      .eq('user_id', userId)
      .order('start_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as TaskTimeLog[];
  },

  async uploadProofFile(userId: string, taskId: string, file: File): Promise<AttachmentMeta> {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${userId}/${taskId}/${Date.now()}_${safeName}`;
    const { error } = await supabase.storage.from('task-proofs').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });
    if (error) throw error;
    return {
      name: file.name,
      path,
      size: file.size,
      type: file.type,
    };
  },

  async getSignedProofUrl(path: string): Promise<string> {
    const { data, error } = await supabase.storage.from('task-proofs').createSignedUrl(path, 300);
    if (error) throw error;
    return data.signedUrl;
  },

  async submitTask(payload: {
    taskId: string;
    remarks: string;
    proofLinks: string[];
    attachments: AttachmentMeta[];
  }): Promise<TaskSubmission> {
    const { data, error } = await supabase.rpc('submit_task', {
      p_task_id: payload.taskId,
      p_remarks: payload.remarks,
      p_proof_links: payload.proofLinks,
      p_attachments: payload.attachments,
    });
    if (error) throw error;
    return data as TaskSubmission;
  },

  async getSubmissionsForTask(taskId: string): Promise<TaskSubmission[]> {
    const { data, error } = await supabase
      .from('task_submissions')
      .select('*, submitter:profiles!task_submissions_submitted_by_fkey(*)')
      .eq('task_id', taskId)
      .order('revision_number', { ascending: false });
    if (error) throw error;
    return (data ?? []) as TaskSubmission[];
  },

  async getMySubmissions(userId: string): Promise<Array<TaskSubmission & { task?: TaskRecord }>> {
    const { data, error } = await supabase
      .from('task_submissions')
      .select('*, task:tasks(*)')
      .eq('submitted_by', userId)
      .order('submitted_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as Array<TaskSubmission & { task?: TaskRecord }>;
  },

  async getReviewsForTask(taskId: string): Promise<TaskReview[]> {
    const { data, error } = await supabase
      .from('task_reviews')
      .select('*, reviewer:profiles!task_reviews_reviewer_id_fkey(*)')
      .eq('task_id', taskId)
      .order('reviewed_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as TaskReview[];
  },

  async reviewTask(payload: {
    taskId: string;
    submissionId: string;
    decision: ReviewDecision;
    feedback: string;
  }): Promise<TaskReview> {
    const { data, error } = await supabase.rpc('review_task', {
      p_task_id: payload.taskId,
      p_submission_id: payload.submissionId,
      p_decision: payload.decision,
      p_feedback: payload.feedback,
    });
    if (error) throw error;
    return data as TaskReview;
  },
};
