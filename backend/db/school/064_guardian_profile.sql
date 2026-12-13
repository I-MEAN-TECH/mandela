-- 064 — Guardian profile fields.
-- The family contact book grows the same identity fields the learner and
-- staff profiles already keep: national ID, occupation, town, postal address
-- and a free note. All nullable; existing rows are unchanged.

ALTER TABLE guardian ADD COLUMN IF NOT EXISTS national_id    text;
ALTER TABLE guardian ADD COLUMN IF NOT EXISTS occupation     text;
ALTER TABLE guardian ADD COLUMN IF NOT EXISTS town           text;
ALTER TABLE guardian ADD COLUMN IF NOT EXISTS postal_address text;
ALTER TABLE guardian ADD COLUMN IF NOT EXISTS notes          text NOT NULL DEFAULT '';
