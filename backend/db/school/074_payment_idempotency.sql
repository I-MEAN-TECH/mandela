-- 074 - Safe retry of manual payment recording.
-- A lost HTTP response must not create a second receipt when the cashier retries.
ALTER TABLE payments
  ADD COLUMN idempotency_key uuid,
  ADD COLUMN idempotency_fingerprint text,
  ADD CONSTRAINT payments_idempotency_pair_check CHECK (
    (idempotency_key IS NULL AND idempotency_fingerprint IS NULL)
    OR (idempotency_key IS NOT NULL AND idempotency_fingerprint IS NOT NULL
        AND idempotency_fingerprint ~ '^[0-9a-f]{64}$')
  );

CREATE UNIQUE INDEX payments_idempotency_key_uq
  ON payments(idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- Cashier/counter can replay only their own keyed payment and recover its
-- receipt after an uncertain response. This does not grant history access.
CREATE POLICY pay_counter_idempotency_read ON payments FOR SELECT USING (
  current_setting('app.role', true) = 'counter'
  AND recorded_by = app_staff_id()
  AND idempotency_key IS NOT NULL
);

CREATE POLICY pay_counter_record ON payments FOR INSERT WITH CHECK (
  current_setting('app.role', true) = 'counter'
  AND recorded_by = app_staff_id()
  AND idempotency_key IS NOT NULL
  AND state IN ('pending','confirmed')
);
