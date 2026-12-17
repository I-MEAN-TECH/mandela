import fs from "node:fs";
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import type { Request } from "express";
import { config, DEV_PG_PORT, effectivePg, SQL_PATHS, useEmbeddedPostgres } from "../config.js";
import { closeAllPools, getControlPool, getSchoolPool, withRlsSession } from "../db/pool.js";
import { startEmbeddedPostgres, stopEmbeddedPostgres } from "../embedded-postgres.js";
import { applyMigrations, CONTROL_MIGRATIONS } from "../provisioner/migrator.js";
import { provisionSchool } from "../provisioner/provisioner.service.js";
import {
  auditTrail,
  adjustInvoiceItem,
  answerOptionalLevy,
  bulkApplyFeeStructure,
  confirmPayment,
  collectionByClass,
  createPlan,
  createInvoiceItem,
  deleteFeeStructure,
  flushOutboxOp,
  learnerTermStatement,
  listInvoices,
  listDiscounts,
  listFeeStructures,
  listPlans,
  upsertFeeStructure,
  upsertDiscount,
  markAttendance,
  paymentReceipt,
  payrollDashboard,
  recordPayment,
  reversePayment,
  rosterForToday,
} from "../web/queries.js";
import { WebController } from "../web/web.controller.js";
import {
  assertSyntheticOnly,
  buildPhase3MatrixSummary,
  formatMarkdownReport,
  validateDisposableConfig,
  type QaCaseResult,
} from "./phase3-qa-harness.js";

const SCHOOL_SLUG = process.env.PHASE3_QA_SCHOOL_SLUG ?? "";
const DB = SCHOOL_SLUG ? `mandela_${SCHOOL_SLUG}` : "";

function getGitCommit(): string {
  try {
    return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

async function seedSyntheticSchool(dbName: string) {
  const pool = getSchoolPool(dbName);
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const year = await c.query<{ id: number }>(
      `INSERT INTO academic_year (year, starts_on, ends_on, is_current)
       VALUES (2026, '2026-01-01', '2026-12-31', true)
       ON CONFLICT (year) DO UPDATE SET is_current = true RETURNING id`,
    );
    const term = await c.query<{ id: number }>(
      `INSERT INTO term (year_id, label, starts_on, ends_on)
       VALUES ($1, 'Term 3', (date_trunc('year', current_date))::date, (date_trunc('year', current_date) + interval '1 year - 1 day')::date)
       ON CONFLICT (year_id, label) DO UPDATE SET starts_on = EXCLUDED.starts_on, ends_on = EXCLUDED.ends_on RETURNING id`,
      [year.rows[0]!.id],
    );

    const teacher = await c.query<{ id: string }>(
      `INSERT INTO staff (auth_user_id, full_name, email, phone, role, classes)
       VALUES ('p3_teacher_1', 'SYNTH_Teacher_One', 'teacher1@synth.mandela.test', '254700990001', 'teacher', '{G7B}')
       RETURNING id`,
    );
    const bursar = await c.query<{ id: string }>(
      `INSERT INTO staff (auth_user_id, full_name, email, phone, role, classes)
       VALUES ('p3_bursar_1', 'SYNTH_Bursar_One', 'bursar1@synth.mandela.test', '254700990002', 'bursar', '{}')
       RETURNING id`,
    );
    const counter = await c.query<{ id: string }>(
      `INSERT INTO staff (auth_user_id, full_name, email, phone, role, classes)
       VALUES ('p3_counter_1', 'SYNTH_Counter_One', 'counter1@synth.mandela.test', '254700990004', 'counter', '{}')
       RETURNING id`,
    );
    const principal = await c.query<{ id: string }>(
      `INSERT INTO staff (auth_user_id, full_name, email, phone, role, classes)
       VALUES ('p3_principal_1', 'SYNTH_Principal_One', 'principal1@synth.mandela.test', '254700990003', 'principal', '{}')
       RETURNING id`,
    );

    const classG7B = await c.query<{ id: number }>(
      `INSERT INTO class (code, name, level) VALUES ('G7B', 'Grade 7 Blue', 7) RETURNING id`,
    );
    const classG8A = await c.query<{ id: number }>(
      `INSERT INTO class (code, name, level) VALUES ('G8A', 'Grade 8 Amber', 8) RETURNING id`,
    );

    const learnerA = await c.query<{ id: string }>(
      `INSERT INTO learner (admission_no, first_name, last_name, class_id, status)
       VALUES ('SYNTH-001', 'SYNTH_Learner', 'Alpha', $1, 'active') RETURNING id`,
      [classG7B.rows[0]!.id],
    );
    const learnerB = await c.query<{ id: string }>(
      `INSERT INTO learner (admission_no, first_name, last_name, class_id, status)
       VALUES ('SYNTH-002', 'SYNTH_Learner', 'Beta', $1, 'active') RETURNING id`,
      [classG8A.rows[0]!.id],
    );

    const guardianA = await c.query<{ id: string }>(
      `INSERT INTO guardian (auth_user_id, full_name, phone, email, relationship)
       VALUES ('p3_guardian_a', 'SYNTH_Guardian_Alpha', '254700990010', 'guardian.a@synth.mandela.test', 'mother')
       RETURNING id`,
    );
    await c.query(
      `INSERT INTO learner_guardian (learner_id, guardian_id, relationship, is_primary)
       VALUES ($1, $2, 'mother', true)`,
      [learnerA.rows[0]!.id, guardianA.rows[0]!.id],
    );

    await c.query(
      `INSERT INTO fee_item (learner_id, term_id, name, amount, is_optional)
       VALUES ($1, $2, 'Tuition Term 1', 20000, false)`,
      [learnerA.rows[0]!.id, term.rows[0]!.id],
    );

    const range = await c.query<{ month: string; starts: string; ends: string }>(
      `SELECT to_char(current_date, 'YYYY_MM') AS month,
              date_trunc('month', current_date)::date::text AS starts,
              (date_trunc('month', current_date) + interval '1 month')::date::text AS ends`,
    );
    const partition = `attendance_${range.rows[0]!.month}`;
    if (!/^attendance_\d{4}_\d{2}$/.test(partition)) throw new Error("Invalid attendance partition name");
    const partExists = await c.query<{ name: string | null }>("SELECT to_regclass($1)::text AS name", [`public.${partition}`]);
    if (!partExists.rows[0]?.name) {
      await c.query(
        `CREATE TABLE ${partition} PARTITION OF attendance
         FOR VALUES FROM ('${range.rows[0]!.starts}') TO ('${range.rows[0]!.ends}')`,
      );
    }

    await c.query("COMMIT");
    return {
      termId: term.rows[0]!.id,
      classG7BId: classG7B.rows[0]!.id,
      classG8AId: classG8A.rows[0]!.id,
      teacherId: teacher.rows[0]!.id,
      bursarId: bursar.rows[0]!.id,
      counterId: counter.rows[0]!.id,
      principalId: principal.rows[0]!.id,
      learnerAId: learnerA.rows[0]!.id,
      learnerBId: learnerB.rows[0]!.id,
      guardianAId: guardianA.rows[0]!.id,
    };
  } catch (err) {
    await c.query("ROLLBACK");
    throw err;
  } finally {
    c.release();
  }
}

async function countTable(dbName: string, table: string): Promise<number> {
  const r = await getSchoolPool(dbName).query<{ n: string }>(`SELECT count(*)::text AS n FROM ${table}`);
  return Number(r.rows[0]?.n ?? 0);
}

async function main() {
  validateDisposableConfig({
    nodeEnv: config.NODE_ENV,
    useEmbeddedPostgres,
    postgresHost: config.POSTGRES_HOST,
    disposableFlag: process.env.PHASE3_QA_DISPOSABLE,
    schoolSlug: SCHOOL_SLUG,
    controlDb: config.POSTGRES_CONTROL_DB,
    devPgData: config.DEV_PG_DATA,
    devPgPortRaw: process.env.DEV_PG_PORT,
    devPgPort: DEV_PG_PORT,
  });

  assertSyntheticOnly([
    { label: "teacher", email: "teacher1@synth.mandela.test", phone: "254700990001" },
    { label: "bursar", email: "bursar1@synth.mandela.test", phone: "254700990002" },
    { label: "counter", email: "counter1@synth.mandela.test", phone: "254700990004" },
    { label: "principal", email: "principal1@synth.mandela.test", phone: "254700990003" },
    { label: "guardianA", email: "guardian.a@synth.mandela.test", phone: "254700990010" },
  ]);

  const results: QaCaseResult[] = [];
  await startEmbeddedPostgres();

  try {
    const bootstrap = new Pool({
      host: effectivePg.host,
      port: DEV_PG_PORT,
      user: effectivePg.user,
      password: effectivePg.password,
      database: "postgres",
    });
    try {
      await bootstrap.query(fs.readFileSync(SQL_PATHS.clusterRoles, "utf8"));
    } finally {
      await bootstrap.end();
    }

    const control = await getControlPool();
    await applyMigrations(control, CONTROL_MIGRATIONS, config.POSTGRES_CONTROL_DB);
    await provisionSchool({
      name: "SYNTH_Phase3_QA_School",
      slug: SCHOOL_SLUG,
      county: "Nairobi",
      plan: "ubuntu",
      tier: "standard",
      admin: {
        name: "SYNTH_Provision_Admin",
        email: "admin@synth.mandela.test",
        phone: "254700990000",
      },
    });

    const f = await seedSyntheticSchool(DB);
    const teacherP = { kind: "staff" as const, userId: f.teacherId, role: "teacher" };
    const bursarP = { kind: "staff" as const, userId: f.bursarId, role: "bursar" };
    const counterP = { kind: "staff" as const, userId: f.counterId, role: "counter" };
    const principalP = { kind: "staff" as const, userId: f.principalId, role: "principal" };

    // P3-TCH-01: Teacher marks and corrects attendance
    {
      const t0 = Date.now();
      const beforeAtt = await countTable(DB, "attendance");
      const rosterBefore = await rosterForToday(DB, teacherP, f.classG7BId);
      await markAttendance(DB, teacherP, [{ learnerId: f.learnerAId, mark: "absent" }]);
      await markAttendance(DB, teacherP, [{ learnerId: f.learnerAId, mark: "late" }]);
      const rosterAfter = await rosterForToday(DB, teacherP, f.classG7BId);
      const afterAtt = await countTable(DB, "attendance");
      const ok = rosterBefore.length === 1 && rosterBefore[0]?.mark === null && rosterAfter[0]?.mark === "late" && afterAtt === beforeAtt + 1;
      results.push({
        id: "P3-TCH-01",
        role: "teacher",
        title: "Mark and correct assigned-class attendance",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "Teacher assigned to G7B; learner A unmarked",
        steps: ["Read today roster", "Mark absent", "Correct to late", "Re-read roster"],
        expected: "Single attendance row updated to late without duplicate row",
        observed: `mark=${rosterAfter[0]?.mark ?? "null"}, rows=${afterAtt}`,
        rowCountsBefore: { attendance: beforeAtt },
        rowCountsAfter: { attendance: afterAtt },
        auditRefs: [],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        limitation: "API/DB only; Android browser UI and keyboard-only checks remain separate",
      });
    }

    // P3-TCH-02: Wrong-class denial
    {
      const t0 = Date.now();
      const beforeAtt = await countTable(DB, "attendance");
      const unassignedRoster = await rosterForToday(DB, teacherP, f.classG8AId);
      let writeDenied = false;
      try {
        await markAttendance(DB, teacherP, [{ learnerId: f.learnerBId, mark: "present" }]);
      } catch {
        writeDenied = true;
      }
      const afterAtt = await countTable(DB, "attendance");
      const ok = unassignedRoster.length === 0 && writeDenied && afterAtt === beforeAtt;
      results.push({
        id: "P3-TCH-02",
        role: "teacher",
        title: "Unassigned class read/write denial",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "Teacher assigned only to G7B; learner B in G8A",
        steps: ["Read G8A roster", "Attempt markAttendance on learner B"],
        expected: "0 rows returned on read and RLS denies write",
        observed: `unassignedRows=${unassignedRoster.length}, writeDenied=${writeDenied}`,
        rowCountsBefore: { attendance: beforeAtt },
        rowCountsAfter: { attendance: afterAtt },
        auditRefs: [],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        limitation: "STOP CONDITION verified: zero cross-class leakage",
      });
    }

    // P3-TCH-03: Offline replay, duplicate idempotency, empty-marks refusal
    {
      const t0 = Date.now();
      const clientId = randomUUID();
      const r1 = await flushOutboxOp(DB, teacherP, {
        clientId,
        op: "attendance.mark",
        payload: { marks: [{ learnerId: f.learnerAId, mark: "present" }] },
      });
      const r2 = await flushOutboxOp(DB, teacherP, {
        clientId,
        op: "attendance.mark",
        payload: { marks: [{ learnerId: f.learnerAId, mark: "present" }] },
      });
      const rEmpty = await flushOutboxOp(DB, teacherP, {
        clientId: randomUUID(),
        op: "attendance.mark",
        payload: { marks: [] },
      });
      const ok = r1.state === "applied" && r2.state === "duplicate" && rEmpty.state === "rejected" && rEmpty.note === "empty marks payload";
      results.push({
        id: "P3-TCH-03",
        role: "teacher",
        title: "Offline outbox replay, duplicate idempotency, empty-marks refusal",
        device: "API/DB synthetic",
        network: "simulated-replay",
        preconditions: "Teacher session with outbox clientId",
        steps: ["Flush attendance.mark", "Replay same clientId", "Flush empty marks"],
        expected: "applied -> duplicate -> rejected(empty marks payload)",
        observed: `${r1.state} -> ${r2.state} -> ${rEmpty.state}(${rEmpty.note ?? ""})`,
        rowCountsBefore: {},
        rowCountsAfter: {},
        auditRefs: ["offline.flush"],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        limitation: "Browser network-abort retry requires web UI harness",
      });
    }

    // P3-BUR-01: Record payment, receipt, correction, statement reconciliation
    {
      const t0 = Date.now();
      const beforePay = await countTable(DB, "payments");
      const rec = await recordPayment(DB, bursarP, {
        learnerId: f.learnerAId,
        amountCents: 10000,
        method: "mpesa",
        reference: "SYNTHMPESA01",
        details: { mpesa_code: "SYNTHMPESA01", mpesa_phone: "254700990010" },
      });
      const receipt = await paymentReceipt(DB, bursarP, rec.receipt_no);
      const reversed = await reversePayment(DB, bursarP, { paymentId: rec.id, reason: "Synthetic correction test" });
      const corrected = await recordPayment(DB, bursarP, {
        learnerId: f.learnerAId,
        amountCents: 12000,
        method: "mpesa",
        reference: "SYNTHMPESA01-CORRECTED",
        details: { mpesa_code: "SYNTHMPESA02", mpesa_phone: "254700990010" },
      });
      const receiptAfterReverse = await paymentReceipt(DB, bursarP, rec.receipt_no);
      const stmt = await learnerTermStatement(DB, { userId: f.bursarId, role: "bursar" }, f.learnerAId, f.termId);
      const byClass = await collectionByClass(DB, bursarP);
      const invoices = await listInvoices(DB, bursarP);
      const grade7 = byClass.find((row) => row.class === "Grade 7 Blue");
      const invoice = invoices.rows.find((row) => row.learner_id === f.learnerAId);
      await upsertFeeStructure(DB, bursarP, {
        name: "SYNTH-FEE-REVISION", classId: f.classG8AId, amountCents: 10000, isOptional: false,
      });
      const feeBefore = await getSchoolPool(DB).query<{ id: number }>(
        `SELECT id FROM fee_structure WHERE name = 'SYNTH-FEE-REVISION' AND class_id = $1`, [f.classG8AId],
      );
      const feeId = String(feeBefore.rows[0]!.id);
      const firstFeeApply = await bulkApplyFeeStructure(DB, bursarP, { structureId: feeId });
      const issuedFeeBefore = await getSchoolPool(DB).query<{ name: string; amount: string }>(
        `SELECT name, amount::text FROM fee_item WHERE learner_id = $1 AND structure_id = $2`, [f.learnerBId, feeId],
      );
      const unauthorizedRequest = {
        headers: { host: `${SCHOOL_SLUG}.${config.SCHOOL_HOST_ROOT}` },
        mandelaPrincipal: Promise.resolve(teacherP),
      } as unknown as Request;
      const unauthorizedEdit = await new WebController().upsertFeeStructure(unauthorizedRequest, {
        id: feeId, name: "SYNTH-UNAUTHORIZED-EDIT", classId: f.classG8AId, amountCents: 1, isOptional: false,
      });
      const unauthorizedDenied = "ok" in unauthorizedEdit && unauthorizedEdit.ok === false;
      const afterUnauthorizedEdit = await getSchoolPool(DB).query<{ name: string; amount: string }>(
        `SELECT name, amount::text FROM fee_structure WHERE id = $1`, [feeId],
      );
      await upsertFeeStructure(DB, bursarP, {
        id: feeId, name: "SYNTH-FEE-REVISED", classId: f.classG8AId, amountCents: 15000, isOptional: false,
      });
      const feeAfter = await getSchoolPool(DB).query<{ id: number; name: string; amount: string }>(
        `SELECT id, name, amount::text FROM fee_structure WHERE id = $1`, [feeId],
      );
      const replayFeeApply = await bulkApplyFeeStructure(DB, bursarP, { structureId: feeId });
      const activeDelete = await deleteFeeStructure(DB, bursarP, feeId);
      const lateLearner = await getSchoolPool(DB).query<{ id: string }>(
        `INSERT INTO learner (admission_no, first_name, last_name, class_id, status)
         VALUES ('SYNTH-004', 'SYNTH_Learner', 'LateJoiner', $1, 'active') RETURNING id::text`, [f.classG8AId],
      );
      const lateApply = await bulkApplyFeeStructure(DB, bursarP, { structureId: feeId });
      const finalFeeApply = await bulkApplyFeeStructure(DB, bursarP, { structureId: feeId });
      const revisedFeeItems = await getSchoolPool(DB).query<{ learner_id: string; name: string; amount: string }>(
        `SELECT learner_id::text, name, amount::text FROM fee_item WHERE structure_id = $1 ORDER BY learner_id`, [feeId],
      );
      const feeAudit = await getSchoolPool(DB).query<{
        actor_id: string; before: { name?: string } | null; after: { name?: string; amountCents?: number };
      }>(
        `SELECT actor_id::text, before, after FROM audit_log
         WHERE action = 'fee.structure.update' AND entity_id = $1 ORDER BY at DESC LIMIT 1`, [feeId],
      );
      const existingFeeItem = revisedFeeItems.rows.find((row) => row.learner_id === f.learnerBId);
      const lateFeeItem = revisedFeeItems.rows.find((row) => row.learner_id === lateLearner.rows[0]!.id);
      const feeRevisionOk = firstFeeApply.applied === 1
        && unauthorizedDenied
        && afterUnauthorizedEdit.rows[0]?.name === "SYNTH-FEE-REVISION"
        && afterUnauthorizedEdit.rows[0]?.amount === "10000"
        && issuedFeeBefore.rows[0]?.name === "SYNTH-FEE-REVISION"
        && issuedFeeBefore.rows[0]?.amount === "10000"
        && feeAfter.rows[0]?.name === "SYNTH-FEE-REVISED"
        && feeAfter.rows[0]?.amount === "15000"
        && feeAudit.rows[0]?.before?.name === "SYNTH-FEE-REVISION"
        && feeAudit.rows[0]?.after?.name === "SYNTH-FEE-REVISED"
        && feeAudit.rows[0]?.after?.amountCents === 15000
        && feeAudit.rows[0]?.actor_id === f.bursarId
        && replayFeeApply.applied === 0
        && !activeDelete.ok
        && lateApply.applied === 1
        && finalFeeApply.applied === 0
        && revisedFeeItems.rowCount === 2
        && existingFeeItem?.name === "SYNTH-FEE-REVISION"
        && existingFeeItem.amount === "10000"
        && lateFeeItem?.name === "SYNTH-FEE-REVISED"
        && lateFeeItem.amount === "15000";
      const manualItem = await createInvoiceItem(DB, bursarP, {
        learnerId: f.learnerBId, name: "SYNTH-UNPAID-ADJUSTMENT", amountCents: 5000,
      });
      const manualAdjustment = manualItem.ok
        ? await adjustInvoiceItem(DB, bursarP, {
            feeItemId: manualItem.id,
            name: "SYNTH-UNPAID-WAIVED",
            amountCents: 0,
            reason: "Synthetic fee waiver regression",
          })
        : { ok: false as const, error: manualItem.error };
      const manualItemAfter = manualItem.ok ? await getSchoolPool(DB).query<{ name: string; amount: string }>(
        `SELECT name, amount::text FROM fee_item WHERE id = $1`, [manualItem.id],
      ) : { rows: [] as { name: string; amount: string }[] };
      const manualAudit = manualItem.ok ? await getSchoolPool(DB).query<{ before: { amount?: string } | null; after: { amountCents?: number } }>(
        `SELECT before, after FROM audit_log WHERE action = 'invoice.item.adjust' AND entity_id = $1 ORDER BY at DESC LIMIT 1`, [manualItem.id],
      ) : { rows: [] as { before: { amount?: string } | null; after: { amountCents?: number } }[] };
      const itemAdjustmentOk = manualAdjustment.ok && manualItemAfter.rows[0]?.name === "SYNTH-UNPAID-WAIVED"
        && manualItemAfter.rows[0]?.amount === "0"
        && manualAudit.rows[0]?.before?.amount === "5000"
        && manualAudit.rows[0]?.after?.amountCents === 0;
      await upsertFeeStructure(DB, bursarP, {
        name: "SYNTH-OPTIONAL-LEVY", classId: f.classG7BId, amountCents: 5000, isOptional: true,
      });
      const optionalStructure = await getSchoolPool(DB).query<{ id: number }>(
        `SELECT id FROM fee_structure WHERE name = 'SYNTH-OPTIONAL-LEVY' AND class_id = $1`, [f.classG7BId],
      );
      const consentResult = await answerOptionalLevy(DB, bursarP, {
        structureId: optionalStructure.rows[0]!.id, learnerId: f.learnerAId, choice: "granted",
      });
      const linkedLevy = await getSchoolPool(DB).query<{ consent_id: string | null; choice: string | null }>(
        `SELECT fi.consent_id::text, c.choice::text FROM fee_item fi
         LEFT JOIN consent c ON c.id = fi.consent_id
         WHERE fi.learner_id = $1 AND fi.structure_id = $2`,
        [f.learnerAId, optionalStructure.rows[0]!.id],
      );
      const afterConsentInvoice = await listInvoices(DB, bursarP);
      const consentOk = consentResult.ok === true && Boolean(linkedLevy.rows[0]?.consent_id)
        && linkedLevy.rows[0]?.choice === "granted"
        && afterConsentInvoice.rows.find((row) => row.learner_id === f.learnerAId)?.billed_cents === "25000";
      await createPlan(DB, bursarP, {
        learnerId: f.learnerAId,
        name: "SYNTH-THREE-PARTS",
        parts: [
          { label: "Part 1", dueOn: "2026-12-05", amountCents: 6000 },
          { label: "Part 2", dueOn: "2026-12-12", amountCents: 6000 },
          { label: "Part 3", dueOn: "2026-12-20", amountCents: 8000 },
        ],
      });
      const plans = await listPlans(DB, bursarP);
      const plan = plans.find((row) => row.learner === "SYNTH_Learner Alpha");
      const instalmentOk = plan?.parts === 3 && plan.paid_cents === "12000" && plan.next_due === "2026-12-20";
      const sibling = await getSchoolPool(DB).query<{ id: string }>(
        `INSERT INTO learner (admission_no, first_name, last_name, class_id, status)
         VALUES ('SYNTH-003', 'SYNTH_Learner', 'Sibling', $1, 'active') RETURNING id::text`,
        [f.classG7BId],
      );
      await getSchoolPool(DB).query(
        `INSERT INTO learner_guardian (learner_id, guardian_id, relationship, is_primary)
         VALUES ($1, $2, 'mother', true)`,
        [sibling.rows[0]!.id, f.guardianAId],
      );
      await upsertDiscount(DB, bursarP, {
        name: "SYNTH-SECOND-CHILD", classId: f.classG7BId, appliesFrom: 2, percentOff: 20, active: true,
      });
      const discountFee = await upsertFeeStructure(DB, bursarP, {
        name: "SYNTH-SIBLING-FEE", classId: f.classG7BId, amountCents: 10000, isOptional: false,
      });
      const discountApplied = await bulkApplyFeeStructure(DB, bursarP, { structureId: discountFee.id });
      const discountRows = await getSchoolPool(DB).query<{ learner_id: string; amount: string }>(
        `SELECT learner_id::text, amount::text FROM fee_item WHERE structure_id = $1`, [discountFee.id],
      );
      const siblingFee = discountRows.rows.find((row) => row.learner_id === sibling.rows[0]!.id);
      const firstSiblingFee = discountRows.rows.find((row) => row.learner_id === f.learnerAId);
      const discountOk = discountApplied.applied === 2 && siblingFee?.amount === "8000" && firstSiblingFee?.amount === "10000";
      const financeStructures = await listFeeStructures(DB, bursarP);
      const changedStructure = financeStructures.rows.find((row) => row.id === feeId);
      const auditClient = await getSchoolPool(DB).connect();
      let financeAuditVisible = false;
      try {
        await auditClient.query("SET ROLE mandela_app");
        const visible = await withRlsSession(auditClient, { userId: f.bursarId, role: "bursar" }, async (c) =>
          c.query<{ action: string; entity: string }>(`SELECT action, entity FROM audit_log`),
        );
        financeAuditVisible = visible.rows.some((row) => row.action === "invoice.item.adjust")
          && visible.rows.every((row) => [
            "fee_structure", "fee_item", "payments", "consent", "instalment_plan", "instalment",
            "petty_cash", "pc_budget", "purchase_request", "supplier", "rails_match",
          ].includes(row.entity));
      } finally {
        await auditClient.query("RESET ROLE").catch(() => undefined);
        auditClient.release();
      }
      const feeHistoryVisible = Boolean(
        changedStructure?.last_changed_at
        && changedStructure.last_changed_by === "SYNTH_Bursar_One"
        && changedStructure.last_changed_account === "bursar1@synth.mandela.test",
      );
      const afterPay = await countTable(DB, "payments");
      const stmtOk = !("error" in stmt) && stmt.billed_cents === 20000 && stmt.paid_cents === 12000 && stmt.balance_cents === 8000;
      const summaryOk = grade7?.billed_cents === "20000" && grade7.paid_cents === "12000"
        && invoice?.billed_cents === "20000" && invoice.paid_cents === "12000";
      const reversalOk = reversed.ok && reversed.receiptNo === rec.receipt_no
        && !("error" in receiptAfterReverse) && receiptAfterReverse.state === "reversed"
        && corrected.receipt_no !== rec.receipt_no;
      const ok = !("error" in receipt) && receipt.receipt_no === rec.receipt_no && reversalOk && stmtOk && summaryOk && feeRevisionOk && itemAdjustmentOk && feeHistoryVisible && financeAuditVisible && consentOk && instalmentOk && discountOk && afterPay === beforePay + 2;
      results.push({
        id: "P3-BUR-01",
        role: "bursar",
        title: "Record, reverse and correct receipts; reconcile the statement",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "Learner A billed 20000 cents in Term 1",
        steps: ["Record 10000 cents M-Pesa", "Fetch receipt", "Reverse with a reason", "Record the corrected 12000 cents receipt", "Reconcile statement"],
        expected: "Receipt matches; statement shows billed=20000, paid=12000, balance=8000",
        observed: "error" in stmt ? stmt.error : `statement=${stmt.billed_cents}/${stmt.paid_cents}/${stmt.balance_cents}, reversed=${reversalOk}, class=${grade7?.billed_cents}/${grade7?.paid_cents}, invoice=${invoice?.billed_cents}/${invoice?.paid_cents}, feeRevision=${feeRevisionOk}, feeAdjustment=${itemAdjustmentOk}, feeHistory=${feeHistoryVisible}, bursarFinanceAudit=${financeAuditVisible}, consent=${consentOk}, instalments=${instalmentOk}, siblingDiscount=${discountOk}`,
        rowCountsBefore: { payments: beforePay },
        rowCountsAfter: { payments: afterPay },
        auditRefs: ["payment.record", "payment.reverse", "payment.record"],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        limitation: "No live M-Pesa rail; bursar UI retry/uncertain-response remains browser-gated",
      });
    }

    // P3-FIN-02: Follow one revised fee through receipts, invoice, statement and class totals.
    {
      const t0 = Date.now();
      const pool = getSchoolPool(DB);
      const issued = await pool.query<{ name: string; amount: string }>(
        `SELECT fi.name, fi.amount::text FROM fee_item fi
         JOIN fee_structure fs ON fs.id = fi.structure_id
         WHERE fi.learner_id = $1 AND fi.term_id = $2 AND fs.name = 'SYNTH-FEE-REVISED'`,
        [f.learnerBId, f.termId],
      );
      const original = await recordPayment(DB, bursarP, {
        learnerId: f.learnerBId,
        amountCents: 4000,
        method: "cash",
        reference: "SYNTH-FIN02-INITIAL",
      });
      const reverse = await reversePayment(DB, bursarP, {
        paymentId: original.id,
        reason: "Synthetic fee reconciliation correction",
      });
      const corrected = await recordPayment(DB, bursarP, {
        learnerId: f.learnerBId,
        amountCents: 6000,
        method: "cash",
        reference: "SYNTH-FIN02-CORRECTED",
      });
      const originalReceipt = await paymentReceipt(DB, bursarP, original.receipt_no);
      const correctedReceipt = await paymentReceipt(DB, bursarP, corrected.receipt_no);
      const statement = await learnerTermStatement(DB, bursarP, f.learnerBId, f.termId);
      const invoices = await listInvoices(DB, bursarP, f.termId);
      const invoice = invoices.rows.find((row) => row.learner_id === f.learnerBId);
      const classTotals = await collectionByClass(DB, bursarP);
      const grade8 = classTotals.find((row) => row.class === "Grade 8 Amber");
      const reverseAudit = await pool.query<{ reason: string | null }>(
        `SELECT after->>'reason' AS reason FROM audit_log
         WHERE action = 'payment.reverse' AND entity = 'payments' AND entity_id = $1
         ORDER BY at DESC LIMIT 1`, [original.id],
      );
      const issuedUnchanged = issued.rows[0]?.name === "SYNTH-FEE-REVISION" && issued.rows[0]?.amount === "10000";
      const receiptsOk = !("error" in originalReceipt) && originalReceipt.state === "reversed"
        && !("error" in correctedReceipt) && correctedReceipt.state === "confirmed" && correctedReceipt.amount === "6000";
      const statementOk = !("error" in statement)
        && statement.billed_cents === 10000 && statement.paid_cents === 6000 && statement.balance_cents === 4000
        && statement.payments.length === 1 && statement.payments[0]?.receipt_no === corrected.receipt_no
        && statement.items.reduce((sum, item) => sum + item.billed_cents, 0) === 10000;
      const invoiceOk = invoice?.billed_cents === "10000" && invoice.paid_cents === "6000" && invoice.balance_cents === "4000";
      const classOk = grade8?.billed_cents === "25000" && grade8.paid_cents === "6000";
      const auditOk = reverseAudit.rows[0]?.reason === "Synthetic fee reconciliation correction";
      const ok = issuedUnchanged && receiptsOk && statementOk && invoiceOk && classOk && auditOk && reverse.ok;
      results.push({
        id: "P3-FIN-02",
        role: "bursar",
        title: "Reconcile revised fee, corrected receipt, invoice and class totals",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "Learner B has the originally issued 10000-cent fee after its active class rule was revised",
        steps: ["Record a 4000-cent receipt", "Reverse it with a reason", "Record the corrected 6000-cent receipt", "Compare receipt states, term statement, invoice list and class collection totals"],
        expected: "Issued bill remains 10000; only the confirmed 6000 receipt appears; balance is 4000; class totals include both billed learners and exclude the reversal",
        observed: `issued=${issued.rows[0]?.name}/${issued.rows[0]?.amount}; statement=${"error" in statement ? statement.error : `${statement.billed_cents}/${statement.paid_cents}/${statement.balance_cents}`}; invoice=${invoice?.billed_cents}/${invoice?.paid_cents}/${invoice?.balance_cents}; G8=${grade8?.billed_cents}/${grade8?.paid_cents}; receipts=${receiptsOk}; reversalReason=${auditOk}`,
        rowCountsBefore: {},
        rowCountsAfter: {},
        auditRefs: ["payment.record", "payment.reverse", "payment.record"],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        limitation: "Synthetic API/DB evidence only; payment UI retry and school-signed allocation policy remain open",
      });
    }

    // P3-FIN-03: Allocated cents are not counted again in the statement pool.
    {
      const t0 = Date.now();
      const pool = getSchoolPool(DB);
      const beforeClass = await collectionByClass(DB, bursarP);
      const learner = await pool.query<{ id: string }>(
        `INSERT INTO learner (admission_no, first_name, last_name, class_id, status)
         VALUES ('SYNTH-ALLOC-001', 'SYNTH_Learner', 'Allocation', $1, 'active') RETURNING id::text`,
        [f.classG7BId],
      );
      const fee = await pool.query<{ id: string }>(
        `INSERT INTO fee_item (learner_id, term_id, name, amount, is_optional, source)
         VALUES ($1, $2, 'SYNTH-ALLOC-FEE', 20000, false, 'manual') RETURNING id::text`,
        [learner.rows[0]!.id, f.termId],
      );
      const payment = await recordPayment(DB, bursarP, {
        learnerId: learner.rows[0]!.id,
        amountCents: 12000,
        method: "cash",
        reference: "SYNTH-ALLOC-RECEIPT",
      });
      const allocationsClient = await pool.connect();
      try {
        await allocationsClient.query("SET ROLE mandela_app");
        await withRlsSession(allocationsClient, { userId: f.bursarId, role: "bursar" }, async (c) =>
          c.query(
            `INSERT INTO payment_allocation (payment_id, fee_item_id, amount)
             VALUES ($1, $2, 7000)`, [payment.id, fee.rows[0]!.id],
          ),
        );
      } finally {
        await allocationsClient.query("RESET ROLE").catch(() => undefined);
        allocationsClient.release();
      }
      const statement = await learnerTermStatement(DB, bursarP, learner.rows[0]!.id, f.termId);
      const invoices = await listInvoices(DB, bursarP, f.termId);
      const invoice = invoices.rows.find((row) => row.learner_id === learner.rows[0]!.id);
      const afterClass = await collectionByClass(DB, bursarP);
      const beforeGrade7 = beforeClass.find((row) => row.class === "Grade 7 Blue");
      const afterGrade7 = afterClass.find((row) => row.class === "Grade 7 Blue");
      const statementOk = !("error" in statement)
        && statement.billed_cents === 20000 && statement.paid_cents === 12000 && statement.balance_cents === 8000
        && statement.credit_cents === 0 && statement.items[0]?.paid_cents === 12000;
      const invoiceOk = invoice?.billed_cents === "20000" && invoice.paid_cents === "12000" && invoice.balance_cents === "8000";
      const classOk = Number(afterGrade7?.billed_cents) - Number(beforeGrade7?.billed_cents) === 20000
        && Number(afterGrade7?.paid_cents) - Number(beforeGrade7?.paid_cents) === 12000;
      const ok = statementOk && invoiceOk && classOk;
      results.push({
        id: "P3-FIN-03",
        role: "bursar",
        title: "Do not count allocated receipt cents twice",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "New synthetic learner has one 20000-cent fee and no receipts",
        steps: ["Record 12000 cents", "Allocate 7000 cents directly to the fee", "Compare statement, invoice, and class collection"],
        expected: "Every surface shows 12000 paid and 8000 outstanding; statement has no artificial credit",
        observed: `statement=${"error" in statement ? statement.error : `${statement.billed_cents}/${statement.paid_cents}/${statement.balance_cents}/credit-${statement.credit_cents}`}; invoice=${invoice?.billed_cents}/${invoice?.paid_cents}/${invoice?.balance_cents}; G7 billedDelta=${Number(afterGrade7?.billed_cents) - Number(beforeGrade7?.billed_cents)} paidDelta=${Number(afterGrade7?.paid_cents) - Number(beforeGrade7?.paid_cents)}`,
        rowCountsBefore: {},
        rowCountsAfter: {},
        auditRefs: ["payment.record"],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        limitation: "Synthetic API/RLS evidence only; cross-term allocation policy and browser reconciliation remain open",
      });
    }

    // P3-FIN-04: Identical retries (including a concurrent retry) issue one receipt.
    {
      const t0 = Date.now();
      const requestKey = randomUUID();
      const request = {
        learnerId: f.learnerAId,
        amountCents: 1800,
        method: "cash",
        reference: "SYNTH-IDEMPOTENCY-REF",
        idempotencyKey: requestKey,
      };
      const recordWithKey = recordPayment as unknown as (
        dbName: string,
        principal: Parameters<typeof recordPayment>[1],
        input: Parameters<typeof recordPayment>[2] & { idempotencyKey: string },
      ) => Promise<{ id: string; receipt_no: string }>;
      const [concurrentFirst, concurrentRetry] = await Promise.all([
        recordWithKey(DB, counterP, request),
        recordWithKey(DB, counterP, request),
      ]);
      const sequentialRetry = await recordWithKey(DB, counterP, request);
      let conflictingPayloadRefused = false;
      try {
        await recordWithKey(DB, counterP, { ...request, amountCents: 1900 });
      } catch {
        conflictingPayloadRefused = true;
      }
      let differentActorRefused = false;
      try {
        await recordWithKey(DB, bursarP, request);
      } catch {
        differentActorRefused = true;
      }
      const pool = getSchoolPool(DB);
      const rows = await pool.query<{ count: string; receipts: string[] }>(
        `SELECT COUNT(*)::text AS count, array_agg(receipt_no ORDER BY receipt_no) AS receipts
         FROM payments WHERE reference = 'SYNTH-IDEMPOTENCY-REF'`,
      );
      const audits = await pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM audit_log
         WHERE action = 'payment.record' AND entity = 'payments'
           AND entity_id = (SELECT id::text FROM payments WHERE reference = 'SYNTH-IDEMPOTENCY-REF' LIMIT 1)`,
      );
      const sameReceipt = concurrentFirst.id === concurrentRetry.id
        && concurrentFirst.receipt_no === concurrentRetry.receipt_no
        && sequentialRetry.id === concurrentFirst.id
        && sequentialRetry.receipt_no === concurrentFirst.receipt_no;
      const ok = sameReceipt && conflictingPayloadRefused && differentActorRefused
        && rows.rows[0]?.count === "1" && rows.rows[0]?.receipts?.length === 1
        && audits.rows[0]?.count === "1";
      results.push({
        id: "P3-FIN-04",
        role: "counter",
        title: "Make payment retries idempotent",
        device: "API/DB synthetic",
        network: "simulated-concurrent-retry",
        preconditions: "Bursar session with a fresh synthetic payment request key",
        steps: ["Submit the same request concurrently twice", "Replay the request after the response boundary", "Reuse the key with a different amount", "Reuse the key as a different staff account", "Check payment and audit row counts"],
        expected: "Identical retries return one receipt; conflicting payload and actor reuse are refused; one payment and one audit row exist",
        observed: `sameReceipt=${sameReceipt}; conflictRefused=${conflictingPayloadRefused}; actorReuseRefused=${differentActorRefused}; payments=${rows.rows[0]?.count}; audits=${audits.rows[0]?.count}`,
        rowCountsBefore: {},
        rowCountsAfter: {},
        auditRefs: ["payment.record"],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        limitation: "Synthetic API/DB evidence only; browser persistence across a full browser restart is separate",
      });
    }

    // P3-FIN-05: A guardian may read their allocation but cannot rewrite it.
    {
      const t0 = Date.now();
      const pool = getSchoolPool(DB);
      const feeItems = await pool.query<{ id: string; name: string }>(
        `INSERT INTO fee_item (learner_id, term_id, name, amount, is_optional, source)
         VALUES ($1, $2, 'SYNTH-ALLOC-STAFF', 700, false, 'manual'),
                ($1, $2, 'SYNTH-ALLOC-GUARDIAN', 300, false, 'manual')
         RETURNING id::text, name`,
        [f.learnerAId, f.termId],
      );
      const payment = await recordPayment(DB, bursarP, {
        learnerId: f.learnerAId, amountCents: 1000, method: "cash", reference: "SYNTH-ALLOC-RLS",
      });
      const bursarClient = await pool.connect();
      let allocated = false;
      try {
        await withRlsSession(bursarClient, { userId: f.bursarId, role: "bursar" }, async (c) => {
          await c.query(
            `INSERT INTO payment_allocation (payment_id, fee_item_id, amount) VALUES ($1, $2, 700)`,
            [payment.id, feeItems.rows.find((item) => item.name === "SYNTH-ALLOC-STAFF")!.id],
          );
        });
        allocated = true;
      } finally {
        bursarClient.release();
      }
      const client = await pool.connect();
      let guardianReadCount = 0;
      let guardianWriteDenied = false;
      try {
        await withRlsSession(client, { userId: f.guardianAId, role: "guardian", guardianId: f.guardianAId }, async (c) => {
          const visible = await c.query<{ count: string }>(
            `SELECT COUNT(*)::text AS count FROM payment_allocation WHERE payment_id = $1`, [payment.id],
          );
          guardianReadCount = Number(visible.rows[0]?.count ?? 0);
          try {
            await c.query(
              `INSERT INTO payment_allocation (payment_id, fee_item_id, amount) VALUES ($1, $2, 300)`,
              [payment.id, feeItems.rows.find((item) => item.name === "SYNTH-ALLOC-GUARDIAN")!.id],
            );
          } catch {
            guardianWriteDenied = true;
            throw new Error("expected guardian allocation denial");
          }
        });
      } catch (error) {
        if (!(error instanceof Error) || error.message !== "expected guardian allocation denial") throw error;
      } finally {
        client.release();
      }
      const count = await pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM payment_allocation WHERE payment_id = $1`, [payment.id],
      );
      const ok = allocated && guardianReadCount === 1 && guardianWriteDenied && count.rows[0]?.count === "1";
      results.push({
        id: "P3-FIN-05",
        role: "guardian",
        title: "Guardian payment-allocation write denial",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "Guardian linked to learner; bursar allocated a synthetic receipt to one fee item",
        steps: ["Allocate 700 cents as bursar", "Read the allocation as linked guardian", "Attempt to allocate another 300 cents as guardian", "Check allocation row count"],
        expected: "Guardian sees the existing allocation but cannot add a financial allocation; one row remains",
        observed: `bursarAllocated=${allocated}; guardianVisible=${guardianReadCount}; guardianWriteDenied=${guardianWriteDenied}; allocationRows=${count.rows[0]?.count}`,
        rowCountsBefore: {},
        rowCountsAfter: { paymentAllocations: Number(count.rows[0]?.count ?? 0) },
        auditRefs: [],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        defectOwner: ok ? undefined : "main-api (payment allocation RLS)",
        limitation: "Synthetic RLS test only; no real payment data or school allocation policy was changed",
      });
    }

    // P3-FIN-06: A later-dated receipt allocated to a prior-term bill remains visible and reconciled.
    {
      const t0 = Date.now();
      const pool = getSchoolPool(DB);
      const learner = await pool.query<{ id: string }>(
        `INSERT INTO learner (admission_no, first_name, last_name, class_id, status)
         VALUES ('SYNTH-XTERM-001', 'SYNTH_Term', 'Learner', $1, 'active') RETURNING id::text`,
        [f.classG7BId],
      );
      const learnerId = learner.rows[0]!.id;
      const fee = await pool.query<{ id: string }>(
        `INSERT INTO fee_item (learner_id, term_id, name, amount, is_optional, source)
         VALUES ($1, $2, 'SYNTH-PRIOR-TERM-FEE', 10000, false, 'manual') RETURNING id::text`,
        [learnerId, f.termId],
      );
      const receipt = await recordPayment(DB, bursarP, {
        learnerId, amountCents: 6000, method: "cash", reference: "SYNTH-XTERM-RECEIPT",
        paidAt: "2027-01-15T09:00:00.000Z", idempotencyKey: randomUUID(),
      });
      await pool.query(
        `INSERT INTO payment_allocation (payment_id, fee_item_id, amount) VALUES ($1, $2, 6000)`,
        [receipt.id, fee.rows[0]!.id],
      );
      const invoices = await listInvoices(DB, bursarP, f.termId);
      const invoice = invoices.rows.find((row) => row.learner_id === learnerId);
      const statement = await learnerTermStatement(
        DB, { userId: f.bursarId, role: "bursar" }, learnerId, f.termId,
      );
      const statementOk = !("error" in statement)
        && statement.billed_cents === 10000
        && statement.paid_cents === 6000
        && statement.balance_cents === 4000
        && statement.payments.some((row) => row.receipt_no === receipt.receipt_no
          && Number(row.amount_cents) === 6000 && row.allocated_to_term_cents === 6000);
      const invoiceOk = invoice?.billed_cents === "10000"
        && invoice.paid_cents === "6000"
        && invoice.balance_cents === "4000";
      const ok = invoiceOk && statementOk;
      results.push({
        id: "P3-FIN-06",
        role: "bursar",
        title: "Reconcile a later receipt allocated to a prior term",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "Synthetic learner has one 10000-cent fee in the current term; receipt is dated next year",
        steps: ["Record a 6000-cent receipt dated in the following year", "Allocate it to the current-term fee", "Compare invoice and statement totals and receipt history"],
        expected: "Invoice and statement show 6000 paid and 4000 balance; the later-dated receipt remains visible in statement history",
        observed: `invoice=${invoice?.billed_cents}/${invoice?.paid_cents}/${invoice?.balance_cents}; statement=${"error" in statement ? statement.error : `${statement.billed_cents}/${statement.paid_cents}/${statement.balance_cents}; receiptVisible=${statement.payments.some((row) => row.receipt_no === receipt.receipt_no)}`}`,
        rowCountsBefore: {},
        rowCountsAfter: {},
        auditRefs: ["payment.record"],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        defectOwner: ok ? undefined : "main-api (cross-term invoice/statement reconciliation)",
        limitation: "Synthetic one-learner reconciliation only; school accounting allocation policy still needs confirmation",
      });
    }

    // P3-FIN-07: Editing a sibling discount updates and audits the same rule.
    {
      const t0 = Date.now();
      await upsertDiscount(DB, bursarP, {
        name: "SYNTH-DISCOUNT-INITIAL", classId: f.classG7BId,
        appliesFrom: 2, percentOff: 10, active: true,
      });
      const created = (await listDiscounts(DB, bursarP)).find((row) => row.name === "SYNTH-DISCOUNT-INITIAL");
      let updateOk = false;
      if (created) {
        const result = await upsertDiscount(DB, bursarP, {
          id: created.id,
          name: "SYNTH-DISCOUNT-REVISED",
          classId: f.classG8AId,
          appliesFrom: 3,
          percentOff: 15,
          active: true,
        });
        updateOk = result.ok;
      }
      const revised = (await listDiscounts(DB, bursarP)).find((row) => row.id === created?.id);
      const pool = getSchoolPool(DB);
      const rows = created ? await pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM sibling_discount WHERE id = $1`, [created.id],
      ) : { rows: [{ count: "0" }] };
      const audit = created ? await pool.query<{
        before: { name?: string; classId?: number; percentOff?: string } | null;
        after: { name?: string; classId?: number; percentOff?: number } | null;
        actor_id: string;
      }>(
        `SELECT before, after, actor_id::text FROM audit_log
         WHERE action = 'fee.discount.update' AND entity_id = $1 ORDER BY at DESC LIMIT 1`, [created.id],
      ) : { rows: [], rowCount: 0 };
      const ok = Boolean(created && updateOk && revised?.name === "SYNTH-DISCOUNT-REVISED"
        && revised.class_name === "Grade 8 Amber" && revised.applies_from === 3
        && Number(revised.percent_off) === 15 && rows.rows[0]?.count === "1"
        && audit.rows[0]?.before?.name === "SYNTH-DISCOUNT-INITIAL"
        && audit.rows[0]?.after?.name === "SYNTH-DISCOUNT-REVISED"
        && audit.rows[0]?.after?.percentOff === 15 && audit.rows[0]?.actor_id === f.bursarId);
      results.push({
        id: "P3-FIN-07",
        role: "bursar",
        title: "Edit sibling discount without duplicating the rule",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "Bursar session and one synthetic discount rule",
        steps: ["Create a class-scoped discount", "Edit its name, class, child threshold and rate", "Compare row identity/count and before/after audit"],
        expected: "The same discount row is updated once and audit identifies the actor and both versions",
        observed: `created=${created?.id ?? "missing"}; updated=${revised?.name ?? "missing"}; rows=${rows.rows[0]?.count}; audit=${audit.rowCount ?? 0}`,
        rowCountsBefore: {},
        rowCountsAfter: { discountRows: Number(rows.rows[0]?.count ?? 0) },
        auditRefs: audit.rowCount ? ["fee.discount.update"] : [],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        defectOwner: ok ? undefined : "main-api (sibling discount update path)",
        limitation: "Synthetic rule only; discount eligibility and application against real school billing remain unverified",
      });
    }

    // P3-FIN-08: The report method mix is complete, selected-term and confirmed-only.
    {
      const t0 = Date.now();
      const totals = (rows: { method: string; amount_cents: string; receipts: number }[], method: string) =>
        rows.find((row) => row.method === method) ?? { method, amount_cents: "0", receipts: 0 };
      const before = await listInvoices(DB, bursarP, f.termId);
      const cashBefore = totals(before.paymentMethods, "cash");
      const bankBefore = totals(before.paymentMethods, "bank");
      await recordPayment(DB, bursarP, {
        learnerId: f.learnerAId, amountCents: 1300, method: "cash", reference: "SYNTH-REPORT-CASH",
      });
      await recordPayment(DB, bursarP, {
        learnerId: f.learnerAId, amountCents: 2400, method: "bank", reference: "SYNTH-REPORT-PENDING",
        details: { slip_no: "SYNTH-REPORT-PENDING" }, state: "pending",
      });
      await recordPayment(DB, bursarP, {
        learnerId: f.learnerAId, amountCents: 3600, method: "cash", reference: "SYNTH-REPORT-OUTSIDE-TERM",
        paidAt: "2027-01-15T09:00:00.000Z", idempotencyKey: randomUUID(),
      });
      const reversed = await recordPayment(DB, bursarP, {
        learnerId: f.learnerAId, amountCents: 4800, method: "cash", reference: "SYNTH-REPORT-REVERSED",
      });
      await reversePayment(DB, bursarP, { paymentId: reversed.id, reason: "Synthetic report exclusion" });
      const after = await listInvoices(DB, bursarP, f.termId);
      const cashAfter = totals(after.paymentMethods, "cash");
      const bankAfter = totals(after.paymentMethods, "bank");
      const cashDelta = Number(cashAfter.amount_cents) - Number(cashBefore.amount_cents);
      const cashReceiptDelta = cashAfter.receipts - cashBefore.receipts;
      const bankDelta = Number(bankAfter.amount_cents) - Number(bankBefore.amount_cents);
      const bankReceiptDelta = bankAfter.receipts - bankBefore.receipts;
      const ok = cashDelta === 1300 && cashReceiptDelta === 1 && bankDelta === 0 && bankReceiptDelta === 0;
      results.push({
        id: "P3-FIN-08",
        role: "bursar",
        title: "Report all confirmed receipts by method for selected term",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "Bursar with a selected term and baseline method totals",
        steps: ["Record a same-term confirmed cash receipt", "Record a same-term pending bank slip", "Record a confirmed cash receipt outside the term", "Reverse another same-term receipt", "Compare selected-term method totals"],
        expected: "Only the confirmed same-term cash receipt changes total by 1300 cents and count by one",
        observed: `cashDelta=${cashDelta}; cashReceiptDelta=${cashReceiptDelta}; bankDelta=${bankDelta}; bankReceiptDelta=${bankReceiptDelta}`,
        rowCountsBefore: {},
        rowCountsAfter: {},
        auditRefs: ["payment.record", "payment.reverse"],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        defectOwner: ok ? undefined : "main-api (Finance report method aggregation)",
        limitation: "Synthetic aggregate only; UI selection and report exports remain separately reviewed",
      });
    }

    // P3-FIN-09: reject cent amounts that JS cannot represent exactly before any write.
    {
      const t0 = Date.now();
      const pool = getSchoolPool(DB);
      const paymentCountBefore = await countTable(DB, "payments");
      const auditBefore = await pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM audit_log WHERE action = 'payment.record'`,
      );
      const invalidAmounts = [Number.MAX_SAFE_INTEGER + 1, 12.5, 0];
      const errors: string[] = [];
      for (const amountCents of invalidAmounts) {
        try {
          await recordPayment(DB, bursarP, {
            learnerId: f.learnerAId, amountCents, method: "cash", reference: "SYNTH-INVALID-AMOUNT",
          });
          errors.push("accepted");
        } catch (error) {
          errors.push(error instanceof Error ? error.message : "rejected");
        }
      }
      const paymentCountAfter = await countTable(DB, "payments");
      const auditAfter = await pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM audit_log WHERE action = 'payment.record'`,
      );
      const ok = errors.length === invalidAmounts.length
        && errors.every((error) => error !== "accepted")
        && paymentCountAfter === paymentCountBefore
        && auditAfter.rows[0]?.count === auditBefore.rows[0]?.count;
      results.push({
        id: "P3-FIN-09",
        role: "bursar",
        title: "Reject invalid cent amounts without writing payment or audit rows",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "Bursar session and synthetic learner",
        steps: ["Attempt an unsafe integer amount", "Attempt a decimal amount", "Attempt a zero amount", "Compare payment and payment.record audit counts"],
        expected: "All three requests reject and neither payments nor payment.record audit counts change",
        observed: `rejections=${errors.filter((error) => error !== "accepted").length}/3; paymentDelta=${paymentCountAfter - paymentCountBefore}; auditDelta=${Number(auditAfter.rows[0]?.count ?? 0) - Number(auditBefore.rows[0]?.count ?? 0)}`,
        rowCountsBefore: { payments: paymentCountBefore },
        rowCountsAfter: { payments: paymentCountAfter },
        auditRefs: [],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        defectOwner: ok ? undefined : "main-api (Finance cent validation)",
        limitation: "Covers direct payment service writes; other financial inputs are also bounded at request schemas",
      });
    }

    // P3-FIN-01: Payroll charts use the payroll period, not run creation time.
    {
      const t0 = Date.now();
      const pool = getSchoolPool(DB);
      const periods = await pool.query<{ current: string; previous: string; current_start: string; previous_start: string }>(
        `SELECT to_char(now() AT TIME ZONE 'Africa/Nairobi', 'YYYY-MM') AS current,
                to_char((now() AT TIME ZONE 'Africa/Nairobi') - interval '1 month', 'YYYY-MM') AS previous,
                (date_trunc('month', now() AT TIME ZONE 'Africa/Nairobi') AT TIME ZONE 'Africa/Nairobi')::text AS current_start,
                ((date_trunc('month', now() AT TIME ZONE 'Africa/Nairobi') - interval '1 month') AT TIME ZONE 'Africa/Nairobi')::text AS previous_start`,
      );
      const currentPeriod = periods.rows[0]!.current;
      const previousPeriod = periods.rows[0]!.previous;
      const before = await payrollDashboard(DB, bursarP);
      const contract = await pool.query<{ id: string }>(
        `INSERT INTO staff_contract (staff_id, population, basic_cents, effective_from)
         VALUES ($1, 'bom', 98765, ($2 || '-01')::date) RETURNING id::text`,
        [f.bursarId, previousPeriod],
      );
      const run = await pool.query<{ id: string }>(
        `INSERT INTO payroll_run (period, state, created_at)
         VALUES ($1, 'computed', now()) RETURNING id::text`, [previousPeriod],
      );
      await pool.query(
        `INSERT INTO payslip (run_id, staff_id, contract_id, basic_cents, gross_cents, taxable_cents,
           paye_cents, shif_cents, housing_cents, nssf_cents, net_cents)
         VALUES ($1, $2, $3, 98765, 98765, 98765, 0, 0, 0, 0, 98765)`,
        [run.rows[0]!.id, f.bursarId, contract.rows[0]!.id],
      );
      await pool.query(
        `INSERT INTO payments (learner_id, amount, method, state, receipt_no, paid_at, recorded_by)
         VALUES
           ($1, 32100, 'cash', 'confirmed', 'SYNTH-PAYROLL-PREV-CONFIRMED', ($2::timestamptz + interval '1 day'), $3),
           ($1, 70000, 'cash', 'reversed', 'SYNTH-PAYROLL-PREV-REVERSED', ($2::timestamptz + interval '2 days'), $3),
           ($1, 1111, 'cash', 'confirmed', 'SYNTH-PAYROLL-PREV-BOUNDARY', ($4::timestamptz - interval '1 microsecond'), $3),
           ($1, 2222, 'cash', 'confirmed', 'SYNTH-PAYROLL-CURRENT-BOUNDARY', $4::timestamptz, $3),
           ($1, 54300, 'cash', 'confirmed', 'SYNTH-PAYROLL-CURRENT-CONFIRMED', ($4::timestamptz + interval '1 day'), $3)`,
        [f.learnerAId, periods.rows[0]!.previous_start, f.bursarId, periods.rows[0]!.current_start],
      );
      const after = await payrollDashboard(DB, bursarP);
      const beforeChart = before.ok ? before.chart : [];
      const afterChart = after.ok ? after.chart : [];
      const previousBefore = beforeChart.find((row) => row.month === previousPeriod);
      const previousAfter = afterChart.find((row) => row.month === previousPeriod);
      const currentBefore = beforeChart.find((row) => row.month === currentPeriod);
      const currentAfter = afterChart.find((row) => row.month === currentPeriod);
      const ok = before.ok && after.ok
        && previousAfter?.payroll === (previousBefore?.payroll ?? 0) + 98765
        && currentAfter?.payroll === (currentBefore?.payroll ?? 0)
        && previousAfter?.collections === (previousBefore?.collections ?? 0) + 33211
        && currentAfter?.collections === (currentBefore?.collections ?? 0) + 56522;
      results.push({
        id: "P3-FIN-01",
        role: "bursar",
        title: "Group payroll by pay period and receipts by Nairobi month",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "Synthetic payroll dashboard with an empty prior-period chart bucket",
        steps: ["Capture chart baseline", "Create a payroll run now for the previous month", "Add confirmed/reversed receipts and receipts immediately before and at Nairobi month boundary", "Re-read chart"],
        expected: "Payroll follows payroll_run.period; confirmed receipts follow Nairobi month boundaries; reversed receipts are excluded",
        observed: `payroll=${previousBefore?.payroll ?? 0}->${previousAfter?.payroll ?? "missing"} for ${previousPeriod}; current=${currentBefore?.payroll ?? 0}->${currentAfter?.payroll ?? "missing"}; collections=${previousBefore?.collections ?? 0}->${previousAfter?.collections ?? "missing"} prior, ${currentBefore?.collections ?? 0}->${currentAfter?.collections ?? "missing"} current`,
        rowCountsBefore: {},
        rowCountsAfter: {},
        auditRefs: [],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        limitation: "Synthetic API/DB evidence only; payroll chart browser and pay-run approval/disbursement workflows remain separately unverified",
      });
    }

    // P3-BUR-02: Pending -> Confirmed state & offline money refusal
    {
      const t0 = Date.now();
      const pool = getSchoolPool(DB);
      const pending = await recordPayment(DB, bursarP, {
        learnerId: f.learnerAId,
        amountCents: 5000,
        method: "bank",
        reference: "SYNTHBANK01",
        details: { slip_no: "SYNTHBANK01", bank_name: "Synthetic bank" },
        state: "pending",
      });
      const pendingReceipt = pending.receipt_no;
      const paymentBefore = await pool.query<{ state: string }>(
        `SELECT state FROM payments WHERE receipt_no = $1`, [pendingReceipt],
      );
      const announcementsBefore = await pool.query<{ n: string }>(
        `SELECT count(*)::text AS n FROM announcement WHERE title = $1`, [`Receipt ${pendingReceipt}`],
      );
      const auditsBefore = await pool.query<{ n: string }>(
        `SELECT count(*)::text AS n FROM audit_log WHERE action = 'payment.confirm' AND entity_id = $1`, [pendingReceipt],
      );
      const confirmationResults = await Promise.all([1, 2].map(async () => {
        try {
          const confirmed = await confirmPayment(DB, bursarP, pendingReceipt);
          return { ok: confirmed.receipt_no === pendingReceipt, value: confirmed.receipt_no };
        } catch (err) {
          return { ok: false, value: err instanceof Error ? err.message : String(err) };
        }
      }));
      const confirmResult = confirmationResults.map((result) => result.value).join(" | ");
      const confirmOk = confirmationResults.every((result) => result.ok);
      let confirmReplayOk = false;
      try {
        const replayed = await confirmPayment(DB, bursarP, pendingReceipt);
        confirmReplayOk = replayed.receipt_no === pendingReceipt;
      } catch {
        confirmReplayOk = false;
      }
      const moneyOffline = await flushOutboxOp(DB, bursarP, {
        clientId: randomUUID(),
        op: "money.pay",
        payload: { learnerId: f.learnerAId, amountCents: 1000 },
      });
      const paymentAfter = await pool.query<{ state: string }>(
        `SELECT state FROM payments WHERE receipt_no = $1`, [pendingReceipt],
      );
      const announcementAfter = await pool.query<{ audience: { learners?: string[] } }>(
        `SELECT audience FROM announcement WHERE title = $1`, [`Receipt ${pendingReceipt}`],
      );
      const announcementCountAfter = await pool.query<{ n: string }>(
        `SELECT count(*)::text AS n FROM announcement WHERE title = $1`, [`Receipt ${pendingReceipt}`],
      );
      const auditCountAfter = await pool.query<{ n: string }>(
        `SELECT count(*)::text AS n FROM audit_log WHERE action = 'payment.confirm' AND entity_id = $1`, [pendingReceipt],
      );
      const stateConfirmed = paymentAfter.rows[0]?.state === "confirmed";
      const oneLearnerReceipt = announcementAfter.rowCount === 1 &&
        announcementAfter.rows[0]?.audience.learners?.length === 1 &&
        announcementAfter.rows[0]?.audience.learners?.[0] === f.learnerAId &&
        Number(announcementCountAfter.rows[0]?.n) === Number(announcementsBefore.rows[0]?.n) + 1;
      const oneAudit = Number(auditCountAfter.rows[0]?.n) === Number(auditsBefore.rows[0]?.n) + 1;
      const wasRecordedPending = paymentBefore.rows[0]?.state === "pending";
      const ok = wasRecordedPending && confirmOk && confirmReplayOk && stateConfirmed && oneLearnerReceipt && oneAudit && moneyOffline.state === "rejected";
      results.push({
        id: "P3-BUR-02",
        role: "bursar",
        title: "Pending-to-confirmed payment transition & offline money queue refusal",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "Synthetic learner; verified bank slip entered as pending",
        steps: ["Record bank slip as pending", "Confirm it concurrently twice", "Replay confirmation after the response boundary", "Attempt offline money.pay replay"],
        expected: "New receipt starts pending; confirmation and retry return the same confirmed receipt, log one audit row and queue one learner-scoped notice; offline money replay rejected",
        observed: `recordedPending=${wasRecordedPending}, confirm=${confirmResult}, replay=${confirmReplayOk}, state=${paymentAfter.rows[0]?.state ?? "missing"}, learnerReceipt=${oneLearnerReceipt}, auditRowsAdded=${Number(auditCountAfter.rows[0]?.n) - Number(auditsBefore.rows[0]?.n)}, offlineMoney=${moneyOffline.state}`,
        rowCountsBefore: { payments: 1, announcements: Number(announcementsBefore.rows[0]?.n), paymentConfirmAudits: Number(auditsBefore.rows[0]?.n) },
        rowCountsAfter: { payments: 1, announcements: Number(announcementCountAfter.rows[0]?.n), paymentConfirmAudits: Number(auditCountAfter.rows[0]?.n) },
        auditRefs: oneAudit ? ["payment.confirm"] : [],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        defectOwner: ok ? undefined : "main-api (payment confirmation, receipt, or audit invariant)",
        limitation: "Synthetic API/DB only; no live message sent; browser confirmation workflow and real payment channels remain unverified",
      });
    }

    // P3-PRI-01: Principal audit review & teacher access boundary
    {
      const t0 = Date.now();
      const audits = await Promise.all([
        auditTrail(DB, principalP, { action: "payment.record", limit: 1 }),
        auditTrail(DB, principalP, { action: "payment.reverse", limit: 1 }),
        auditTrail(DB, principalP, { action: "offline.flush", limit: 1 }),
      ]);
      const actions = new Set(audits.flat().map((a) => a.action));
      const pool = getSchoolPool(DB);
      const client = await pool.connect();
      let teacherReadsPay = -1;
      try {
        await client.query("SET ROLE mandela_app");
        teacherReadsPay = await withRlsSession(
          client,
          { userId: f.teacherId, role: "teacher" },
          async (c) => (await c.query(`SELECT id FROM payments`)).rowCount ?? 0,
        );
      } finally {
        await client.query("RESET ROLE").catch(() => undefined);
        client.release();
      }
      const ok = actions.has("payment.record") && actions.has("payment.reverse") && actions.has("offline.flush") && teacherReadsPay === 0;
      results.push({
        id: "P3-PRI-01",
        role: "principal",
        title: "Principal audit trail review & staff fee-read boundary",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "Prior teacher and bursar writes committed",
        steps: ["Query auditTrail as principal", "Query payments as teacher under RLS"],
        expected: "Audit contains payment.record, payment.reverse, offline.flush; teacher sees 0 payments",
        observed: `auditEvents=${actions.size}, teacherPayments=${teacherReadsPay}`,
        rowCountsBefore: {},
        rowCountsAfter: {},
        auditRefs: ["payment.record", "payment.reverse", "offline.flush"],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        limitation: "API-level cross-school HTTP checks remain open in Phase 1",
      });
    }

    // P3-PAR-01: Guardian linked-child statement isolation
    {
      const t0 = Date.now();
      const ownStmt = await learnerTermStatement(
        DB,
        { userId: f.guardianAId, role: "guardian", guardianId: f.guardianAId },
        f.learnerAId,
        f.termId,
      );
      const otherStmt = await learnerTermStatement(
        DB,
        { userId: f.guardianAId, role: "guardian", guardianId: f.guardianAId },
        f.learnerBId,
        f.termId,
      );
      const ok = !("error" in ownStmt) && "error" in otherStmt && otherStmt.error === "not your child";
      results.push({
        id: "P3-PAR-01",
        role: "guardian",
        title: "Guardian linked-child statement isolation",
        device: "API/DB synthetic",
        network: "local",
        preconditions: "Guardian A linked only to Learner A",
        steps: ["Read Learner A statement", "Attempt Learner B statement"],
        expected: "Learner A succeeds; Learner B returns 'not your child'",
        observed: `otherResult=${"error" in otherStmt ? otherStmt.error : "unexpected-success"}`,
        rowCountsBefore: {},
        rowCountsAfter: {},
        auditRefs: [],
        durationMs: Date.now() - t0,
        outcome: ok ? "pass" : "fail",
        limitation: "Read isolation only; live parent delivery is gated below",
      });
    }

    // Gated / Blocked cases
    results.push({
      id: "P3-PAR-02",
      role: "guardian",
      title: "Parent view/message live delivery & OTP verification",
      device: "Gated",
      network: "N/A",
      preconditions: "Verified live messaging/OTP provider + school opt-in consent",
      steps: ["Gated — not executed"],
      expected: "Verified live delivery to consented synthetic test number",
      observed: "Blocked: no live messaging/OTP sender verified and Phase 0/1 gates remain open",
      rowCountsBefore: {},
      rowCountsAfter: {},
      auditRefs: [],
      durationMs: 0,
      outcome: "blocked",
      limitation: "Phase 1 OTP/channel verification and school consent required",
    });

    results.push({
      id: "P3-OPS-01",
      role: "operator",
      title: "Encrypted backup export and isolated restore drill",
      device: "Gated",
      network: "N/A",
      preconditions: "Off-host encrypted backup + isolated restore target",
      steps: ["Gated — not executed"],
      expected: "Restored DB record counts match source counts",
      observed: "Blocked: Phase 1 backup/restore infrastructure not provisioned",
      rowCountsBefore: {},
      rowCountsAfter: {},
      auditRefs: [],
      durationMs: 0,
      outcome: "blocked",
      limitation: "Phase 1 operations gate open",
    });

    results.push({
      id: "P3-UI-01",
      role: "teacher",
      title: "Android 390px / Desktop 1440px / Keyboard / Screen-reader / Network-abort UI pass",
      device: "Android 390px + Desktop 1440px",
      network: "slow-3g / offline",
      preconditions: "Playwright/browser runtime + Phase 0 error-copy retest",
      steps: ["Gated — headless API/DB script only"],
      expected: "Zero overflow, >=48px targets, keyboard & SR accessible",
      observed: "Blocked: headless API/DB runner does not drive a browser",
      rowCountsBefore: {},
      rowCountsAfter: {},
      auditRefs: [],
      durationMs: 0,
      outcome: "blocked",
      limitation: "Requires browser harness run against running web+api",
    });

    const report = formatMarkdownReport(
      {
        commit: getGitCommit(),
        environment: "disposable-embedded-pg17",
        schoolSlug: SCHOOL_SLUG,
        executedAt: new Date().toISOString(),
      },
      results,
    );
    console.log("\n" + report);

    const summary = buildPhase3MatrixSummary(results);
    if (summary.fail > 0) {
      process.exitCode = 1;
    }
  } finally {
    await closeAllPools();
    await stopEmbeddedPostgres();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
