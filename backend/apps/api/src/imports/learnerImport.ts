/**
 * Phase 2 staged learner import - pure mapping core.
 *
 * Draft on `codex/mandela-phase2-import`. NOT merged, NOT product behavior.
 * Phase 2 is queued; Phase 0/1 gates remain open.
 *
 * Why this file exists: the current learner CSV path
 * (`importLearnersCsv` in ../web/queries.ts) writes learner, guardian and
 * guardian-link rows while it parses, updates existing learners by admission
 * number without human review, silently drops unknown class codes, and splits
 * lines before quotes are considered. This module separates parsing and
 * mapping from any database work so a preview can be produced with zero core
 * table writes, and so every source row gets an explicit disposition.
 *
 * No imports, no database handle, no clock, no logging: safe to unit test with
 * synthetic fixtures and impossible to leak a row payload by accident.
 */

/** Canonical column -> accepted header spellings (already-normalised). */
export const LEARNER_COLUMN_ALIASES: Record<string, readonly string[]> = {
  admission_no: [
    "admission_no", "admissionno", "adm_no", "admno", "adm", "admission",
    "admission_number", "admissionnumber", "upn",
  ],
  first_name: ["first_name", "firstname", "fname", "forename", "given_name", "givenname"],
  middle_name: ["middle_name", "middlename", "mname"],
  last_name: ["last_name", "lastname", "lname", "surname", "family_name", "familyname"],
  gender: ["gender", "sex"],
  date_of_birth: ["dob", "date_of_birth", "dateofbirth", "birth_date", "birthdate", "birthday"],
  class_code: ["class", "class_code", "classname", "class_name", "stream", "grade", "form", "level"],
  guardian_name: ["guardian_name", "guardianname", "parent_name", "parentname", "parent", "guardian"],
  guardian_phone: [
    "guardian_phone", "guardianphone", "parent_phone", "parentphone", "phone", "mobile",
    "tel", "telephone", "contact", "phone_number", "phonenumber",
  ],
  guardian_email: ["guardian_email", "guardianemail", "parent_email", "parentemail", "email", "email_address"],
  boarding: ["boarding", "boarder", "boarder_status", "boarding_status", "is_boarder"],
};

/** Columns required for a row to be creatable at all. */
const REQUIRED_COLUMNS = ["first_name", "last_name"] as const;

export type RowDisposition = "ready" | "rejected" | "needs_review";

export interface CsvRecord {
  /** 1-based physical line where this record starts in the source file. */
  sourceRow: number;
  cells: string[];
}

export interface CsvTable {
  headers: string[];
  records: CsvRecord[];
  /** Normalised header names that appeared more than once. */
  duplicateHeaders: string[];
  /** A quote opened and never closed: the last record is suspect. */
  unterminatedQuote: boolean;
}

export interface MappedRow {
  /** Original file line, preserved so a rejection can be found in the sheet. */
  sourceRow: number;
  /** Canonical column names -> values; same shape as switching_import.mapped. */
  mapped: Record<string, string>;
  disposition: RowDisposition;
  reasons: string[];
}

export interface LearnerPreview {
  headerErrors: string[];
  rows: MappedRow[];
  counts: Record<RowDisposition, number>;
  /** True when the file is structurally usable (headers, quote state, rows). */
  ok: boolean;
}

export interface MapOptions {
  /** Class codes that exist in the target school. Unknown codes need review. */
  knownClassCodes?: string[];
  /** Admission numbers already on the register: create-vs-update is a human call. */
  existingAdmissionNos?: string[];
}

export function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

/**
 * Kenyan mobile normalisation to 2547XXXXXXXX / 2541XXXXXXXX.
 * Returns null when the value cannot be a mobile number; never throws.
 */
export function normalizeKePhone(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  if (!digits) return null;
  let national: string;
  if (digits.startsWith("254")) national = digits.slice(3);
  else if (digits.startsWith("0")) national = digits.slice(1);
  else if (digits.length === 9) national = digits;
  else return null;
  if (!/^[71]\d{8}$/.test(national)) return null;
  return `254${national}`;
}

/** Strict ISO calendar date; rejects 2026-02-30 and non-padded forms. */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parts = value.split("-").map(Number);
  const year = parts[0]!;
  const month = parts[1]!;
  const day = parts[2]!;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * RFC4180-shaped parser: quoted fields, doubled quotes, embedded commas and
 * embedded newlines, CRLF/CR/LF, leading BOM. Records keep their source line
 * so a rejected row number is the line the user sees in their spreadsheet.
 */
export function parseCsv(text: string): CsvTable {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const records: CsvRecord[] = [];
  let cells: string[] = [];
  let current = "";
  let inQuotes = false;
  let line = 1;
  let recordLine = 1;
  let started = false;

  const endField = () => {
    cells.push(current);
    current = "";
  };
  const endRecord = () => {
    endField();
    if (cells.some((cell) => cell.trim() !== "")) {
      records.push({ sourceRow: recordLine, cells });
    }
    cells = [];
    started = false;
  };

  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (!started) {
      recordLine = line;
      started = true;
    }
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === "\n") line++;
        current += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      endField();
    } else if (ch === "\r") {
      if (src[i + 1] === "\n") continue;
      line++;
      endRecord();
    } else if (ch === "\n") {
      line++;
      endRecord();
    } else {
      current += ch;
    }
  }
  if (started || current !== "" || cells.length > 0) endRecord();

  const headers = records.length > 0 ? records[0]!.cells.map((h) => h.trim()) : [];
  const dataRecords = records.slice(1);

  const seen = new Set<string>();
  const duplicateHeaders: string[] = [];
  for (const header of headers) {
    const key = normalizeHeader(header);
    if (!key) continue;
    if (seen.has(key)) {
      if (!duplicateHeaders.includes(key)) duplicateHeaders.push(key);
    } else {
      seen.add(key);
    }
  }

  return { headers, records: dataRecords, duplicateHeaders, unterminatedQuote: inQuotes };
}

/**
 * Maps parsed records to canonical learner columns and gives every row one
 * disposition. Performs no writes, no lookups and no network calls: the caller
 * supplies the school's class codes and existing admission numbers.
 */
export function mapLearnerCsv(table: CsvTable, options: MapOptions = {}): LearnerPreview {
  const headerErrors: string[] = [];
  const headerIndex: Record<string, number> = {};
  const normalised = table.headers.map(normalizeHeader);

  for (const [canonical, aliases] of Object.entries(LEARNER_COLUMN_ALIASES)) {
    const hits: number[] = [];
    normalised.forEach((header, i) => {
      if (header && aliases.includes(header)) hits.push(i);
    });
    if (hits.length > 1) {
      headerErrors.push(
        `ambiguous columns for ${canonical}: ${hits.map((i) => table.headers[i]).join(", ")}`,
      );
    }
    if (hits.length > 0) headerIndex[canonical] = hits[0]!;
  }

  for (const duplicate of table.duplicateHeaders) {
    headerErrors.push(`duplicate column ${duplicate} - rename one copy`);
  }
  if (table.unterminatedQuote) {
    headerErrors.push("a quoted value is never closed - re-export the file");
  }
  for (const required of REQUIRED_COLUMNS) {
    if (headerIndex[required] === undefined) headerErrors.push(`missing required column ${required}`);
  }

  const knownClasses = options.knownClassCodes
    ? new Set(options.knownClassCodes.map((code) => code.trim().toLowerCase()))
    : null;
  const existingAdmissions = new Set(
    (options.existingAdmissionNos ?? []).map((adm) => adm.trim().toUpperCase()),
  );

  const valueOf = (cells: string[], canonical: string): string => {
    const index = headerIndex[canonical];
    if (index === undefined) return "";
    return (cells[index] ?? "").trim();
  };

  const admissionCounts = new Map<string, number>();
  const phoneNames = new Map<string, Set<string>>();
  for (const record of table.records) {
    const admission = valueOf(record.cells, "admission_no").toUpperCase();
    if (admission) admissionCounts.set(admission, (admissionCounts.get(admission) ?? 0) + 1);

    const phone = normalizeKePhone(valueOf(record.cells, "guardian_phone"));
    const name = valueOf(record.cells, "guardian_name").toLowerCase();
    if (phone && name) {
      const names = phoneNames.get(phone) ?? new Set<string>();
      names.add(name);
      phoneNames.set(phone, names);
    }
  }

  const rows: MappedRow[] = table.records.map((record) => {
    const mapped: Record<string, string> = {};
    for (const canonical of Object.keys(LEARNER_COLUMN_ALIASES)) {
      const value = valueOf(record.cells, canonical);
      if (value) mapped[canonical] = value;
    }

    const reasons: string[] = [];
    let disposition: RowDisposition = "ready";
    const reject = (reason: string) => {
      reasons.push(reason);
      disposition = "rejected";
    };
    const review = (reason: string) => {
      reasons.push(reason);
      if (disposition !== "rejected") disposition = "needs_review";
    };

    if (!mapped.first_name) reject("missing first_name");
    if (!mapped.last_name) reject("missing last_name");

    if (mapped.gender) {
      const g = mapped.gender.trim().toUpperCase();
      if (g.startsWith("F")) mapped.gender = "F";
      else if (g.startsWith("M")) mapped.gender = "M";
      else review(`gender not recognised: ${mapped.gender}`);
    }

    if (mapped.date_of_birth && !isIsoDate(mapped.date_of_birth)) {
      reject(`invalid date_of_birth: ${mapped.date_of_birth} (expected YYYY-MM-DD)`);
    }

    if (mapped.boarding) {
      if (/^(true|yes|1|y|boarder)$/i.test(mapped.boarding)) mapped.boarding = "true";
      else if (/^(false|no|0|n|day)$/i.test(mapped.boarding)) mapped.boarding = "false";
      else review(`boarding not recognised: ${mapped.boarding}`);
    }

    if (mapped.class_code && knownClasses) {
      if (!knownClasses.has(mapped.class_code.trim().toLowerCase())) {
        review(`unknown class "${mapped.class_code}" - create the class or correct the row`);
      }
    }

    if (mapped.guardian_phone) {
      const phone = normalizeKePhone(mapped.guardian_phone);
      if (!phone) {
        reject(`invalid guardian_phone: ${mapped.guardian_phone}`);
      } else {
        mapped.guardian_phone = phone;
        const names = phoneNames.get(phone);
        if (names && names.size > 1 && mapped.guardian_name) {
          review("shared guardian phone with a different guardian name - confirm the link");
        }
      }
    }

    if (mapped.guardian_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mapped.guardian_email)) {
      review(`guardian_email looks malformed: ${mapped.guardian_email}`);
    }

    const admission = mapped.admission_no?.toUpperCase() ?? "";
    if (admission) {
      if ((admissionCounts.get(admission) ?? 0) > 1) {
        review(`duplicate admission_no ${admission} in this file - keep one row`);
      }
      if (existingAdmissions.has(admission)) {
        review(`existing learner ${admission} - update needs human review`);
      }
    }

    return { sourceRow: record.sourceRow, mapped, disposition, reasons };
  });

  const counts: Record<RowDisposition, number> = { ready: 0, rejected: 0, needs_review: 0 };
  for (const row of rows) counts[row.disposition]++;

  return {
    headerErrors,
    rows,
    counts,
    ok: headerErrors.length === 0 && rows.length > 0,
  };
}

/**
 * Splits a preview for the commit step. Every input row appears in exactly one
 * bucket, so a commit can only be built from rows the caller has accounted for.
 */
export function partitionForCommit(preview: LearnerPreview): {
  creatable: MappedRow[];
  needsReview: MappedRow[];
  rejected: MappedRow[];
} {
  return {
    creatable: preview.rows.filter((row) => row.disposition === "ready"),
    needsReview: preview.rows.filter((row) => row.disposition === "needs_review"),
    rejected: preview.rows.filter((row) => row.disposition === "rejected"),
  };
}
