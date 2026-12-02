-- Bursars may inspect financial audit history without opening the full
-- school-wide audit trail, which remains limited to principals/admins.
DROP POLICY IF EXISTS audit_finance_read ON audit_log;
CREATE POLICY audit_finance_read ON audit_log FOR SELECT USING (
  current_setting('app.role', true) = 'bursar'
  AND entity IN (
    'fee_structure', 'fee_item', 'payments', 'consent', 'instalment_plan',
    'instalment', 'petty_cash', 'pc_budget', 'purchase_request', 'supplier',
    'rails_match'
  )
);
