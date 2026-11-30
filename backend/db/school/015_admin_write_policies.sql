-- ============================================================================
-- MANDELA — 015 ADMIN WRITE POLICIES (Terms & Calendar · Guardians & Parents)
-- The two remaining Admin modules write to tables that existed from 001 but
-- only ever had read policies. Without these, RLS (default deny) blocks every
-- INSERT/UPDATE from the app role. Write rights = admin/principal only.
-- ============================================================================

-- 1) TERM — the school's clock (007 gave everyone SELECT; nobody could write).
CREATE POLICY term_admin_ins ON term FOR INSERT WITH CHECK (
  current_setting('app.role', true) IN ('admin','principal'));
CREATE POLICY term_admin_upd ON term FOR UPDATE USING (
  current_setting('app.role', true) IN ('admin','principal'))
  WITH CHECK (current_setting('app.role', true) IN ('admin','principal'));
CREATE POLICY term_admin_del ON term FOR DELETE USING (
  current_setting('app.role', true) IN ('admin','principal'));

-- 2) GUARDIAN — 002 gave staff SELECT and guardians self-SELECT; the register
--    finally needs its write path.
CREATE POLICY guardian_admin_ins ON guardian FOR INSERT WITH CHECK (
  current_setting('app.role', true) IN ('admin','principal'));
CREATE POLICY guardian_admin_upd ON guardian FOR UPDATE USING (
  current_setting('app.role', true) IN ('admin','principal'))
  WITH CHECK (current_setting('app.role', true) IN ('admin','principal'));

-- 3) LEARNER_GUARDIAN — linking parents to children (and unlinking).
CREATE POLICY lg_admin_ins ON learner_guardian FOR INSERT WITH CHECK (
  current_setting('app.role', true) IN ('admin','principal'));
CREATE POLICY lg_admin_del ON learner_guardian FOR DELETE USING (
  current_setting('app.role', true) IN ('admin','principal'));

-- 4) PAYMENT CONFIRMATION — bursars may confirm a pending payment, but cannot
--    use this path to edit its amount, method, reference, or learner.
CREATE POLICY pay_bursar_confirm ON payments FOR UPDATE
  USING (current_setting('app.role', true) = 'bursar' AND state = 'pending')
  WITH CHECK (current_setting('app.role', true) = 'bursar' AND state = 'confirmed');

-- A receipt confirmation queues one learner-scoped announcement. Bursars may
-- insert only this receipt-shaped announcement for a learner they can see.
CREATE POLICY ann_bursar_receipt ON announcement FOR INSERT
  WITH CHECK (
    current_setting('app.role', true) = 'bursar'
    AND title LIKE 'Receipt %'
    AND audience ? 'learners'
    AND jsonb_typeof(audience->'learners') = 'array'
    AND jsonb_array_length(audience->'learners') = 1
    AND EXISTS (
      SELECT 1 FROM learner l
      WHERE l.id::text = audience->'learners'->>0
    )
  );

CREATE POLICY audit_bursar_payment_confirm ON audit_log FOR INSERT
  WITH CHECK (
    current_setting('app.role', true) = 'bursar'
    AND actor_id = app_staff_id()
    AND actor_kind = 'staff'
    AND action = 'payment.confirm'
    AND entity = 'payments'
  );
