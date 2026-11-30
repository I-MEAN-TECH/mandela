/**
 * Phase 2 staged learner import: commit planning and retry semantics.
 *
 * Pure functions only. Nothing in this module opens a database, mints an
 * admission number, or writes to a learner/guardian `row`: it decides whether a
 * commit may be assembled from an already-mapped preview, and what the row
 * accounting is. Number allocation stays out of scope until the school confirms
 * whether its admission numbers are authoritative and in what format.
 *
 * Canonical mapped keys are the ones defined by `LEARNER_COLUMN_ALIASES`.
 * Messages name source rows, never row payloads, so nothing here can put a
 * child's name, date of birth or guardian phone into a log line.
 */

import type { LearnerPreview, MappedRow } from "./learnerImport.js";

/** Mirrors `switching_import.state`. */
export type CommitState = "pending" | "mapped" | "imported" | "failed";

export interface CommitPlanInput {
  preview: LearnerPreview;
  /**
   * Operator-supplied, one deliberate key per commit attempt. A retry reuses
   * the key so a lost response can be replayed instead of inserting twice.
   */
  idempotencyKey: string;
  /** Source rows the operator explicitly approved out of `needs_review`. */
  approveSourceRows?: readonly number[];
}

export interface Reconciliation {
  /** Physical data rows in the file (every one must be accounted for). */
  sourceRows: number;
  creatable: number;
  approvedFromReview: number;
  excludedReview: number;
  rejected: number;
  /** creatable + approvedFromReview + excludedReview + rejected === sourceRows */
  balanced: boolean;
}

export interface ExcludedRow {
  sourceRow: number;
  reasons: string[];
}

export interface CommitPlan {
  idempotencyKey: string;
  /** The only rows a commit may insert, ascending by source line. */
  queue: MappedRow[];
  /** `needs_review` rows the operator did not approve. */
  excluded: ExcludedRow[];
  rejected: ExcludedRow[];
  reconciliation: Reconciliation;
  /** Any entry means the plan must not be committed. */
  blockers: string[];
  committable: boolean;
}

function admissionNoOf(row: MappedRow): string {
  return (row.mapped.admission_no ?? "").trim().toUpperCase();
}

function summarise(row: MappedRow): ExcludedRow {
  return { sourceRow: row.sourceRow, reasons: row.reasons.slice() };
}

/**
 * Assembles the commit queue from a preview, or explains why it cannot be
 * assembled. Deterministic: the same preview, approvals and key always produce
 * the same plan, in source-line order.
 */
export function buildCommitPlan(input: CommitPlanInput): CommitPlan {
  const { preview } = input;
  const key = input.idempotencyKey.trim();
  const blockers: string[] = [];

  const rows = preview.rows
    .slice()
    .sort((a, b) => a.sourceRow - b.sourceRow);

  const creatable = rows.filter((row) => row.disposition === "ready");
  const review = rows.filter((row) => row.disposition === "needs_review");
  const rejectedRows = rows.filter((row) => row.disposition === "rejected");

  const approved = new Set<number>(input.approveSourceRows ?? []);
  const reviewLines = new Set(review.map((row) => row.sourceRow));
  for (const line of approved) {
    if (!reviewLines.has(line)) {
      blockers.push(
        `approval names source row ${line}, which is not a needs_review row`,
      );
    }
  }

  const approvedRows = review.filter((row) => approved.has(row.sourceRow));
  const excluded = review
    .filter((row) => !approved.has(row.sourceRow))
    .map(summarise);

  const queue = creatable
    .concat(approvedRows)
    .sort((a, b) => a.sourceRow - b.sourceRow);

  // One admission number can only belong to one learner. The mapper flags
  // in-file duplicates for review, so a duplicate reaching the queue means the
  // operator approved contradictory rows; committing would overwrite a learner.
  const seen = new Map<string, number[]>();
  for (const row of queue) {
    const admission = admissionNoOf(row);
    if (!admission) continue;
    const lines = seen.get(admission) ?? [];
    lines.push(row.sourceRow);
    seen.set(admission, lines);
  }
  for (const lines of seen.values()) {
    if (lines.length > 1) {
      blockers.push(
        `duplicate admission_no on source rows ${lines.join(", ")}; resolve before commit`,
      );
    }
  }

  if (!preview.ok) {
    blockers.push("file has header or structure errors; re-upload before commit");
  }
  if (!key) {
    blockers.push("idempotency key required");
  }
  if (queue.length === 0) {
    blockers.push("no rows are ready to import");
  }

  const reconciliation: Reconciliation = {
    sourceRows: preview.rows.length,
    creatable: creatable.length,
    approvedFromReview: approvedRows.length,
    excludedReview: excluded.length,
    rejected: rejectedRows.length,
    balanced: false,
  };
  reconciliation.balanced =
    reconciliation.creatable +
      reconciliation.approvedFromReview +
      reconciliation.excludedReview +
      reconciliation.rejected ===
    reconciliation.sourceRows;

  if (!reconciliation.balanced) {
    blockers.push("row accounting does not reconcile; nothing may be committed");
  }

  return {
    idempotencyKey: key,
    queue,
    excluded,
    rejected: rejectedRows.map(summarise),
    reconciliation,
    blockers,
    committable: blockers.length === 0,
  };
}

/** Operator-facing sentence proving every source row was accounted for. */
export function reconciliationSentence(reconciliation: Reconciliation): string {
  const {
    sourceRows,
    creatable,
    approvedFromReview,
    excludedReview,
    rejected,
  } = reconciliation;
  const imported = creatable + approvedFromReview;
  return (
    `${sourceRows} source row${sourceRows === 1 ? "" : "s"}: ` +
    `${imported} to import, ${excludedReview} awaiting review, ` +
    `${rejected} rejected` +
    (reconciliation.balanced ? " (reconciled)" : " (does not reconcile)")
  );
}

export interface RetryInput {
  state: CommitState;
  /** Key stored on the import row by the first successful commit, if any. */
  storedKey: string | null;
  /** Key the operator's retry carries. */
  requestKey: string;
}

export interface RetryDecision {
  action: "commit" | "replay" | "refuse";
  reason: string;
}

/**
 * Decides what a repeated commit request means. Same key after a success is a
 * replay of the stored result, never a second insert; a different key against an
 * already-imported row is refused so the operator has to reconcile by hand.
 */
export function decideCommitRetry(input: RetryInput): RetryDecision {
  const key = input.requestKey.trim();
  if (!key) {
    return { action: "refuse", reason: "idempotency key required" };
  }

  if (input.state === "imported") {
    const stored = (input.storedKey ?? "").trim();
    if (stored && stored === key) {
      return {
        action: "replay",
        reason: "already imported with this key; return the stored result",
      };
    }
    return {
      action: "refuse",
      reason: "already imported under a different key; reconcile before retrying",
    };
  }

  if (input.state === "failed") {
    return { action: "commit", reason: "retry after a failed commit" };
  }

  return { action: "commit", reason: "commit has not been attempted yet" };
}
