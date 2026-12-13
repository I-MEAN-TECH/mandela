-- 065 HR extensions: staff attendance, leave cover, leave edit, notifications
-- Staff daily attendance (parallel to learner attendance).
CREATE TABLE IF NOT EXISTS staff_attendance (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id    uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  day         date NOT NULL,
  mark        text NOT NULL CHECK (mark IN ('present','absent','late','on_leave')),
  marked_by   uuid REFERENCES staff(id),
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (staff_id, day)
);
CREATE INDEX IF NOT EXISTS idx_staff_att_staff_day ON staff_attendance(staff_id, day);
CREATE INDEX IF NOT EXISTS idx_staff_att_day ON staff_attendance(day);
ALTER TABLE staff_attendance ENABLE ROW LEVEL SECURITY;
CREATE POLICY staff_att_read ON staff_attendance FOR SELECT USING (
  current_setting('app.role', true) IN ('admin','principal','teacher','bursar','counter'));
CREATE POLICY staff_att_write ON staff_attendance FOR ALL USING (
  current_setting('app.role', true) IN ('admin','principal'))
WITH CHECK (current_setting('app.role', true) IN ('admin','principal'));

-- Leave cover: who covers while on leave.
ALTER TABLE staff_leave ADD COLUMN IF NOT EXISTS cover_staff_id uuid REFERENCES staff(id);
ALTER TABLE staff_leave ADD COLUMN IF NOT EXISTS cover_note text;

-- In-app notifications (SMS is not wired; these surface in the bell).
CREATE TABLE IF NOT EXISTS staff_notification (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id    uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  title       text NOT NULL,
  body        text NOT NULL,
  href        text,
  read_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_staff_notif_staff ON staff_notification(staff_id, created_at DESC);
ALTER TABLE staff_notification ENABLE ROW LEVEL SECURITY;
CREATE POLICY staff_notif_read ON staff_notification FOR SELECT USING (
  current_setting('app.role', true) IN ('admin','principal','teacher','bursar','counter')
  AND (staff_id::text = current_setting('app.user_id', true) OR current_setting('app.role', true) IN ('admin','principal')));
CREATE POLICY staff_notif_write ON staff_notification FOR ALL USING (
  current_setting('app.role', true) IN ('admin','principal'))
WITH CHECK (current_setting('app.role', true) IN ('admin','principal'));
