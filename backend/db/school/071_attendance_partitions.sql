-- ============================================================================
-- MANDELA — SCHOOL DB MIGRATION 071: ATTENDANCE PARTITIONS THAT FOLLOW THE DAY
--
-- attendance is PARTITION BY RANGE (day) (001_schema). Partitions were only
-- ever created by the demo seed and the test harness, so a school that had
-- been seeded in an earlier month got:
--
--     ERROR: no partition of relation "attendance" found for row
--
-- on the first roll call of the new month. Attendance marking was dead until
-- someone created a table by hand. This migration makes the table cover every
-- month a school can mark:
--
--   1. a DEFAULT partition, so a write can never fail on a missing month;
--   2. monthly partitions from 12 months back to 12 months ahead, so the
--      common path still lands in a right-sized partition.
--
-- Partitions are plain children of attendance: the 007 RLS policy and the
-- (learner_id, day) unique index are inherited, so no policy is repeated here.
-- ============================================================================

DO $$
DECLARE
  m date := date_trunc('month', CURRENT_DATE)::date - interval '12 months';
  stop date := (date_trunc('month', CURRENT_DATE) + interval '12 months')::date;
  part text;
BEGIN
  WHILE m <= stop LOOP
    part := 'attendance_' || to_char(m, 'YYYY_MM');
    IF NOT EXISTS (
      SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE c.relname = part AND n.nspname = current_schema()
    ) THEN
      EXECUTE format(
        'CREATE TABLE %I PARTITION OF attendance FOR VALUES FROM (%L) TO (%L)',
        part, m, (m + interval '1 month')::date
      );
    END IF;
    m := (m + interval '1 month')::date;
  END LOOP;
END $$;

-- Last resort: a day outside the window above still records instead of
-- throwing. Rows can be moved into a monthly partition later.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relname = 'attendance_default' AND n.nspname = current_schema()
  ) THEN
    CREATE TABLE attendance_default PARTITION OF attendance DEFAULT;
  END IF;
END $$;
