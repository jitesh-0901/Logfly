import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid work email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = z.object({
  full_name: z.string().min(2, 'Full name must be at least 2 characters').max(80),
  email: z.string().email('Enter a valid work email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const createEmployeeSchema = z.object({
  full_name: z.string().min(2, 'Full name must be at least 2 characters').max(80),
  email: z.string().email('Enter a valid work email address'),
  password: z.string().min(8, 'Temporary password must be at least 8 characters'),
  job_title: z.string().min(2, 'Job title is required').max(60),
  department: z.string().min(2, 'Department is required').max(60),
  phone: z.string().max(24).optional().or(z.literal('')),
});

export const profileUpdateSchema = z.object({
  full_name: z.string().min(2, 'Full name is required').max(80),
  phone: z.string().max(24).optional().or(z.literal('')),
  job_title: z.string().min(2, 'Job title is required').max(60),
  department: z.string().min(2, 'Department is required').max(60),
});

export const companySettingsSchema = z.object({
  company_name: z.string().min(2, 'Company name is required').max(100),
  work_start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Use HH:MM format'),
  work_end_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Use HH:MM format'),
  late_threshold_minutes: z.coerce.number().int().min(0).max(240),
  half_day_threshold_minutes: z.coerce.number().int().min(60).max(600),
  auto_pause_task_on_break: z.boolean(),
});

export const createTaskSchema = z.object({
  title: z.string().min(2, 'Task title is required').max(150),
  description: z.string().max(2000).optional().default(''),
  instructions: z.string().max(4000).optional().default(''),
  priority: z.enum(['Low', 'Medium', 'High', 'Urgent']),
  employee_id: z.string().uuid('Select an employee to assign'),
  start_date: z.string().optional().or(z.literal('')),
  deadline: z.string().optional().or(z.literal('')),
  estimated_minutes: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
    z.number().int().positive('Estimated minutes must be positive').nullable()
  ),
  reference_links: z.string().optional().default(''),
});

export const submitTaskSchema = z.object({
  remarks: z.string().min(3, 'Please describe the completed work (min 3 characters)').max(3000),
  proof_links: z.string().optional().default(''),
});

export const reviewTaskSchema = z.object({
  decision: z.enum(['approved', 'revision_required', 'rejected']),
  feedback: z.string().min(2, 'Review feedback is required').max(2000),
});

export const correctionRequestSchema = z.object({
  attendance_id: z.string().uuid('Select an attendance record'),
  requested_check_in: z.string().min(1, 'Check-in time is required'),
  requested_check_out: z.string().optional().or(z.literal('')),
  reason: z.string().min(5, 'Provide a clear reason (min 5 characters)').max(500),
});

export const announcementSchema = z.object({
  title: z.string().min(2, 'Title is required').max(140),
  content: z.string().min(4, 'Content is required').max(2000),
  priority: z.enum(['normal', 'important', 'urgent']),
});
