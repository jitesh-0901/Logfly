-- ============================================================================
-- LOGFLY — 007_meeting_priority.sql
-- Add priority level (Low, Medium, High, Urgent) to meetings
-- ============================================================================

ALTER TABLE public.meetings
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'Medium'
  CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent'));
