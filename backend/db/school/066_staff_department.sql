-- 066 Staff department for filtering in selects and registers
ALTER TABLE staff ADD COLUMN IF NOT EXISTS department text;
CREATE INDEX IF NOT EXISTS idx_staff_department ON staff(department);
