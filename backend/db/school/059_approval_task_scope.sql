-- Scope approval and task writes to the authenticated staff member and
-- designated school leader. API filters remain defense in depth.

DROP POLICY IF EXISTS approval_staff_read ON approval_request;
CREATE POLICY approval_staff_read ON approval_request FOR SELECT USING (
  requester_id::text = current_setting('app.user_id', true)
  OR decided_by::text = current_setting('app.user_id', true)
  OR (
    current_setting('app.role', true) IN ('admin', 'principal')
    AND state = 'pending'
    AND approver_role = current_setting('app.role', true)
  )
);

DROP POLICY IF EXISTS approval_staff_ins ON approval_request;
CREATE POLICY approval_staff_ins ON approval_request FOR INSERT WITH CHECK (
  requester_id::text = current_setting('app.user_id', true)
  AND (
    (
      state = 'pending'
      AND decided_by IS NULL
      AND decided_at IS NULL
      AND decision_reason = ''
      AND approver_role = CASE
        WHEN current_setting('app.role', true) = 'admin' THEN 'principal'
        ELSE 'admin'
      END
      AND current_setting('app.role', true) IN ('admin', 'principal', 'teacher', 'bursar', 'counter')
    )
    OR (
      -- payroll approval is recorded as a completed sign-off by the payroll
      -- route after it has independently checked the computed run.
      current_setting('app.role', true) = 'admin'
      AND request_type = 'other'
      AND approver_role = 'admin'
      AND state = 'approved'
      AND decided_by::text = current_setting('app.user_id', true)
      AND length(btrim(decision_reason)) >= 4
      AND decided_at IS NOT NULL
      AND payload->>'about' LIKE 'Payroll %'
    )
  )
);

DROP POLICY IF EXISTS approval_leader_upd ON approval_request;
CREATE POLICY approval_leader_upd ON approval_request FOR UPDATE
  USING (
    current_setting('app.role', true) IN ('admin', 'principal')
    AND approver_role = current_setting('app.role', true)
    AND state = 'pending'
    AND requester_id::text <> current_setting('app.user_id', true)
  )
  WITH CHECK (
    current_setting('app.role', true) IN ('admin', 'principal')
    AND approver_role = current_setting('app.role', true)
    AND state IN ('approved', 'rejected')
    AND decided_by::text = current_setting('app.user_id', true)
    AND decided_at IS NOT NULL
    AND length(btrim(decision_reason)) >= 4
  );

-- The provisioner reapplies broad table grants after migrations. Enforce
-- decision-only updates in a trigger so those grants cannot reopen content.
CREATE OR REPLACE FUNCTION protect_approval_request_update() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF current_user = 'mandela_app'
     AND ROW(NEW.request_type, NEW.requester_id, NEW.approver_role, NEW.payload, NEW.created_at)
         IS DISTINCT FROM
         ROW(OLD.request_type, OLD.requester_id, OLD.approver_role, OLD.payload, OLD.created_at) THEN
    RAISE EXCEPTION 'approval request content is immutable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_approval_request_content_guard ON approval_request;
CREATE TRIGGER trg_approval_request_content_guard
  BEFORE UPDATE ON approval_request
  FOR EACH ROW EXECUTE FUNCTION protect_approval_request_update();

DROP POLICY IF EXISTS task_staff_ins ON admin_task;
CREATE POLICY task_staff_ins ON admin_task FOR INSERT WITH CHECK (
  (
    current_setting('app.role', true) IN ('admin', 'principal')
    AND created_by::text = current_setting('app.user_id', true)
  )
  OR (
    current_setting('app.role', true) = 'bursar'
    AND source = 'payroll'
    AND created_by IS NULL
  )
);

DROP POLICY IF EXISTS task_leader_upd ON admin_task;
CREATE POLICY task_leader_upd ON admin_task FOR UPDATE
  USING (
    current_setting('app.role', true) IN ('admin', 'principal')
    AND state = 'open'
  )
  WITH CHECK (
    current_setting('app.role', true) IN ('admin', 'principal')
    AND state IN ('done', 'cancelled')
    AND done_by::text = current_setting('app.user_id', true)
    AND done_at IS NOT NULL
  );

CREATE OR REPLACE FUNCTION protect_admin_task_update() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF current_user = 'mandela_app'
     AND ROW(NEW.title, NEW.detail, NEW.source, NEW.source_link, NEW.assignee_id, NEW.due_on, NEW.created_by, NEW.created_at)
         IS DISTINCT FROM
         ROW(OLD.title, OLD.detail, OLD.source, OLD.source_link, OLD.assignee_id, OLD.due_on, OLD.created_by, OLD.created_at) THEN
    RAISE EXCEPTION 'admin task content is immutable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_admin_task_content_guard ON admin_task;
CREATE TRIGGER trg_admin_task_content_guard
  BEFORE UPDATE ON admin_task
  FOR EACH ROW EXECUTE FUNCTION protect_admin_task_update();
