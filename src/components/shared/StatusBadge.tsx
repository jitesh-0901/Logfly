import { Badge, type BadgeTone } from '@/components/ui/Badge';
import type { AttendanceStatus, CorrectionStatus, TaskPriority, TaskStatus } from '@/types/database.types';

const taskStatusTones: Record<TaskStatus, BadgeTone> = {
  Assigned: 'neutral',
  Accepted: 'blue',
  'In Progress': 'teal',
  Paused: 'warning',
  Submitted: 'violet',
  'Under Review': 'violet',
  'Revision Required': 'warning',
  Verified: 'success',
  Rejected: 'danger',
};

const priorityTones: Record<TaskPriority, BadgeTone> = {
  Low: 'neutral',
  Medium: 'blue',
  High: 'warning',
  Urgent: 'danger',
};

const attendanceTones: Record<AttendanceStatus, BadgeTone> = {
  checked_in: 'success',
  on_break: 'warning',
  checked_out: 'neutral',
};

const attendanceLabels: Record<AttendanceStatus, string> = {
  checked_in: 'Checked In',
  on_break: 'On Break',
  checked_out: 'Checked Out',
};

const correctionTones: Record<CorrectionStatus, BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return (
    <Badge tone={taskStatusTones[status]}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return <Badge tone={priorityTones[priority]}>{priority}</Badge>;
}

export function AttendanceStatusBadge({ status }: { status: AttendanceStatus }) {
  return (
    <Badge tone={attendanceTones[status]}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {attendanceLabels[status]}
    </Badge>
  );
}

export function CorrectionStatusBadge({ status }: { status: CorrectionStatus }) {
  return <Badge tone={correctionTones[status]}>{status.charAt(0).toUpperCase() + status.slice(1)}</Badge>;
}
