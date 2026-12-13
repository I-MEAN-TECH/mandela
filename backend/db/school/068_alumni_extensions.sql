-- 068_alumni_extensions.sql
-- Extend alumni_profile with contact details, current institution, occupation,
-- mentor topics, soft-delete (reactivate) support, and directory consent.

ALTER TABLE alumni_profile
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS current_institution text,
  ADD COLUMN IF NOT EXISTS occupation text,
  ADD COLUMN IF NOT EXISTS mentor_topics text,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE INDEX IF NOT EXISTS alumni_graduated_idx ON alumni_profile (graduated_on DESC);
CREATE INDEX IF NOT EXISTS alumni_active_idx ON alumni_profile (deleted_at) WHERE deleted_at IS NULL;
