/**
 * Synthetic cases for the Phase 2 commit-plan and retry layer.
 *
 * Synthetic names and numbers only. No database, no network, no school data.
 */

import {
  mapLearnerCsv,
  parseCsv,
  type LearnerPreview,
  type MappedRow,
} from "./learnerImport.js";
import {
  buildCommitPlan,
  decideCommitRetry,
  reconciliationSentence,
} from "./learnerImportCommit.js";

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

function row(sourceRow: number, admission_no: string, disposition: MappedRow["disposition"]): MappedRow {
  return {
    sourceRow,
    mapped: admission_no ? { first_name: "Synthetic", last_name: `Row${sourceRow}`, admission_no } : {},
    disposition,
    reasons: disposition === "ready" ? [] : ["synthetic reason"],
  };
}

function previewOf(rows: MappedRow[], ok = true): LearnerPreview {
  const counts = { ready: 0, rejected: 0, needs_review: 0 };
  for (const item of rows) counts[item.disposition]++;
  return { headerErrors: [], rows, counts, ok };
}

// A mixed file: one clean row, one unknown class, one unusable phone.
const MIXED_FIELDS = "first_name,last_name,admission_no,class,guardian_phone\n";
const MIXED_CSV =
  MIXED_FIELDS +
  "Amina,Otieno,A001,Grade 6,0712345678\n" +
  "Brian,Kimani,A002,Grade 9,0712345679\n" +
  "Cate,Wanjiru,A003,Grade 6,12345\n";
const mixed = () =>
  mapLearnerCsv(parseCsv(MIXED_CSV), { knownClassCodes: ["Grade 6"] });

// ------------------------------------------------------------ reconciliation (C-24)

{
  const plan = buildCommitPlan({ preview: mixed(), idempotencyKey: "key-1" });
  eq("C-24 source rows counted", plan.reconciliation.sourceRows, 3);
  eq("C-24 one creatable", plan.reconciliation.creatable, 1);
  eq("C-24 no review approvals", plan.reconciliation.approvedFromReview, 0);
  eq("C-24 one review excluded", plan.reconciliation.excludedReview, 1);
  eq("C-24 one rejected", plan.reconciliation.rejected, 1);
  eq("C-24 accounting reconciled", plan.reconciliation.balanced, true);
  eq("C-24 queue holds the clean row", plan.queue.length, 1);
  eq("C-24 queue keeps its source line", plan.queue[0]!.sourceRow, 2);
  eq("C-24 plan is committable", plan.committable, true);
  eq("C-24 no blockers", plan.blockers.length, 0);
  eq("C-24 excluded row keeps line", plan.excluded[0]!.sourceRow, 3);
  eq("C-24 rejected row keeps line", plan.rejected[0]!.sourceRow, 4);
  check("C-24 excluded row keeps its reason", plan.excluded[0]!.reasons.length > 0);
}

// ------------------------------------------------------- explicit approval (C-25)

{
  const plan = buildCommitPlan({
    preview: mixed(),
    idempotencyKey: "key-2",
    approveSourceRows: [3],
  });
  eq("C-25 approved row joins the queue", plan.queue.length, 2);
  eq("C-25 queue stays in source order", plan.queue[1]!.sourceRow, 3);
  eq("C-25 approved row counted", plan.reconciliation.approvedFromReview, 1);
  eq("C-25 nothing left awaiting review", plan.reconciliation.excludedReview, 0);
  eq("C-25 still reconciled", plan.reconciliation.balanced, true);
  eq("C-25 still committable", plan.committable, true);
}

// --------------------------------------------------- contradictory approvals (C-26)

{
  const plan = buildCommitPlan({
    preview: mixed(),
    idempotencyKey: "key-3",
    approveSourceRows: [99],
  });
  check(
    "C-26 approval of a non-review row blocks the commit",
    plan.blockers.some((b) => b.includes("source row 99")),
    plan.blockers.join(" | "),
  );
  eq("C-26 contradictory approval is not committable", plan.committable, false);
}

// ------------------------------------------------------------ missing key (C-27)

{
  const plan = buildCommitPlan({ preview: mixed(), idempotencyKey: "   " });
  check(
    "C-27 blank key blocks the commit",
    plan.blockers.some((b) => b === "idempotency key required"),
    plan.blockers.join(" | "),
  );
  eq("C-27 blank key is not committable", plan.committable, false);
  eq("C-27 blank key is trimmed away", plan.idempotencyKey, "");
}

// ----------------------------------------------- duplicate admission numbers (C-28)

{
  const plan = buildCommitPlan({
    preview: previewOf([
      row(2, "A001", "ready"),
      row(3, "a001", "ready"),
      row(4, "A002", "ready"),
    ]),
    idempotencyKey: "key-4",
  });
  check(
    "C-28 duplicate admission numbers name both source rows",
    plan.blockers.some((b) => b.includes("2, 3")),
    plan.blockers.join(" | "),
  );
  eq("C-28 duplicate admission blocks the commit", plan.committable, false);
  check(
    "C-28 blocker text carries no admission number",
    plan.blockers.every((b) => !b.includes("A001")),
    plan.blockers.join(" | "),
  );
}

// -------------------------------------------------------------- empty queue (C-29)

{
  const plan = buildCommitPlan({
    preview: previewOf([row(2, "", "rejected"), row(3, "", "rejected")]),
    idempotencyKey: "key-5",
  });
  check(
    "C-29 empty queue is blocked",
    plan.blockers.some((b) => b === "no rows are ready to import"),
    plan.blockers.join(" | "),
  );
  eq("C-29 rejected rows are still reported", plan.rejected.length, 2);
  eq("C-29 nothing is committable", plan.committable, false);
}

// ------------------------------------------------ structurally unusable file (C-30)

{
  const plan = buildCommitPlan({
    preview: previewOf([row(2, "A001", "ready")], false),
    idempotencyKey: "key-6",
  });
  eq("C-30 structurally unusable file is not committable", plan.committable, false);
  check(
    "C-30 header error is named",
    plan.blockers.some((b) => b.includes("header or structure")),
    plan.blockers.join(" | "),
  );
}

// ------------------------------------------------------- deterministic order (C-31)

{
  const plan = buildCommitPlan({
    preview: previewOf([
      row(9, "A009", "ready"),
      row(2, "A002", "ready"),
      row(5, "A005", "ready"),
    ]),
    idempotencyKey: "key-7",
  });
  eq(
    "C-31 queue is sorted by source line",
    plan.queue.map((r) => r.sourceRow).join(","),
    "2,5,9",
  );
  eq("C-31 input preview is not reordered", plan.queue.length, 3);
}

// --------------------------------------------------------------- retry (C-32)

{
  const planned = decideCommitRetry({ state: "mapped", storedKey: null, requestKey: "key-8" });
  eq("C-32 mapped import commits", planned.action, "commit");

  const pending = decideCommitRetry({ state: "pending", storedKey: null, requestKey: "key-8" });
  eq("C-32 pending import commits", pending.action, "commit");

  const failed = decideCommitRetry({ state: "failed", storedKey: null, requestKey: "key-8" });
  eq("C-32 failed import may retry", failed.action, "commit");

  const replay = decideCommitRetry({ state: "imported", storedKey: "key-8", requestKey: "key-8" });
  eq("C-32 same key after success replays", replay.action, "replay");

  const other = decideCommitRetry({ state: "imported", storedKey: "key-8", requestKey: "key-9" });
  eq("C-32 new key after success is refused", other.action, "refuse");

  const missing = decideCommitRetry({ state: "imported", storedKey: "key-8", requestKey: "  " });
  eq("C-32 blank key is refused", missing.action, "refuse");

  const orphan = decideCommitRetry({ state: "imported", storedKey: null, requestKey: "key-8" });
  eq("C-32 imported row with no stored key is refused", orphan.action, "refuse");
}

// ------------------------------------------------------- reconciliation text (C-33)

{
  const sentence = reconciliationSentence({
    sourceRows: 4,
    creatable: 1,
    approvedFromReview: 1,
    excludedReview: 1,
    rejected: 1,
    balanced: true,
  });
  eq(
    "C-33 sentence totals every source row",
    sentence,
    "4 source rows: 2 to import, 1 awaiting review, 1 rejected (reconciled)",
  );

  const unbalanced = reconciliationSentence({
    sourceRows: 3,
    creatable: 1,
    approvedFromReview: 0,
    excludedReview: 1,
    rejected: 0,
    balanced: false,
  });
  eq(
    "C-33 unbalanced sentence says so",
    unbalanced,
    "3 source rows: 1 to import, 1 awaiting review, 0 rejected (does not reconcile)",
  );
}

// --------------------------------------------------------------- result

console.log(`${passes} passed, ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
