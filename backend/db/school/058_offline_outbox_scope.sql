-- ============================================================================
-- MANDELA — 058 OFFLINE OUTBOX OWNER SCOPE
-- The original policy compared app.user_id (a staff UUID) to client_id (a
-- device UUID), so ordinary staff could not replay offline work. Bind each
-- server-accepted operation to its authenticated staff owner instead.
-- ============================================================================

ALTER TABLE sync_outbox
  ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES staff(id);

-- Preserve attribution for existing server-created rows. Rows with no applied
-- staff owner remain invisible to ordinary staff and are visible to leaders.
UPDATE sync_outbox
SET owner_id = applied_by
WHERE owner_id IS NULL AND applied_by IS NOT NULL;

DROP POLICY IF EXISTS outbox_read ON sync_outbox;
CREATE POLICY outbox_read ON sync_outbox FOR SELECT USING (
  owner_id::text = current_setting('app.user_id', true)
  OR current_setting('app.role', true) IN ('admin','principal')
);

DROP POLICY IF EXISTS outbox_write ON sync_outbox;
CREATE POLICY outbox_insert ON sync_outbox FOR INSERT WITH CHECK (
  owner_id::text = current_setting('app.user_id', true)
  OR current_setting('app.role', true) IN ('admin','principal')
);

-- No UPDATE or DELETE policy: queued outcomes are append-only evidence.
