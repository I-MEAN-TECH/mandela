import path from "node:path";

export type QaOutcome = "pass" | "fail" | "blocked" | "not_in_scope";

export type QaCaseResult = {
  id: string;
  role: "teacher" | "bursar" | "counter" | "principal" | "guardian" | "operator";
  title: string;
  device: string;
  network: string;
  preconditions: string;
  steps: string[];
  expected: string;
  observed: string;
  rowCountsBefore: Record<string, number>;
  rowCountsAfter: Record<string, number>;
  auditRefs: string[];
  durationMs: number;
  outcome: QaOutcome;
  limitation: string;
  defectOwner?: string;
};

export type QaRunMeta = {
  commit: string;
  environment: string;
  schoolSlug: string;
  executedAt: string;
};

export const SYNTHETIC_PREFIX = "SYNTH_";

export function assertSyntheticOnly(records: { label: string; email?: string; phone?: string }[]): void {
  for (const rec of records) {
    if (rec.email && !rec.email.endsWith(".mandela.test")) {
      throw new Error(`STOP CONDITION: non-synthetic email domain detected for ${rec.label}`);
    }
    if (rec.phone && !/^25470099\d{4}$/.test(rec.phone)) {
      throw new Error(`STOP CONDITION: non-synthetic phone pattern detected for ${rec.label}`);
    }
  }
}

export function validateDisposableConfig(env: {
  nodeEnv: string;
  useEmbeddedPostgres: boolean;
  postgresHost: string;
  disposableFlag?: string;
  schoolSlug?: string;
  controlDb: string;
  devPgData: string;
  devPgPortRaw?: string;
  devPgPort: number;
}): void {
  if (env.nodeEnv !== "test" || !env.useEmbeddedPostgres || env.postgresHost !== "") {
    throw new Error("Phase 3 QA requires NODE_ENV=test and embedded local Postgres; refusing shared or hosted databases");
  }
  if (env.disposableFlag !== "yes") {
    throw new Error("Set PHASE3_QA_DISPOSABLE=yes only for a fresh cluster you will delete after this run");
  }
  if (!env.schoolSlug || !/^p3qa[a-z0-9]{12}$/.test(env.schoolSlug)) {
    throw new Error("PHASE3_QA_SCHOOL_SLUG must be a unique p3qa... slug (16 chars) for this disposable run");
  }
  if (!/^mandela_p3qa_control_[a-z0-9_]{8,32}$/.test(env.controlDb)) {
    throw new Error("POSTGRES_CONTROL_DB must be a unique mandela_p3qa_control_... database for this disposable run");
  }
  if (!path.isAbsolute(env.devPgData) || !/^mandela-p3qa-test-[a-z0-9-]{8,32}$/.test(path.basename(env.devPgData))) {
    throw new Error("DEV_PG_DATA must be a unique absolute mandela-p3qa-test-... directory");
  }
  if (!env.devPgPortRaw || !Number.isInteger(env.devPgPort) || env.devPgPort < 1024) {
    throw new Error("Set an explicit unprivileged DEV_PG_PORT for this disposable run");
  }
}

export function buildPhase3MatrixSummary(results: QaCaseResult[]): Record<QaOutcome, number> {
  const summary: Record<QaOutcome, number> = {
    pass: 0,
    fail: 0,
    blocked: 0,
    not_in_scope: 0,
  };
  for (const r of results) {
    summary[r.outcome]++;
  }
  return summary;
}

export function formatMarkdownReport(meta: QaRunMeta, results: QaCaseResult[]): string {
  const summary = buildPhase3MatrixSummary(results);
  const lines: string[] = [
    "# Phase 3 Synthetic Workflow QA Run",
    "",
    `- **Commit:** \`${meta.commit}\``,
    `- **Environment:** ${meta.environment}`,
    `- **Synthetic School Slug:** \`${meta.schoolSlug}\``,
    `- **Executed At:** ${meta.executedAt}`,
    `- **Summary:** pass=${summary.pass}, fail=${summary.fail}, blocked=${summary.blocked}, not_in_scope=${summary.not_in_scope}`,
    "",
    "| ID | Role | Case | Device / Network | Outcome | Audit Refs | Duration | Limitation |",
    "|---|---|---|---|---|---|---|---|",
  ];

  for (const r of results) {
    const audits = r.auditRefs.length ? r.auditRefs.join(", ") : "none";
    lines.push(
      `| ${r.id} | ${r.role} | ${r.title} | ${r.device} / ${r.network} | **${r.outcome}** | ${audits} | ${r.durationMs}ms | ${r.limitation} |`,
    );
  }
  return lines.join("\n");
}
