-- ============================================================================
-- WORKFLOW OS — 004_storage_and_realtime.sql
-- Private storage buckets, storage RLS policies, and Supabase Realtime setup
-- ============================================================================

-- Create private bucket for task proof & reference attachments
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'task-proofs',
  'task-proofs',
  false,
  10485760, -- 10 MB
  ARRAY[
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/pdf',
    'text/plain',
    'text/csv',
    'application/zip',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: Users can upload to their own folder (<user_id>/<filename>)
CREATE POLICY storage_task_proofs_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'task-proofs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Storage RLS: Users can read their own uploads; admins can read all
CREATE POLICY storage_task_proofs_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'task-proofs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

-- Storage RLS: Only admins can delete files
CREATE POLICY storage_task_proofs_delete_admin ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'task-proofs'
    AND public.is_admin()
  );

-- Enable Realtime publications
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tasks;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.breaks;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.task_time_logs;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.announcements;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
