-- ============================================================================
-- MANDELA — 069 CURRICULUM WRITE POLICIES
-- Curriculum Setup now creates, edits and deletes packs in the app. Migration
-- 010 gave every session SELECT on the four reference tables and no writes, so
-- the API's INSERT/UPDATE/DELETE failed RLS. Write rights = admin/principal;
-- reads stay open (guardians may see a class's learning areas).
-- Idempotent: safe if an earlier partial run created some policies.
-- ============================================================================

DROP POLICY IF EXISTS curriculum_admin_ins ON curriculum;
DROP POLICY IF EXISTS curriculum_admin_upd ON curriculum;
DROP POLICY IF EXISTS curriculum_admin_del ON curriculum;
CREATE POLICY curriculum_admin_ins ON curriculum FOR INSERT WITH CHECK (
  current_setting('app.role', true) IN ('admin','principal'));
CREATE POLICY curriculum_admin_upd ON curriculum FOR UPDATE USING (
  current_setting('app.role', true) IN ('admin','principal'))
  WITH CHECK (current_setting('app.role', true) IN ('admin','principal'));
CREATE POLICY curriculum_admin_del ON curriculum FOR DELETE USING (
  current_setting('app.role', true) IN ('admin','principal'));

DROP POLICY IF EXISTS level_admin_ins ON curriculum_level;
DROP POLICY IF EXISTS level_admin_upd ON curriculum_level;
DROP POLICY IF EXISTS level_admin_del ON curriculum_level;
CREATE POLICY level_admin_ins ON curriculum_level FOR INSERT WITH CHECK (
  current_setting('app.role', true) IN ('admin','principal'));
CREATE POLICY level_admin_upd ON curriculum_level FOR UPDATE USING (
  current_setting('app.role', true) IN ('admin','principal'))
  WITH CHECK (current_setting('app.role', true) IN ('admin','principal'));
CREATE POLICY level_admin_del ON curriculum_level FOR DELETE USING (
  current_setting('app.role', true) IN ('admin','principal'));

DROP POLICY IF EXISTS area_admin_ins ON learning_area;
DROP POLICY IF EXISTS area_admin_upd ON learning_area;
DROP POLICY IF EXISTS area_admin_del ON learning_area;
CREATE POLICY area_admin_ins ON learning_area FOR INSERT WITH CHECK (
  current_setting('app.role', true) IN ('admin','principal'));
CREATE POLICY area_admin_upd ON learning_area FOR UPDATE USING (
  current_setting('app.role', true) IN ('admin','principal'))
  WITH CHECK (current_setting('app.role', true) IN ('admin','principal'));
CREATE POLICY area_admin_del ON learning_area FOR DELETE USING (
  current_setting('app.role', true) IN ('admin','principal'));

DROP POLICY IF EXISTS scheme_admin_ins ON assessment_scheme;
DROP POLICY IF EXISTS scheme_admin_upd ON assessment_scheme;
DROP POLICY IF EXISTS scheme_admin_del ON assessment_scheme;
CREATE POLICY scheme_admin_ins ON assessment_scheme FOR INSERT WITH CHECK (
  current_setting('app.role', true) IN ('admin','principal'));
CREATE POLICY scheme_admin_upd ON assessment_scheme FOR UPDATE USING (
  current_setting('app.role', true) IN ('admin','principal'))
  WITH CHECK (current_setting('app.role', true) IN ('admin','principal'));
CREATE POLICY scheme_admin_del ON assessment_scheme FOR DELETE USING (
  current_setting('app.role', true) IN ('admin','principal'));
