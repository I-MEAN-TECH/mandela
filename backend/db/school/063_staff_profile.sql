-- ============================================================================
-- MANDELA - 063 STAFF PROFILE (People > Staff Register)
-- One staff enrolment form collects the whole person: personal and contact
-- details, employment terms, payroll/statutory identifiers, bank details,
-- next of kin and health notes. Columns stay nullable so existing staff rows
-- keep working; the API writes them as one audited create/update.
-- Kenya field set (TSC register, KRA, NSSF, SHIF, bank payroll): documented
-- in docs/PRODUCT-STATUS.md evidence for this change.
-- ASCII-only comments (Windows WIN1252 console encoding).
-- ============================================================================

ALTER TABLE staff ADD COLUMN IF NOT EXISTS gender char(1) CHECK (gender IN ('M','F'));
ALTER TABLE staff ADD COLUMN IF NOT EXISTS date_of_birth date;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS county text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS postal_address text;

-- Employment terms. 'tsc' staff are state-paid; 'bom' and 'term' staff get a
-- staff_contract row so payroll can run.
ALTER TABLE staff ADD COLUMN IF NOT EXISTS employment_type text
  CHECK (employment_type IN ('tsc','bom','term','intern'));
ALTER TABLE staff ADD COLUMN IF NOT EXISTS date_joined date;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS designation text;

-- Statutory identifiers used by PAYE, NSSF, SHIF and the bank listing.
ALTER TABLE staff ADD COLUMN IF NOT EXISTS kra_pin text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS nssf_no text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS shif_no text;

-- Net-pay destination. A staff member with no bank account stays off the
-- bank listing but can still be paid by other means.
ALTER TABLE staff ADD COLUMN IF NOT EXISTS bank_name text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS bank_branch text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS bank_account_name text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS bank_account_no text;

-- Emergency contact and health notes for HR and the clinic.
ALTER TABLE staff ADD COLUMN IF NOT EXISTS next_of_kin_name text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS next_of_kin_relationship text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS next_of_kin_phone text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS blood_group text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS allergies text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS chronic_conditions text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS medical_notes text;

CREATE INDEX IF NOT EXISTS idx_staff_kra_pin ON staff(kra_pin);
