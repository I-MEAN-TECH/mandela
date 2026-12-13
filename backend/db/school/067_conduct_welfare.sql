-- 067 Conduct & Welfare enhancements
ALTER TABLE counselling_case ADD COLUMN IF NOT EXISTS severity text NOT NULL DEFAULT 'low' CHECK (severity IN ('low','medium','high','critical'));
ALTER TABLE counselling_case ADD COLUMN IF NOT EXISTS follow_up_on date;
ALTER TABLE counselling_case ADD COLUMN IF NOT EXISTS assigned_to uuid REFERENCES staff(id);
ALTER TABLE counselling_case ADD COLUMN IF NOT EXISTS closed_on date;
CREATE INDEX IF NOT EXISTS idx_counselling_followup ON counselling_case(follow_up_on) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_counselling_severity ON counselling_case(severity);

-- discipline: allow soft-delete via deleted_at for audit retention
ALTER TABLE discipline_incident ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_discipline_deleted ON discipline_incident(deleted_at);
