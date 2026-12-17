-- 075 - Payment allocations are school accounting records, not family writes.
-- Guardians may read their linked child's allocation rows via alloc_guardian,
-- but only money staff may create them. The earlier policy's guardian branch
-- allowed a family session to rewrite the balance allocation on its own receipt.
DROP POLICY alloc_write ON payment_allocation;

CREATE POLICY alloc_write ON payment_allocation FOR INSERT WITH CHECK (
  current_setting('app.role', true) IN ('admin', 'principal', 'bursar', 'counter')
);
