-- Purchase settlement ledger. A request estimate is not proof that the supplier was paid.
-- Entries are append-only; corrections must be separately audited.
ALTER TYPE pr_state ADD VALUE IF NOT EXISTS 'partially_paid' BEFORE 'paid';

CREATE TABLE IF NOT EXISTS purchase_payment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id uuid NOT NULL REFERENCES purchase_request(id) ON DELETE RESTRICT,
  amount_cents bigint NOT NULL CHECK (amount_cents > 0),
  method text NOT NULL CHECK (method IN ('cash','bank','mpesa','cheque')),
  reference text,
  note text NOT NULL DEFAULT '',
  recorded_by uuid REFERENCES staff(id) ON DELETE SET NULL,
  idempotency_key uuid NOT NULL,
  idempotency_fingerprint text NOT NULL CHECK (idempotency_fingerprint ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT purchase_payment_idempotency_key_unique UNIQUE (idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_purchase_payment_purchase_created
  ON purchase_payment (purchase_id, created_at, id);

ALTER TABLE purchase_payment ENABLE ROW LEVEL SECURITY;
CREATE POLICY purchase_payment_read ON purchase_payment FOR SELECT USING (
  current_setting('app.role', true) IN ('admin','principal','bursar')
);
CREATE POLICY purchase_payment_insert ON purchase_payment FOR INSERT WITH CHECK (
  current_setting('app.role', true) IN ('admin','bursar')
  AND (recorded_by IS NULL OR recorded_by::text = current_setting('app.user_id', true))
);

-- Corrections preserve the original payment. Reversal rows are append-only.
CREATE TABLE IF NOT EXISTS purchase_payment_reversal (
  payment_id uuid PRIMARY KEY REFERENCES purchase_payment(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (length(btrim(reason)) >= 8),
  reversed_by uuid REFERENCES staff(id) ON DELETE SET NULL,
  reversed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE purchase_payment_reversal ENABLE ROW LEVEL SECURITY;
CREATE POLICY purchase_payment_reversal_read ON purchase_payment_reversal FOR SELECT USING (
  current_setting('app.role', true) IN ('admin','principal','bursar')
);
CREATE POLICY purchase_payment_reversal_insert ON purchase_payment_reversal FOR INSERT WITH CHECK (
  current_setting('app.role', true) IN ('admin','bursar')
  AND (reversed_by IS NULL OR reversed_by::text = current_setting('app.user_id', true))
);
ALTER TABLE purchase_payment ADD COLUMN IF NOT EXISTS variance_reason text NOT NULL DEFAULT '';
