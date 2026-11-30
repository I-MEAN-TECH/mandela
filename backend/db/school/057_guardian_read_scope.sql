-- ============================================================================
-- MANDELA — 057 GUARDIAN READ SCOPE
-- Previous ALL-command guardian policies let a guardian modify rows the UI
-- only intended them to read (including learner links, fee and payment rows).
-- Keep guardian self-service limited to email and channel preference changes.
-- All other guardian access below is SELECT-only; school staff write policies
-- and API role checks remain responsible for school-managed changes.
-- ============================================================================

DROP POLICY IF EXISTS learner_guardian ON learner;
CREATE POLICY learner_guardian ON learner FOR SELECT
  USING (id IN (SELECT app_guardian_learner_ids()));

-- Staff roster access is read-only by default. Admissions has explicit
-- INSERT/UPDATE policies for admin/principal/counter; ordinary teacher and
-- bursar sessions must not inherit those writes from the roster read policy.
DROP POLICY IF EXISTS learner_staff ON learner;
CREATE POLICY learner_staff ON learner FOR SELECT USING (
  current_setting('app.role', true) IN
    ('admin','principal','bursar','counter','dorm_parent','janitor','librarian','patron','hod')
  OR (current_setting('app.role', true) = 'teacher'
      AND class_id IN (SELECT app_teacher_class_ids())));
-- 051 added a second permissive roster policy, so replacing learner_staff
-- alone would not scope teacher rows. Recreate that grant with the same class
-- boundary rather than leaving the older all-school read in force.
DROP POLICY IF EXISTS learner_staff_read ON learner;
CREATE POLICY learner_staff_read ON learner FOR SELECT USING (
  current_setting('app.role', true) IN
    ('admin','principal','bursar','counter','driver','dorm_parent','janitor','librarian','patron','hod')
  OR (current_setting('app.role', true) = 'teacher'
      AND class_id IN (SELECT app_teacher_class_ids())));

DROP POLICY IF EXISTS guardian_staff ON guardian;
CREATE POLICY guardian_staff ON guardian FOR SELECT USING (
  current_setting('app.role', true) IN ('admin','principal','bursar')
  OR (current_setting('app.role', true) = 'teacher'
      AND id IN (
        SELECT guardian_id FROM learner_guardian
        WHERE learner_id IN (
          SELECT id FROM learner
          WHERE class_id IN (SELECT app_teacher_class_ids())
        )
      )));

DROP POLICY IF EXISTS guardian_self ON guardian;
CREATE POLICY guardian_self ON guardian FOR SELECT
  USING (id = app_guardian_id());

-- The guardian profile's self-service UPDATE policy is retained for email and
-- pref_channel. This trigger protects every other current and future column.
CREATE OR REPLACE FUNCTION protect_guardian_self_update() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF current_setting('app.role', true) = 'guardian'
     AND (to_jsonb(NEW) - ARRAY['email', 'pref_channel', 'updated_at'])
         IS DISTINCT FROM
         (to_jsonb(OLD) - ARRAY['email', 'pref_channel', 'updated_at']) THEN
    RAISE EXCEPTION 'guardians may only update their email and channel preference'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_guardian_self_update ON guardian;
CREATE TRIGGER protect_guardian_self_update
  BEFORE UPDATE ON guardian
  FOR EACH ROW EXECUTE FUNCTION protect_guardian_self_update();

DROP POLICY IF EXISTS lg_guardian ON learner_guardian;
CREATE POLICY lg_guardian ON learner_guardian FOR SELECT
  USING (guardian_id = app_guardian_id());

DROP POLICY IF EXISTS lg_staff ON learner_guardian;
CREATE POLICY lg_staff ON learner_guardian FOR SELECT USING (
  current_setting('app.role', true) IN ('admin','principal','bursar','dorm_parent','hod')
  OR (current_setting('app.role', true) = 'teacher'
      AND learner_id IN (
        SELECT id FROM learner
        WHERE class_id IN (SELECT app_teacher_class_ids())
      )));

DROP POLICY IF EXISTS fee_guardian ON fee_item;
CREATE POLICY fee_guardian ON fee_item FOR SELECT
  USING (learner_id IN (SELECT app_guardian_learner_ids()));

DROP POLICY IF EXISTS pay_guardian ON payments;
CREATE POLICY pay_guardian ON payments FOR SELECT
  USING (learner_id IN (SELECT app_guardian_learner_ids()));

DROP POLICY IF EXISTS mpesa_guardian ON mpesa_txn;
CREATE POLICY mpesa_guardian ON mpesa_txn FOR SELECT
  USING (learner_id IN (SELECT app_guardian_learner_ids()));

DROP POLICY IF EXISTS asmt_guardian ON assessment;
CREATE POLICY asmt_guardian ON assessment FOR SELECT
  USING (published = true AND learner_id IN (SELECT app_guardian_learner_ids()));

DROP POLICY IF EXISTS msg_guardian ON message;
CREATE POLICY msg_guardian ON message FOR SELECT
  USING (guardian_id = app_guardian_id());

DROP POLICY IF EXISTS loan_guardian ON library_loan;
CREATE POLICY loan_guardian ON library_loan FOR SELECT
  USING (learner_id IN (SELECT app_guardian_learner_ids()));

DROP POLICY IF EXISTS consent_guardian ON consent;
CREATE POLICY consent_guardian ON consent FOR SELECT
  USING (learner_id IN (SELECT app_guardian_learner_ids()));

-- Only school leaders or the learner's assigned teacher may write attendance.
-- Bursars, counters, and care roles retain the reads granted by 044 but cannot
-- modify or delete the school roll through a broad ALL-command policy.
DROP POLICY IF EXISTS att_staff ON attendance;
CREATE POLICY att_staff_read ON attendance FOR SELECT USING (
  current_setting('app.role', true) IN
    ('admin','principal','bursar','counter','dorm_parent','hod')
  OR (current_setting('app.role', true) IN ('teacher','hod')
      AND learner_id IN (
        SELECT id FROM learner
        WHERE class_id IN (SELECT app_teacher_class_ids())
      )));

CREATE POLICY att_mark_insert ON attendance FOR INSERT WITH CHECK (
  current_setting('app.role', true) IN ('admin','principal')
  OR (current_setting('app.role', true) = 'teacher'
      AND learner_id IN (
        SELECT id FROM learner
        WHERE class_id IN (SELECT app_teacher_class_ids())
      )));

CREATE POLICY att_mark_update ON attendance FOR UPDATE
  USING (
    current_setting('app.role', true) IN ('admin','principal')
    OR (current_setting('app.role', true) = 'teacher'
        AND learner_id IN (
          SELECT id FROM learner
          WHERE class_id IN (SELECT app_teacher_class_ids())
        )))
  WITH CHECK (
    current_setting('app.role', true) IN ('admin','principal')
    OR (current_setting('app.role', true) = 'teacher'
        AND learner_id IN (
          SELECT id FROM learner
          WHERE class_id IN (SELECT app_teacher_class_ids())
        )));
