import {
  assertSyntheticOnly,
  buildPhase3MatrixSummary,
  formatMarkdownReport,
  validateDisposableConfig,
  type QaCaseResult,
} from "./phase3-qa-harness.js";

let failures = 0;

function assert(condition: boolean, label: string) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    failures++;
    console.error(`  ✗ FAIL: ${label}`);
  }
}

function assertThrows(fn: () => void, label: string) {
  try {
    fn();
    failures++;
    console.error(`  ✗ FAIL (did not throw): ${label}`);
  } catch {
    console.log(`  ✓ ${label}`);
  }
}

function main() {
  console.log("\nPhase 3 QA harness unit tests");

  assertSyntheticOnly([
    { label: "teacher", email: "teacher1@synth.mandela.test", phone: "254700990001" },
    { label: "guardian", email: "guardian1@synth.mandela.test", phone: "254700990002" },
  ]);
  console.log("  ✓ synthetic-only check accepts .mandela.test and 25470099xxxx fixtures");

  assertThrows(
    () => assertSyntheticOnly([{ label: "real", email: "parent@gmail.com", phone: "254712345678" }]),
    "stop condition rejects non-synthetic email/phone",
  );

  assertThrows(
    () =>
      validateDisposableConfig({
        nodeEnv: "development",
        useEmbeddedPostgres: true,
        postgresHost: "",
        disposableFlag: "yes",
        schoolSlug: "p3qa1234567890ab",
        controlDb: "mandela_p3qa_control_12345678",
        devPgData: "C:\\temp\\mandela-p3qa-test-12345678",
        devPgPortRaw: "54399",
        devPgPort: 54399,
      }),
    "disposable guard rejects non-test NODE_ENV",
  );

  assertThrows(
    () =>
      validateDisposableConfig({
        nodeEnv: "test",
        useEmbeddedPostgres: true,
        postgresHost: "",
        disposableFlag: "no",
        schoolSlug: "p3qa1234567890ab",
        controlDb: "mandela_p3qa_control_12345678",
        devPgData: "C:\\temp\\mandela-p3qa-test-12345678",
        devPgPortRaw: "54399",
        devPgPort: 54399,
      }),
    "disposable guard rejects missing PHASE3_QA_DISPOSABLE=yes",
  );

  const sample: QaCaseResult[] = [
    {
      id: "P3-TCH-01",
      role: "teacher",
      title: "Mark and correct attendance",
      device: "API/DB synthetic",
      network: "local",
      preconditions: "Assigned G7B",
      steps: ["Mark present", "Correct to late"],
      expected: "Updated mark persisted",
      observed: "Updated mark persisted",
      rowCountsBefore: { attendance: 0 },
      rowCountsAfter: { attendance: 1 },
      auditRefs: [],
      durationMs: 12,
      outcome: "pass",
      limitation: "API/DB only; Android browser check separate",
    },
    {
      id: "P3-PAR-02",
      role: "guardian",
      title: "Live parent message delivery",
      device: "Gated",
      network: "N/A",
      preconditions: "Live provider + consent",
      steps: ["Gated"],
      expected: "Verified delivery",
      observed: "Blocked: no live provider or school consent",
      rowCountsBefore: {},
      rowCountsAfter: {},
      auditRefs: [],
      durationMs: 0,
      outcome: "blocked",
      limitation: "Phase 0/1 gates open",
    },
  ];

  const summary = buildPhase3MatrixSummary(sample);
  assert(summary.pass === 1 && summary.blocked === 1 && summary.fail === 0, "summary counts blocked separately from pass");

  const md = formatMarkdownReport(
    { commit: "8fbbc19", environment: "disposable-pg17", schoolSlug: "p3qa000000000001", executedAt: "2026-11-30T11:10:00Z" },
    sample,
  );
  assert(md.includes("**blocked**") && md.includes("P3-TCH-01"), "markdown report renders outcomes and case IDs");
  assert(md.includes("`8fbbc19`"), "markdown report records the tested commit");

  if (failures) process.exitCode = 1;
  else console.log("All Phase 3 QA harness unit tests passed.");
}

main();
