export type UserRole = 'admin' | 'employee';

export type AttendanceStatus = 'checked_in' | 'on_break' | 'checked_out';

export type BreakType = 'short' | 'lunch' | 'personal';

export type CorrectionStatus = 'pending' | 'approved' | 'rejected';

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type TaskStatus =
  | 'Assigned'
  | 'Accepted'
  | 'In Progress'
  | 'Paused'
  | 'Submitted'
  | 'Under Review'
  | 'Revision Required'
  | 'Verified'
  | 'Rejected';

export type TimeLogStopReason =
  | 'manual_pause'
  | 'break_auto_pause'
  | 'check_out'
  | 'submitted'
  | 'session_expired';

export type ReviewDecision = 'approved' | 'revision_required' | 'rejected';

export type NotificationType =
  | 'task_assigned'
  | 'task_accepted'
  | 'task_submitted'
  | 'task_approved'
  | 'revision_requested'
  | 'task_rejected'
  | 'deadline_approaching'
  | 'task_overdue'
  | 'attendance_reminder'
  | 'announcement';

export type AnnouncementPriority = 'normal' | 'important' | 'urgent';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  job_title: string;
  department: string;
  phone: string | null;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompanySettings {
  id: string;
  company_name: string;
  work_start_time: string;
  work_end_time: string;
  late_threshold_minutes: number;
  half_day_threshold_minutes: number;
  auto_pause_task_on_break: boolean;
  timezone: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceRecord {
  id: string;
  user_id: string;
  work_date: string;
  check_in_at: string;
  check_out_at: string | null;
  status: AttendanceStatus;
  gross_seconds: number;
  break_seconds: number;
  net_seconds: number;
  is_late: boolean;
  is_half_day: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
  profile?: Profile;
  breaks?: BreakRecord[];
}

export interface BreakRecord {
  id: string;
  attendance_id: string;
  user_id: string;
  break_type: BreakType;
  start_at: string;
  end_at: string | null;
  duration_seconds: number;
  notes: string | null;
  created_at: string;
}

export interface AttendanceCorrectionRequest {
  id: string;
  attendance_id: string;
  user_id: string;
  requested_check_in: string;
  requested_check_out: string | null;
  reason: string;
  status: CorrectionStatus;
  reviewed_by: string | null;
  review_notes: string | null;
  reviewed_at: string | null;
  created_at: string;
  profile?: Profile;
  attendance?: AttendanceRecord;
}

export interface AttachmentMeta {
  name: string;
  path: string;
  size: number;
  type: string;
}

export interface TaskRecord {
  id: string;
  title: string;
  description: string;
  instructions: string;
  priority: TaskPriority;
  status: TaskStatus;
  start_date: string | null;
  deadline: string | null;
  estimated_minutes: number | null;
  actual_seconds: number;
  reference_links: string[];
  attachments: AttachmentMeta[];
  created_by: string;
  created_at: string;
  updated_at: string;
  assignment?: TaskAssignment & { employee?: Profile };
  creator?: Profile;
}

export interface TaskAssignment {
  id: string;
  task_id: string;
  employee_id: string;
  assigned_by: string;
  assigned_at: string;
  accepted_at: string | null;
  is_active: boolean;
  employee?: Profile;
}

export interface TaskTimeLog {
  id: string;
  task_id: string;
  user_id: string;
  attendance_id: string | null;
  start_at: string;
  end_at: string | null;
  duration_seconds: number;
  stop_reason: TimeLogStopReason | null;
  created_at: string;
  task?: Pick<TaskRecord, 'id' | 'title' | 'status' | 'priority'>;
}

export interface TaskSubmission {
  id: string;
  task_id: string;
  submitted_by: string;
  revision_number: number;
  remarks: string;
  proof_links: string[];
  attachments: AttachmentMeta[];
  actual_seconds_at_submission: number;
  submitted_at: string;
  submitter?: Profile;
}

export interface TaskReview {
  id: string;
  submission_id: string;
  task_id: string;
  reviewer_id: string;
  decision: ReviewDecision;
  feedback: string;
  reviewed_at: string;
  reviewer?: Profile;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  related_task_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  priority: AnnouncementPriority;
  created_by: string;
  created_at: string;
  author?: Profile;
}

export interface ActivityLog {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  actor?: Profile;
}

export interface MeetingRecord {
  id: string;
  title: string;
  meet_url: string;
  scheduled_at: string;
  duration_minutes: number;
  priority: TaskPriority;
  agenda: string;
  assigned_to: string | null;
  created_by: string;
  created_at: string;
  assignee?: Profile | null;
  creator?: Profile | null;
}
