-- Allow authenticated administrators to create MAVF objectives on behalf of
-- another user. The API already validates the target user and
-- records impersonated actions in admin_action_logs.

BEGIN;

DROP POLICY IF EXISTS "mavf_objectives_admin_insert_all" ON public.mavf_objectives;
CREATE POLICY "mavf_objectives_admin_insert_all"
  ON public.mavf_objectives
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND (profiles.role = 'admin' OR COALESCE(profiles.is_admin, false) = true)
    )
  );

COMMIT;
