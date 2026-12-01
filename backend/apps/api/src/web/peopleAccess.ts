const LEADER_ROLES = new Set(["admin", "principal"]);

export function canManagePeople(role: string | null | undefined): boolean {
  return role !== null && role !== undefined && LEADER_ROLES.has(role);
}

export function peopleStaffDirectoryColumns(role: string | null | undefined): string {
  if (canManagePeople(role)) {
    return `id::text, full_name, role::text, email::text, phone, active, tsc_no, national_id,
            CASE WHEN classes IS NULL THEN NULL ELSE array_to_string(classes, ', ') END AS classes`;
  }

  // Staff who need the school directory do not need government/TSC identifiers.
  return `id::text, full_name, role::text, email::text, phone, active,
          NULL::text AS tsc_no, NULL::text AS national_id,
          CASE WHEN classes IS NULL THEN NULL ELSE array_to_string(classes, ', ') END AS classes`;
}

export function canReadGuardianDirectory(role: string | null | undefined): boolean {
  return canManagePeople(role);
}
