const LEADER_ROLES = new Set(["admin", "principal"]);

export function canManagePeople(role: string | null | undefined): boolean {
  return role !== null && role !== undefined && LEADER_ROLES.has(role);
}

export function peopleStaffDirectoryColumns(role: string | null | undefined): string {
  if (canManagePeople(role)) {
    return `id::text, full_name, role::text, email::text, phone, active, tsc_no, national_id,
            CASE WHEN classes IS NULL THEN NULL ELSE array_to_string(classes, ', ') END AS classes,
            department,
            gender::text, date_of_birth::text AS date_of_birth, county, postal_address,
            employment_type, date_joined::text AS date_joined, designation,
            kra_pin, nssf_no, shif_no,
            bank_name, bank_branch, bank_account_name, bank_account_no,
            next_of_kin_name, next_of_kin_relationship, next_of_kin_phone,
            blood_group, allergies, chronic_conditions, medical_notes`;
  }

  // Staff who need the school directory do not need government/TSC identifiers.
  return `id::text, full_name, role::text, email::text, phone, active,
          NULL::text AS tsc_no, NULL::text AS national_id,
          CASE WHEN classes IS NULL THEN NULL ELSE array_to_string(classes, ', ') END AS classes,
          department,
          NULL::text AS gender, NULL::text AS date_of_birth, NULL::text AS county, NULL::text AS postal_address,
          NULL::text AS employment_type, NULL::text AS date_joined, NULL::text AS designation,
          NULL::text AS kra_pin, NULL::text AS nssf_no, NULL::text AS shif_no,
          NULL::text AS bank_name, NULL::text AS bank_branch, NULL::text AS bank_account_name, NULL::text AS bank_account_no,
          NULL::text AS next_of_kin_name, NULL::text AS next_of_kin_relationship, NULL::text AS next_of_kin_phone,
          NULL::text AS blood_group, NULL::text AS allergies, NULL::text AS chronic_conditions, NULL::text AS medical_notes`;
}

export function canReadGuardianDirectory(role: string | null | undefined): boolean {
  return canManagePeople(role);
}
