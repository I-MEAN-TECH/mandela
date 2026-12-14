-- ============================================================================
-- MANDELA — 070 TIMETABLE DAY PATTERNS
-- Schools run one school-wide rhythm: tea break, lunch, games, home time at
-- the same clock time for every stream. A pattern is named, kept as data,
-- and can be applied to every class week in one action. Timetables stay
-- per class; the pattern is what the whole school shares.
-- ============================================================================

CREATE TABLE IF NOT EXISTS timetable_pattern (
  id         serial PRIMARY KEY,
  name       text NOT NULL,
  active     boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES staff(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS timetable_pattern_item (
  id           serial PRIMARY KEY,
  pattern_id   int NOT NULL REFERENCES timetable_pattern(id) ON DELETE CASCADE,
  kind         text NOT NULL CHECK (kind IN ('tea', 'lunch', 'games', 'home', 'other')),
  label        text NOT NULL,
  after_period int NOT NULL CHECK (after_period BETWEEN 1 AND 9),
  starts_at    text,
  ends_at      text,
  seq          int NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_pattern_item ON timetable_pattern_item(pattern_id, seq);

CREATE OR REPLACE TRIGGER trg_pattern_touch BEFORE UPDATE ON timetable_pattern
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

ALTER TABLE timetable_pattern ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable_pattern_item ENABLE ROW LEVEL SECURITY;

CREATE POLICY pattern_read ON timetable_pattern FOR SELECT USING (
  current_setting('app.role', true) IN ('admin','principal','teacher','bursar','counter','hod'));
CREATE POLICY pattern_write ON timetable_pattern FOR ALL USING (
  current_setting('app.role', true) IN ('admin','principal'))
  WITH CHECK (current_setting('app.role', true) IN ('admin','principal'));

CREATE POLICY pattern_item_read ON timetable_pattern_item FOR SELECT USING (
  current_setting('app.role', true) IN ('admin','principal','teacher','bursar','counter','hod'));
CREATE POLICY pattern_item_write ON timetable_pattern_item FOR ALL USING (
  current_setting('app.role', true) IN ('admin','principal'))
  WITH CHECK (current_setting('app.role', true) IN ('admin','principal'));
