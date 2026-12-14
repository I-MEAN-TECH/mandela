-- ============================================================================
-- MANDELA — 072 LIBRARY DESK (shelves, holds, librarian counter)
-- The library is no longer a flat list of titles: every title lives on a
-- shelf (A Mathematics, B Sciences, C Languages, D Humanities, E Fiction,
-- F Reference). Copies stay per barcode. Learners can reserve a title that
-- is fully out; the counter issues the next free copy to the waiting reader.
-- Idempotent: existing titles are placed on a shelf from their category.
-- ============================================================================

-- Accession details: the school needs to know how each title arrived, what it
-- cost, where it sits and in what state. One row per title; copies inherit
-- the condition at accession and can be re-marked later.
ALTER TABLE library_item ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'bought';
ALTER TABLE library_item ADD COLUMN IF NOT EXISTS source_ref text;
ALTER TABLE library_item ADD COLUMN IF NOT EXISTS price_cents bigint NOT NULL DEFAULT 0;
ALTER TABLE library_item ADD COLUMN IF NOT EXISTS received_on date NOT NULL DEFAULT CURRENT_DATE;
ALTER TABLE library_item ADD COLUMN IF NOT EXISTS location text;
ALTER TABLE library_item ADD COLUMN IF NOT EXISTS condition text NOT NULL DEFAULT 'good';

-- Shelf code on the title. Nullable first so existing rows can be placed by
-- category, then made required with a default.
ALTER TABLE library_item ADD COLUMN IF NOT EXISTS shelf text;

UPDATE library_item SET shelf = CASE
  WHEN category ILIKE '%math%' THEN 'A'
  WHEN category ILIKE '%scien%' OR category ILIKE '%bio%' OR category ILIKE '%chem%'
    OR category ILIKE '%phys%' OR category ILIKE '%agric%' THEN 'B'
  WHEN category ILIKE '%kiswahili%' OR category ILIKE '%english%' OR category ILIKE '%language%'
    OR category ILIKE '%fasihi%' OR category ILIKE '%insha%' THEN 'C'
  WHEN category ILIKE '%history%' OR category ILIKE '%geograph%' OR category ILIKE '%social%'
    OR category ILIKE '%cre%' OR category ILIKE '%islam%' OR category ILIKE '%civic%' THEN 'D'
  WHEN category ILIKE '%fiction%' OR category ILIKE '%novel%' OR category ILIKE '%story%'
    OR category ILIKE '%set book%' OR category ILIKE '%play%' OR category ILIKE '%poem%' THEN 'E'
  ELSE 'F'
END
WHERE shelf IS NULL;

ALTER TABLE library_item ALTER COLUMN shelf SET DEFAULT 'A';
ALTER TABLE library_item ALTER COLUMN shelf SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_library_item_shelf ON library_item(shelf, title);
CREATE INDEX IF NOT EXISTS idx_library_copy_item ON library_copy(item_id);

-- Reservations: one waiting row per learner and title.
CREATE TABLE IF NOT EXISTS library_hold (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id    uuid NOT NULL REFERENCES library_item(id) ON DELETE CASCADE,
  learner_id uuid NOT NULL REFERENCES learner(id) ON DELETE CASCADE,
  created_by uuid REFERENCES staff(id) ON DELETE SET NULL,
  note       text,
  state      text NOT NULL DEFAULT 'waiting'
             CHECK (state IN ('waiting', 'ready', 'fulfilled', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at  timestamptz
);

CREATE INDEX IF NOT EXISTS idx_library_hold_waiting
  ON library_hold(item_id, created_at) WHERE state = 'waiting';

ALTER TABLE library_hold ENABLE ROW LEVEL SECURITY;

CREATE POLICY hold_read ON library_hold FOR SELECT USING (
  current_setting('app.role', true) IN ('admin','principal','librarian','teacher','counter','hod'));
CREATE POLICY hold_write ON library_hold FOR ALL USING (
  current_setting('app.role', true) IN ('admin','principal','librarian','teacher','counter'))
  WITH CHECK (current_setting('app.role', true) IN ('admin','principal','librarian','teacher','counter'));
CREATE POLICY hold_guardian ON library_hold FOR SELECT USING (
  learner_id IN (SELECT app_guardian_learner_ids()));

-- The existing loan policy was written before the librarian role existed, so
-- a librarian could not issue a book. Recreate it with the desk roles.
DROP POLICY IF EXISTS loan_counter ON library_loan;
CREATE POLICY loan_counter ON library_loan FOR ALL USING (
  current_setting('app.role', true) IN ('admin','principal','librarian','counter','teacher'))
  WITH CHECK (current_setting('app.role', true) IN ('admin','principal','librarian','counter','teacher'));
