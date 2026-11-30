/**
 * Synthetic acceptance cases for the Phase 2 staged learner import draft.
 *
 * Synthetic names and numbers only. No database, no network, no school data.
 */

import {
  isIsoDate,
  mapLearnerCsv,
  normalizeKePhone,
  parseCsv,
  partitionForCommit,
} from "./learnerImport.js";

declare const process: { exit(code: number): never };

let failures = 0;
let passes = 0;

function check(name: string, condition: boolean, detail = ""): void {
  if (condition) {
    passes++;
    return;
  }
  failures++;
  console.error(`FAIL  ${name}${detail ? ` :: ${detail}` : ""}`);
}

function eq<T>(name: string, actual: T, expected: T): void {
  check(name, Object.is(actual, expected), `expected ${String(expected)}, got ${String(actual)}`);
}

// ---------------------------------------------------------------- parsing

{
  const table = parseCsv("\ufefffirst_name,last_name\r\nAmina,Otieno\r\nBrian,Kimani\r\n");
  eq("BOM stripped from first header", table.headers[0], "first_name");
  eq("CRLF yields two data records", table.records.length, 2);
  eq("first data record line", table.records[0]!.sourceRow, 2);
  eq("second data record line", table.records[1]!.sourceRow, 3);
}

{
  const table = parseCsv('first_name,last_name,class\n"Otieno, Jr",Kimani,Grade 6\n');
  eq("quoted comma stays in one cell", table.records[0]!.cells[0], "Otieno, Jr");
  eq("quoted comma does not add a column", table.records[0]!.cells.length, 3);
}

{
  const table = parseCsv('first_name,last_name,guardian_name\nAmina,Otieno,"Mary\nWanjiku"\n');
  eq("embedded newline stays one record", table.records.length, 1);
  check(
    "embedded newline preserved in value",
    table.records[0]!.cells[2] === "Mary\nWanjiku",
    JSON.stringify(table.records[0]!.cells[2]),
  );
}

{
  const table = parseCsv('first_name,last_name\n"Amina,Otieno\n');
  check("unterminated quote flagged", table.unterminatedQuote);
  const preview = mapLearnerCsv(table);
  check(
    "unterminated quote is a header error",
    preview.headerErrors.some((e) => e.includes("never closed")),
    preview.headerErrors.join(" | "),
  );
}

{
  const table = parseCsv("first_name,last_name,last_name\nAmina,Otieno,Otieno\n");
  check(
    "duplicate header detected",
    table.duplicateHeaders.includes("last_name"),
    table.duplicateHeaders.join(","),
  );
  const preview = mapLearnerCsv(table);
  eq("duplicate header blocks the file", preview.ok, false);
}

{
  const table = parseCsv("first_name,last_name\n\nAmina,Otieno\n");
  eq("blank line is not a record", table.records.length, 1);
  eq("sourceRow survives a blank line", table.records[0]!.sourceRow, 3);
}

// ---------------------------------------------------------------- mapping

{
  const preview = mapLearnerCsv(
    parseCsv("first_name,last_name,class,gender,boarding\nAmina,Otieno,Grade 6,F,no\nBrian,Kimani,Grade 6,M,yes\n"),
    { knownClassCodes: ["Grade 6"] },
  );
  eq("happy path header errors", preview.headerErrors.length, 0);
  eq("happy path ready count", preview.counts.ready, 2);
  eq("boarding normalised to false", preview.rows[0]!.mapped.boarding, "false");
  eq("boarding normalised to true", preview.rows[1]!.mapped.boarding, "true");
  eq("gender kept", preview.rows[1]!.mapped.gender, "M");
}

{
  const preview = mapLearnerCsv(parseCsv("first_name,last_name\nAmina,\n"));
  eq("missing last name rejected", preview.rows[0]!.disposition, "rejected");
  check(
    "missing last name reason",
    preview.rows[0]!.reasons.includes("missing last_name"),
    preview.rows[0]!.reasons.join(" | "),
  );
}

{
  const preview = mapLearnerCsv(parseCsv("first_name,last_name,class\nAmina,Otieno,Grade 99\n"), {
    knownClassCodes: ["Grade 6"],
  });
  eq("unknown class needs review", preview.rows[0]!.disposition, "needs_review");
  check(
    "unknown class names the code",
    preview.rows[0]!.reasons.some((r) => r.includes("Grade 99")),
    preview.rows[0]!.reasons.join(" | "),
  );
}

{
  const preview = mapLearnerCsv(parseCsv("first_name,last_name,class\nAmina,Otieno,Grade 99\n"));
  eq("class unchecked without the school's class list", preview.rows[0]!.disposition, "ready");
}

{
  const preview = mapLearnerCsv(
    parseCsv("first_name,last_name,dob\nAmina,Otieno,2026-02-30\nBrian,Kimani,12/03/2015\n"),
  );
  eq("impossible calendar date rejected", preview.rows[0]!.disposition, "rejected");
  eq("non-ISO date rejected", preview.rows[1]!.disposition, "rejected");
}

{
  const preview = mapLearnerCsv(
    parseCsv("first_name,last_name,guardian_phone\nAmina,Otieno,0712345678\nBrian,Kimani,12345\n"),
  );
  eq("valid phone normalised", preview.rows[0]!.mapped.guardian_phone, "254712345678");
  eq("invalid phone rejected", preview.rows[1]!.disposition, "rejected");
}

{
  const preview = mapLearnerCsv(
    parseCsv(
      "first_name,last_name,guardian_name,guardian_phone\nAmina,Otieno,Mary Otieno,0712345678\nBrian,Otieno,Mary Otieno,0712345678\n",
    ),
  );
  eq("siblings share a phone: first ready", preview.rows[0]!.disposition, "ready");
  eq("siblings share a phone: second ready", preview.rows[1]!.disposition, "ready");
}

{
  const preview = mapLearnerCsv(
    parseCsv(
      "first_name,last_name,guardian_name,guardian_phone\nAmina,Otieno,Mary Otieno,0712345678\nBrian,Kimani,John Kamau,0712345678\n",
    ),
  );
  eq("phone collision with different names flagged", preview.rows[0]!.disposition, "needs_review");
  eq("phone collision flags both rows", preview.rows[1]!.disposition, "needs_review");
}

{
  const preview = mapLearnerCsv(
    parseCsv("admission_no,first_name,last_name\nADM-001,Amina,Otieno\nADM-001,Brian,Kimani\n"),
  );
  eq("duplicate admission_no needs review", preview.rows[0]!.disposition, "needs_review");
  eq("duplicate admission_no flags both", preview.rows[1]!.disposition, "needs_review");
}

{
  const preview = mapLearnerCsv(
    parseCsv("admission_no,first_name,last_name\nADM-002,Amina,Otieno\n"),
    { existingAdmissionNos: ["adm-002"] },
  );
  eq("existing learner needs review", preview.rows[0]!.disposition, "needs_review");
  check(
    "existing learner reason is explicit",
    preview.rows[0]!.reasons.some((r) => r.includes("human review")),
    preview.rows[0]!.reasons.join(" | "),
  );
}

{
  const preview = mapLearnerCsv(parseCsv("first_name,last_name\nAmina,Otieno"));
  eq("optional columns may be absent entirely", preview.rows[0]!.disposition, "ready");
}

{
  const preview = mapLearnerCsv(
    parseCsv("Surname,Adm No,Parent Phone,First Name\nOtieno,ADM-7,0712345678,Amina\n"),
  );
  eq("alias headers resolve last name", preview.rows[0]!.mapped.last_name, "Otieno");
  eq("alias headers resolve admission", preview.rows[0]!.mapped.admission_no, "ADM-7");
  eq("alias headers resolve phone", preview.rows[0]!.mapped.guardian_phone, "254712345678");
}

{
  const preview = mapLearnerCsv(parseCsv("first_name,last_name,class,grade\nAmina,Otieno,G6,G6\n"));
  check(
    "two columns for one field is ambiguous",
    preview.headerErrors.some((e) => e.includes("ambiguous")),
    preview.headerErrors.join(" | "),
  );
}

{
  const preview = mapLearnerCsv(parseCsv("first_name\nAmina\n"));
  check(
    "missing required column reported",
    preview.headerErrors.some((e) => e.includes("missing required column last_name")),
    preview.headerErrors.join(" | "),
  );
}

{
  const preview = mapLearnerCsv(parseCsv("first_name,last_name\n"));
  eq("header-only file has no rows", preview.rows.length, 0);
  eq("header-only file is not ok", preview.ok, false);
}

// ------------------------------------------------------- row accounting

{
  const preview = mapLearnerCsv(
    parseCsv(
      "first_name,last_name,class,guardian_phone\n" +
        "Amina,Otieno,Grade 6,0712345678\n" +
        ",Kimani,Grade 6,0712345679\n" +
        "Brian,Kimani,Grade 9,0712345680\n" +
        "Cate,Wanjiru,Grade 6,12345\n",
    ),
    { knownClassCodes: ["Grade 6"] },
  );
  const parts = partitionForCommit(preview);
  eq("partly invalid file keeps four rows", preview.rows.length, 4);
  eq("one ready row", parts.creatable.length, 1);
  eq("one review row", parts.needsReview.length, 1);
  eq("two rejected rows", parts.rejected.length, 2);
  eq(
    "every source row lands in exactly one bucket",
    parts.creatable.length + parts.needsReview.length + parts.rejected.length,
    preview.rows.length,
  );
  eq("rejected row keeps its original line", parts.rejected[0]!.sourceRow, 3);
  eq("last rejected row keeps its line", parts.rejected[1]!.sourceRow, 5);
}

// ------------------------------------------------------------- helpers

{
  eq("07 form", normalizeKePhone("0712345678"), "254712345678");
  eq("+254 form", normalizeKePhone("+254 712 345 678"), "254712345678");
  eq("254 form", normalizeKePhone("254712345678"), "254712345678");
  eq("9-digit form", normalizeKePhone("712345678"), "254712345678");
  eq("01 form", normalizeKePhone("0110000000"), "254110000000");
  eq("letters rejected", normalizeKePhone("call me"), null);
  eq("too short rejected", normalizeKePhone("071234"), null);
}

{
  eq("leap day valid", isIsoDate("2024-02-29"), true);
  eq("non-leap 29 Feb invalid", isIsoDate("2026-02-29"), false);
  eq("day/month/year invalid", isIsoDate("12/03/2015"), false);
  eq("unpadded invalid", isIsoDate("2024-2-9"), false);
}

// --------------------------------------------------------------- result

console.log(`${passes} passed, ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
