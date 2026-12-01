import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { config, DEV_PG_PORT, effectivePg, SQL_PATHS, useEmbeddedPostgres } from "../config.js";
import { startEmbeddedPostgres, stopEmbeddedPostgres } from "../embedded-postgres.js";
import { getControlPool, getSchoolPool, closeAllPools, withRlsSession, type PoolClient } from "../db/pool.js";
import { applyMigrations, CONTROL_MIGRATIONS } from "../provisioner/migrator.js";
import { provisionSchool } from "../provisioner/provisioner.service.js";
import { sendQueued } from "../talk/worker.js";
import { flushOutboxOp, guardianDirectory, listStaff } from "../web/queries.js";

/**
 * test:rls — behavioral proof of defense-in-depth layer 2.
 * Seeds one class, two learners, one guardian (mother of A only), one teacher,
 * one fee item per learner. Then, connecting as the restricted mandela_app
 * role with session GUCs set, asserts:
 *   1. guardian sees ONLY learner A's fee items
 *   2. guardian sees ONLY learner A in learner and family-link tables
 *   3. teacher sees ZERO money rows
 *   4. bursar sees both learners' fees
 *   5. guardian cannot create family links or mutate fee/profile identity
 *   6. guardian can still update the explicitly allowed email preference
 * Any leak fails the run.
 */
const SCHOOL_SLUG = process.env.RLS_TEST_SCHOOL_SLUG ?? "";
const DB = SCHOOL_SLUG ? `mandela_${SCHOOL_SLUG}` : "";

function assertDisposableConfiguration(): void {
  if (config.NODE_ENV !== "test" || !useEmbeddedPostgres || config.POSTGRES_HOST !== "") {
    throw new Error("RLS test requires NODE_ENV=test and embedded local Postgres; refusing shared or hosted databases");
  }
  if (process.env.RLS_TEST_DISPOSABLE !== "yes") {
    throw new Error("Set RLS_TEST_DISPOSABLE=yes only for a fresh cluster you will delete after this run");
  }
  if (!/^rlstest[a-z0-9]{12}$/.test(SCHOOL_SLUG)) {
    throw new Error("RLS_TEST_SCHOOL_SLUG must be a unique rlstest... slug for this disposable run");
  }
  if (!/^mandela_rls_control_[a-z0-9_]{8,32}$/.test(config.POSTGRES_CONTROL_DB)) {
    throw new Error("POSTGRES_CONTROL_DB must be a unique mandela_rls_control_... database for this disposable run");
  }
  if (!path.isAbsolute(config.DEV_PG_DATA) || !/^mandela-rls-test-[a-z0-9-]{8,32}$/.test(path.basename(config.DEV_PG_DATA))) {
    throw new Error("DEV_PG_DATA must be a unique absolute mandela-rls-test-... directory");
  }
  if (!process.env.DEV_PG_PORT || !Number.isInteger(DEV_PG_PORT) || DEV_PG_PORT < 1024) {
    throw new Error("Set an explicit unprivileged DEV_PG_PORT for this disposable run");
  }
}

async function seedFixture(client: PoolClient) {
  await client.query("BEGIN");
  try {
    const year = await client.query<{ id: number }>(
      `INSERT INTO academic_year (year, starts_on, ends_on, is_current)
       VALUES (2026, '2026-01-01', '2026-12-31', true)
       ON CONFLICT (year) DO UPDATE SET is_current = true RETURNING id`,
    );
    const term = await client.query<{ id: number }>(
      `INSERT INTO term (year_id, label, starts_on, ends_on)
       VALUES ($1, 'Term 1', '2026-01-05', '2026-04-03')
       ON CONFLICT (year_id, label) DO UPDATE SET starts_on = EXCLUDED.starts_on
       RETURNING id`,
      [year.rows[0]!.id],
    );

    const staff = await client.query<{ id: string }>(
      `INSERT INTO staff (auth_user_id, full_name, email, phone, role, classes)
       VALUES ('seed_teacher_1', 'Test Teacher', 'teacher@demo.mandela.school', '254722000001', 'teacher', '{G7B}')
       ON CONFLICT (auth_user_id) DO UPDATE SET classes = EXCLUDED.classes
       RETURNING id`,
    );
    const bursar = await client.query<{ id: string }>(
      `INSERT INTO staff (auth_user_id, full_name, email, phone, role, classes)
       VALUES ('seed_bursar_1', 'Test Bursar', 'bursar@demo.mandela.school', '254722000002', 'bursar', '{}')
       ON CONFLICT (auth_user_id) DO UPDATE SET classes = EXCLUDED.classes
       RETURNING id`,
    );
    const principal = await client.query<{ id: string }>(
      `INSERT INTO staff (auth_user_id, full_name, email, phone, role, classes)
       VALUES ('seed_principal_1', 'Test Principal', 'principal@demo.mandela.school', '254722000004', 'principal', '{}')
       ON CONFLICT (auth_user_id) DO UPDATE SET role = EXCLUDED.role
       RETURNING id`,
    );
    const admin = await client.query<{ id: string }>(
      `INSERT INTO staff (auth_user_id, full_name, email, phone, role, classes)
       VALUES ('seed_admin_1', 'Test Admin', 'admin@demo.mandela.school', '254722000006', 'admin', '{}')
       ON CONFLICT (auth_user_id) DO UPDATE SET role = EXCLUDED.role
       RETURNING id`,
    );
    const counter = await client.query<{ id: string }>(
      `INSERT INTO staff (auth_user_id, full_name, email, phone, role, classes)
       VALUES ('seed_counter_1', 'Test Admissions Counter', 'counter@demo.mandela.school', '254722000005', 'counter', '{}')
       ON CONFLICT (auth_user_id) DO UPDATE SET role = EXCLUDED.role
       RETURNING id`,
    );
    const klass = await client.query<{ id: number }>(
      `INSERT INTO class (code, name, level, stream, teacher_id)
       VALUES ('G7B', 'Grade 7 Blue', 'Grade 7', 'Blue', $1)
       ON CONFLICT (code) DO UPDATE SET teacher_id = EXCLUDED.teacher_id
       RETURNING id`,
      [staff.rows[0]!.id],
    );

    const learnerA = await client.query<{ id: string }>(
      `INSERT INTO learner (admission_no, first_name, last_name, gender, class_id)
       VALUES ('ADM-001', 'Amina', 'Otieno', 'F', $1)
       ON CONFLICT (admission_no) DO UPDATE SET class_id = EXCLUDED.class_id
       RETURNING id`,
      [klass.rows[0]!.id],
    );
    const learnerB = await client.query<{ id: string }>(
      `INSERT INTO learner (admission_no, first_name, last_name, gender, class_id)
       VALUES ('ADM-002', 'Brian', 'Kimani', 'M', $1)
       ON CONFLICT (admission_no) DO UPDATE SET class_id = EXCLUDED.class_id
       RETURNING id`,
      [klass.rows[0]!.id],
    );
    const otherClass = await client.query<{ id: number }>(
      `INSERT INTO class (code, name, level, stream)
       VALUES ('G8R', 'Grade 8 Red', 'Grade 8', 'Red')
       ON CONFLICT (code) DO UPDATE SET teacher_id = NULL
       RETURNING id`,
    );
    const learnerC = await client.query<{ id: string }>(
      `INSERT INTO learner (admission_no, first_name, last_name, gender, class_id)
       VALUES ('ADM-003', 'Cynthia', 'Mwangi', 'F', $1)
       ON CONFLICT (admission_no) DO UPDATE SET class_id = EXCLUDED.class_id
       RETURNING id`,
      [otherClass.rows[0]!.id],
    );

    const range = await client.query<{ month: string; starts: string; ends: string }>(
      `SELECT to_char(current_date, 'YYYY_MM') AS month,
              date_trunc('month', current_date)::date::text AS starts,
              (date_trunc('month', current_date) + interval '1 month')::date::text AS ends`,
    );
    const partition = `attendance_${range.rows[0]!.month}`;
    if (!/^attendance_\d{4}_\d{2}$/.test(partition)) throw new Error('Invalid generated attendance partition name');
    const exists = await client.query<{ name: string | null }>(
      "SELECT to_regclass($1)::text AS name",
      [`public.${partition}`],
    );
    if (!exists.rows[0]?.name) {
      await client.query(
        `CREATE TABLE ${partition} PARTITION OF attendance
         FOR VALUES FROM ('${range.rows[0]!.starts}') TO ('${range.rows[0]!.ends}')`,
      );
    }
    await client.query(
      `INSERT INTO attendance (learner_id, day, mark, marked_by)
       VALUES ($1, current_date, 'absent', $3), ($2, current_date, 'absent', $3)
       ON CONFLICT (learner_id, day) DO UPDATE SET mark = EXCLUDED.mark`,
      [learnerA.rows[0]!.id, learnerC.rows[0]!.id, staff.rows[0]!.id],
    );

    const guardian = await client.query<{ id: string }>(
      `INSERT INTO guardian (full_name, phone, relationship, is_primary, wa_opt_in)
       VALUES ('Grace Otieno', '254733000001', 'mother', true, true)
       ON CONFLICT (phone) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id`,
    );
    await client.query(
      `INSERT INTO learner_guardian (learner_id, guardian_id)
       VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [learnerA.rows[0]!.id, guardian.rows[0]!.id],
    );
    const otherGuardian = await client.query<{ id: string }>(
      `INSERT INTO guardian (full_name, phone, relationship, is_primary)
       VALUES ('Synthetic Other Guardian', '254733000003', 'mother', true)
       ON CONFLICT (phone) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id`,
    );
    await client.query(
      `INSERT INTO learner_guardian (learner_id, guardian_id)
       VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [learnerC.rows[0]!.id, otherGuardian.rows[0]!.id],
    );
    // One simulated send and one failed send (blank phone) exercise the actual
    // worker state transition and its per-message audit row on this disposable DB.
    await client.query("UPDATE guardian SET phone = '' WHERE id = $1", [otherGuardian.rows[0]!.id]);
    const sentMessage = await client.query<{ id: string }>(
      `INSERT INTO message (guardian_id, learner_id, channel, kind, body)
       VALUES ($1, $2, 'whatsapp', 'announcement', 'Synthetic audit test') RETURNING id::text`,
      [guardian.rows[0]!.id, learnerA.rows[0]!.id],
    );
    const failedMessage = await client.query<{ id: string }>(
      `INSERT INTO message (guardian_id, learner_id, channel, kind, body)
       VALUES ($1, $2, 'whatsapp', 'announcement', 'Synthetic missing-phone test') RETURNING id::text`,
      [otherGuardian.rows[0]!.id, learnerC.rows[0]!.id],
    );

    const mpesaA = await client.query<{ id: string }>(
      `INSERT INTO mpesa_txn (checkout_request_id, learner_id, guardian_phone, amount)
       VALUES ('synthetic-checkout-a', $1, '254733000001', 10000) RETURNING id::text`,
      [learnerA.rows[0]!.id],
    );
    const mpesaC = await client.query<{ id: string }>(
      `INSERT INTO mpesa_txn (checkout_request_id, learner_id, guardian_phone, amount)
       VALUES ('synthetic-checkout-c', $1, '254733000003', 10000) RETURNING id::text`,
      [learnerC.rows[0]!.id],
    );
    await client.query(
      `INSERT INTO payments (learner_id, amount, method, receipt_no, mpesa_txn_id, recorded_by, paid_at)
       VALUES ($1, 10000, 'mpesa', 'SYNTHETIC-RECEIPT-A', $2, $3, now()),
              ($4, 10000, 'mpesa', 'SYNTHETIC-RECEIPT-C', $5, $3, now())`,
      [learnerA.rows[0]!.id, mpesaA.rows[0]!.id, staff.rows[0]!.id, learnerC.rows[0]!.id, mpesaC.rows[0]!.id],
    );
    await client.query(
      `INSERT INTO assessment (learner_id, term_id, subject, exam_type, score, published, recorded_by)
       VALUES ($1, $2, 'Mathematics', 'cat', 78, true, $4),
              ($1, $2, 'English', 'cat', 62, false, $4),
              ($3, $2, 'Mathematics', 'cat', 55, true, $4)`,
      [learnerA.rows[0]!.id, term.rows[0]!.id, learnerC.rows[0]!.id, staff.rows[0]!.id],
    );
    const book = await client.query<{ id: string }>(
      `INSERT INTO library_item (title) VALUES ('Synthetic Reader') RETURNING id::text`,
    );
    const copies = await client.query<{ id: string }>(
      `INSERT INTO library_copy (item_id, barcode, with_learner)
       VALUES ($1, 'SYNTHETIC-BOOK-A', $2), ($1, 'SYNTHETIC-BOOK-C', $3)
       RETURNING id::text`,
      [book.rows[0]!.id, learnerA.rows[0]!.id, learnerC.rows[0]!.id],
    );
    await client.query(
      `INSERT INTO library_loan (copy_id, learner_id, issued_by)
       VALUES ($1, $2, $4), ($3, $5, $4)`,
      [copies.rows[0]!.id, learnerA.rows[0]!.id, copies.rows[1]!.id, staff.rows[0]!.id, learnerC.rows[0]!.id],
    );
    await client.query(
      `INSERT INTO consent (subject_type, guardian_id, learner_id, choice, channel)
       VALUES ('photo_publish', $1, $2, 'declined', 'paper_signed'),
              ('photo_publish', $3, $4, 'granted', 'paper_signed')`,
      [guardian.rows[0]!.id, learnerA.rows[0]!.id, otherGuardian.rows[0]!.id, learnerC.rows[0]!.id],
    );

    // fee_item has no natural unique key — make the fixture re-run-safe:
    // replace this test's rows instead of stacking duplicates.
    await client.query(
      `DELETE FROM fee_item
       WHERE name = 'Tuition T1'
         AND learner_id IN ($1, $2)`,
      [learnerA.rows[0]!.id, learnerB.rows[0]!.id],
    );
    for (const l of [learnerA.rows[0]!.id, learnerB.rows[0]!.id]) {
      await client.query(
        `INSERT INTO fee_item (learner_id, term_id, name, amount, is_optional)
         VALUES ($1, $2, 'Tuition T1', 1250000, false)`,
        [l, term.rows[0]!.id],
      );
    }

    await client.query("COMMIT");
    return {
      guardianId: guardian.rows[0]!.id,
      teacherId: staff.rows[0]!.id,
      bursarId: bursar.rows[0]!.id,
      principalId: principal.rows[0]!.id,
      adminId: admin.rows[0]!.id,
      counterId: counter.rows[0]!.id,
      learnerAId: learnerA.rows[0]!.id,
      learnerBId: learnerB.rows[0]!.id,
      learnerCId: learnerC.rows[0]!.id,
      sentMessageId: sentMessage.rows[0]!.id,
      failedMessageId: failedMessage.rows[0]!.id,
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  }
}

/** Connect as mandela_app (no superuser, no BYPASSRLS) and set GUCs. */
async function asRole(
  dbName: string,
  session: { userId: string; role: string; guardianId?: string },
  fn: (client: PoolClient) => Promise<void>,
) {
  const pool = getSchoolPool(dbName);
  const client = await pool.connect();
  try {
    await client.query("SET ROLE mandela_app");
    await withRlsSession(client, session, fn);
  } finally {
    await client.query("RESET ROLE").catch(() => undefined);
    client.release();
  }
}

async function expectRlsDeny(client: PoolClient, sql: string, values: unknown[]): Promise<boolean> {
  await client.query("SAVEPOINT rls_deny_assertion");
  try {
    await client.query(sql, values);
    await client.query("ROLLBACK TO SAVEPOINT rls_deny_assertion");
    await client.query("RELEASE SAVEPOINT rls_deny_assertion");
    return false;
  } catch (error) {
    await client.query("ROLLBACK TO SAVEPOINT rls_deny_assertion");
    await client.query("RELEASE SAVEPOINT rls_deny_assertion");
    return (error as { code?: string }).code === "42501";
  }
}

async function expectNoMutation(client: PoolClient, sql: string, values: unknown[]): Promise<boolean> {
  await client.query("SAVEPOINT rls_no_mutation_assertion");
  try {
    const result = await client.query(sql, values);
    await client.query("ROLLBACK TO SAVEPOINT rls_no_mutation_assertion");
    await client.query("RELEASE SAVEPOINT rls_no_mutation_assertion");
    return result.rowCount === 0;
  } catch (error) {
    await client.query("ROLLBACK TO SAVEPOINT rls_no_mutation_assertion");
    await client.query("RELEASE SAVEPOINT rls_no_mutation_assertion");
    return (error as { code?: string }).code === "42501";
  }
}

let failures = 0;
function assert(cond: boolean, label: string) {
  if (cond) {
    console.log(`  ✓ ${label}`);
  } else {
    failures++;
    console.error(`  ✗ FAIL: ${label}`);
  }
}

async function main() {
  assertDisposableConfiguration();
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
      name: "Isolated RLS Test School",
      slug: SCHOOL_SLUG,
      county: "Nairobi",
      plan: "ubuntu",
      tier: "standard",
      admin: {
        name: "Synthetic Test Admin",
        email: `admin@${SCHOOL_SLUG}.invalid`,
        phone: "254711000222",
      },
    });

    // The migration table lives in the school DB; fixture goes straight in as owner.
    const school = getSchoolPool(DB);
    const owner = await school.connect();
    const ids = await seedFixture(owner);
    await owner.query(
      `UPDATE staff SET national_id = 'SYNTHETIC-ADMIN-ID', tsc_no = 'SYNTHETIC-TSC'
       WHERE id = $1`,
      [ids.adminId],
    );
    const approvalRows = await owner.query<{ id: string; requester_id: string }>(
      `INSERT INTO approval_request (request_type, requester_id, approver_role, payload)
       VALUES ('purchase', $1, 'admin', '{"about":"Synthetic principal request"}'::jsonb),
              ('leave', $2, 'principal', '{"about":"Synthetic admin request"}'::jsonb)
       RETURNING id::text, requester_id::text`,
      [ids.principalId, ids.adminId],
    );
    const requestAssignedToAdmin = approvalRows.rows.find((row) => row.requester_id === ids.principalId)!;
    const requestAssignedToPrincipal = approvalRows.rows.find((row) => row.requester_id === ids.adminId)!;
    owner.release();

    const teacherDirectory = await listStaff(DB, { kind: "staff", userId: ids.teacherId, role: "teacher" });
    const exposedTeacherIdentifiers = teacherDirectory.some((row) => row.national_id !== null || row.tsc_no !== null);
    assert(!exposedTeacherIdentifiers, "staff directory omits national IDs and TSC numbers for non-leaders");

    const adminDirectory = await listStaff(DB, { kind: "staff", userId: ids.adminId, role: "admin" });
    assert(
      adminDirectory.some((row) => row.id === ids.adminId && row.national_id === "SYNTHETIC-ADMIN-ID" && row.tsc_no === "SYNTHETIC-TSC"),
      "admin retains the staff identifiers needed for register management",
    );

    let teacherGuardianDirectoryDenied = false;
    try {
      await guardianDirectory(DB, { kind: "staff", userId: ids.teacherId, role: "teacher" });
    } catch {
      teacherGuardianDirectoryDenied = true;
    }
    assert(teacherGuardianDirectoryDenied, "teacher cannot read the guardian contact register through the query service");

    await sendQueued(DB);
    await sendQueued(DB); // terminal rows must not produce duplicate audit records
    const deliveryRows = await school.query<{ id: string; state: string }>(
      `SELECT m.id::text, m.state::text
       FROM message m
       WHERE m.id::text IN ($1, $2)
         AND (SELECT count(*) FROM audit_log a
              WHERE a.action = 'talk.send' AND a.entity = 'message'
                AND a.entity_id = m.id::text) = 1
       ORDER BY m.id`,
      [ids.sentMessageId, ids.failedMessageId],
    );
    assert(
      deliveryRows.rowCount === 2 && deliveryRows.rows.some((row) => row.id === ids.sentMessageId && row.state === 'sent'),
      "simulated Talk success has a sent state and exactly one message audit row",
    );
    assert(
      deliveryRows.rows.some((row) => row.id === ids.failedMessageId && row.state === 'failed'),
      "Talk missing-recipient failure has a failed state and exactly one message audit row",
    );

    console.log("\nRLS behavioral test (role: mandela_app, no BYPASSRLS)");

    await asRole(DB, { userId: ids.guardianId, role: "guardian", guardianId: ids.guardianId }, async (c) => {
      const learners = await c.query<{ admission_no: string }>("SELECT admission_no FROM learner");
      // Grace Otieno's family grew by admissions (Davis Otieno, ADM-007) -
      // the guardian sees their OWN children, however many (isolation, not a
      // magic number): every row they see must be linked to their guardian id.
      const mine = learners.rows.filter((r) => r.admission_no === "ADM-001").length;
      assert(mine === 1, `guardian sees ADM-001 (got ${mine})`);
      assert(learners.rowCount === 1, `guardian sees only linked children (got ${learners.rowCount}, expected 1)`);

      const links = await c.query<{ learner_id: string }>("SELECT learner_id FROM learner_guardian");
      assert(
        links.rowCount === 1 && links.rows[0]?.learner_id === ids.learnerAId,
        `guardian sees only their own learner link (got ${links.rowCount})`,
      );

      const fees = await c.query<{ admission_no: string }>(
        `SELECT l.admission_no FROM fee_item fi JOIN learner l ON l.id = fi.learner_id`,
      );
      const leak = fees.rows.filter((r) => r.admission_no !== "ADM-001").length;
      assert(
        (fees.rowCount ?? 0) >= 1 && leak === 0,
        `guardian fees come ONLY from ADM-001 (got ${fees.rowCount} rows, ${leak} leaked)`,
      );

      const payments = await c.query<{ admission_no: string }>(
        `SELECT l.admission_no FROM payments p JOIN learner l ON l.id = p.learner_id`,
      );
      assert(payments.rowCount === 1 && payments.rows[0]?.admission_no === "ADM-001",
        `guardian sees only linked learner payments (got ${payments.rowCount})`);

      const transactions = await c.query<{ admission_no: string }>(
        `SELECT l.admission_no FROM mpesa_txn m JOIN learner l ON l.id = m.learner_id`,
      );
      assert(transactions.rowCount === 1 && transactions.rows[0]?.admission_no === "ADM-001",
        `guardian sees only linked learner M-Pesa transactions (got ${transactions.rowCount})`);

      const assessments = await c.query<{ subject: string; admission_no: string }>(
        `SELECT a.subject, l.admission_no FROM assessment a JOIN learner l ON l.id = a.learner_id`,
      );
      assert(assessments.rowCount === 1 && assessments.rows[0]?.subject === "Mathematics"
        && assessments.rows[0]?.admission_no === "ADM-001",
      `guardian sees only published assessments for linked learner (got ${assessments.rowCount})`);

      const messages = await c.query<{ guardian_id: string }>("SELECT guardian_id::text FROM message");
      assert(messages.rowCount === 1 && messages.rows[0]?.guardian_id === ids.guardianId,
        `guardian sees only their messages (got ${messages.rowCount})`);

      const loans = await c.query<{ learner_id: string }>("SELECT learner_id::text FROM library_loan");
      assert(loans.rowCount === 1 && loans.rows[0]?.learner_id === ids.learnerAId,
        `guardian sees only linked learner library loans (got ${loans.rowCount})`);

      const consents = await c.query<{ learner_id: string }>("SELECT learner_id::text FROM consent");
      assert(consents.rowCount === 1 && consents.rows[0]?.learner_id === ids.learnerAId,
        `guardian sees only linked learner consent records (got ${consents.rowCount})`);

      const attendance = await c.query<{ learner_id: string }>(
        "SELECT learner_id FROM attendance WHERE day = current_date",
      );
      assert(
        attendance.rowCount === 1 && attendance.rows[0]?.learner_id === ids.learnerAId,
        `guardian attendance is limited to their linked learner (got ${attendance.rowCount})`,
      );

      const forgedLink = await expectRlsDeny(c,
        `INSERT INTO learner_guardian (learner_id, guardian_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [ids.learnerBId, ids.guardianId],
      );
      assert(forgedLink, "guardian cannot self-link an unrelated learner");

      const changedLearner = await c.query(
        "UPDATE learner SET first_name = 'Changed' WHERE id = $1", [ids.learnerAId],
      );
      assert(changedLearner.rowCount === 0, "guardian cannot change linked learner identity");
      const newLearner = await expectRlsDeny(c,
        `INSERT INTO learner (admission_no, first_name, last_name, gender)
         VALUES ('GUARDIAN-FORBIDDEN', 'Not', 'Allowed', 'F')`, []);
      assert(newLearner, "guardian cannot insert a learner");
      const deleteLearner = await c.query("DELETE FROM learner WHERE id = $1", [ids.learnerAId]);
      assert(deleteLearner.rowCount === 0, "guardian cannot delete a learner");
      const removedLink = await c.query(
        "DELETE FROM learner_guardian WHERE learner_id = $1 AND guardian_id = $2", [ids.learnerAId, ids.guardianId],
      );
      assert(removedLink.rowCount === 0, "guardian cannot remove a school-managed learner link");
      const changedLink = await c.query(
        "UPDATE learner_guardian SET relationship = 'other' WHERE learner_id = $1 AND guardian_id = $2",
        [ids.learnerAId, ids.guardianId],
      );
      assert(changedLink.rowCount === 0, "guardian cannot change a school-managed learner link");

      const feeInsert = await expectRlsDeny(c,
        `INSERT INTO fee_item (learner_id, term_id, name, amount)
         VALUES ($1, 1, 'Guardian forged fee', 1)`, [ids.learnerAId]);
      assert(feeInsert, "guardian cannot insert a fee");
      const feeDelete = await c.query("DELETE FROM fee_item WHERE learner_id = $1", [ids.learnerAId]);
      assert(feeDelete.rowCount === 0, "guardian cannot delete a fee");

      const paymentInsert = await expectRlsDeny(c,
        `INSERT INTO payments (learner_id, amount, method, receipt_no, paid_at)
         VALUES ($1, 1, 'cash', 'GUARDIAN-FORBIDDEN-PAYMENT', now())`, [ids.learnerAId]);
      assert(paymentInsert, "guardian cannot insert a payment");
      const paymentUpdate = await c.query("UPDATE payments SET amount = 1 WHERE learner_id = $1", [ids.learnerAId]);
      assert(paymentUpdate.rowCount === 0, "guardian cannot change a payment");
      const paymentDelete = await c.query("DELETE FROM payments WHERE learner_id = $1", [ids.learnerAId]);
      assert(paymentDelete.rowCount === 0, "guardian cannot delete a payment");

      const txnInsert = await expectRlsDeny(c,
        `INSERT INTO mpesa_txn (checkout_request_id, learner_id, guardian_phone, amount)
         VALUES ('GUARDIAN-FORBIDDEN-CHECKOUT', $1, '254733000001', 1)`, [ids.learnerAId]);
      assert(txnInsert, "guardian cannot insert an M-Pesa transaction");
      const txnUpdate = await c.query("UPDATE mpesa_txn SET amount = 1 WHERE learner_id = $1", [ids.learnerAId]);
      assert(txnUpdate.rowCount === 0, "guardian cannot change an M-Pesa transaction");
      const txnDelete = await c.query("DELETE FROM mpesa_txn WHERE learner_id = $1", [ids.learnerAId]);
      assert(txnDelete.rowCount === 0, "guardian cannot delete an M-Pesa transaction");

      const consentInsert = await expectRlsDeny(c,
        `INSERT INTO consent (subject_type, guardian_id, learner_id, choice, channel)
         VALUES ('photo_publish', $1, $2, 'granted', 'web')`, [ids.guardianId, ids.learnerAId]);
      assert(consentInsert, "guardian cannot forge a consent record");
      const consentUpdate = await c.query("UPDATE consent SET choice = 'granted' WHERE learner_id = $1", [ids.learnerAId]);
      assert(consentUpdate.rowCount === 0, "guardian cannot alter consent records");
      const consentDelete = await c.query("DELETE FROM consent WHERE learner_id = $1", [ids.learnerAId]);
      assert(consentDelete.rowCount === 0, "guardian cannot delete consent records");

      const messageInsert = await expectRlsDeny(c,
        `INSERT INTO message (guardian_id, learner_id, channel, kind, body)
         VALUES ($1, $2, 'whatsapp', 'announcement', 'forged')`, [ids.guardianId, ids.learnerAId]);
      assert(messageInsert, "guardian cannot forge a school message");
      const messageUpdate = await c.query("UPDATE message SET body = 'changed' WHERE guardian_id = $1", [ids.guardianId]);
      assert(messageUpdate.rowCount === 0, "guardian cannot change school messages");
      const messageDelete = await c.query("DELETE FROM message WHERE guardian_id = $1", [ids.guardianId]);
      assert(messageDelete.rowCount === 0, "guardian cannot delete school messages");

      const assessmentInsert = await expectRlsDeny(c,
        `INSERT INTO assessment (learner_id, term_id, subject, exam_type, score, recorded_by)
         VALUES ($1, 1, 'Forged', 'cat', 99, $2)`, [ids.learnerAId, ids.teacherId]);
      assert(assessmentInsert, "guardian cannot insert an assessment");
      const assessmentUpdate = await c.query("UPDATE assessment SET score = 100 WHERE learner_id = $1", [ids.learnerAId]);
      assert(assessmentUpdate.rowCount === 0, "guardian cannot change assessments");
      const assessmentDelete = await c.query("DELETE FROM assessment WHERE learner_id = $1", [ids.learnerAId]);
      assert(assessmentDelete.rowCount === 0, "guardian cannot delete assessments");

      const loanInsert = await expectRlsDeny(c,
        "INSERT INTO library_loan (copy_id, learner_id) VALUES ($1, $2)", [randomUUID(), ids.learnerAId]);
      assert(loanInsert, "guardian cannot create a library loan");
      const loanUpdate = await c.query("UPDATE library_loan SET returned_at = now() WHERE learner_id = $1", [ids.learnerAId]);
      assert(loanUpdate.rowCount === 0, "guardian cannot change a library loan");
      const loanDelete = await c.query("DELETE FROM library_loan WHERE learner_id = $1", [ids.learnerAId]);
      assert(loanDelete.rowCount === 0, "guardian cannot delete a library loan");

      const changedFee = await c.query(
        `UPDATE fee_item SET amount = 1 WHERE learner_id = $1`,
        [ids.learnerAId],
      );
      assert(changedFee.rowCount === 0, "guardian cannot update even their own fee amount");

      const changedIdentity = await expectRlsDeny(c,
        `UPDATE guardian SET active = false WHERE id = $1`,
        [ids.guardianId],
      );
      assert(changedIdentity, "guardian cannot disable or alter protected profile identity");

      const changedEmail = await c.query(
        `UPDATE guardian SET email = 'guardian-test@example.invalid' WHERE id = $1`,
        [ids.guardianId],
      );
      assert(changedEmail.rowCount === 1, "guardian retains the allowed self-service email update");
    });

    await asRole(DB, { userId: ids.teacherId, role: "teacher" }, async (c) => {
      const visibleLearners = await c.query<{ id: string }>("SELECT id FROM learner");
      assert(
        visibleLearners.rowCount === 2 && visibleLearners.rows.every((row) => row.id !== ids.learnerCId),
        `teacher sees only assigned-class learners (got ${visibleLearners.rowCount})`,
      );
      const visibleLinks = await c.query("SELECT * FROM learner_guardian");
      assert(visibleLinks.rowCount === 1, `teacher sees only assigned-class guardian links (got ${visibleLinks.rowCount})`);
      const visibleGuardians = await c.query("SELECT * FROM guardian");
      assert(visibleGuardians.rowCount === 1, `teacher sees only assigned-class guardians (got ${visibleGuardians.rowCount})`);

      const fees = await c.query("SELECT * FROM fee_item");
      assert(fees.rowCount === 0, `teacher sees ZERO fee rows (got ${fees.rowCount})`);

      const updateLearner = await c.query(
        "UPDATE learner SET first_name = 'Changed' WHERE id = $1",
        [ids.learnerAId],
      );
      assert(updateLearner.rowCount === 0, "teacher cannot directly change learner identity");

      const insertLearner = await expectRlsDeny(c,
        `INSERT INTO learner (admission_no, first_name, last_name, gender)
         VALUES ('TEACHER-FORBIDDEN', 'Not', 'Allowed', 'F')`,
        [],
      );
      assert(insertLearner, "teacher cannot directly insert a learner");

      const forgedLink = await expectRlsDeny(c,
        "INSERT INTO learner_guardian (learner_id, guardian_id) VALUES ($1, $2)",
        [ids.learnerBId, ids.guardianId],
      );
      assert(forgedLink, "teacher cannot directly create guardian-to-learner links");

      const updateLink = await c.query(
        `UPDATE learner_guardian SET relationship = 'other'
         WHERE learner_id = $1 AND guardian_id = $2`,
        [ids.learnerAId, ids.guardianId],
      );
      assert(updateLink.rowCount === 0, "teacher cannot directly change a guardian link");

      const ownMark = await c.query(
        `INSERT INTO attendance (learner_id, day, mark, marked_by)
         VALUES ($1, current_date, 'present', $2)
         ON CONFLICT (learner_id, day) DO UPDATE SET mark = EXCLUDED.mark, marked_by = EXCLUDED.marked_by`,
        [ids.learnerAId, ids.teacherId],
      );
      assert(ownMark.rowCount === 1, "teacher can mark attendance in their assigned class");

      const outsideMark = await c.query(
        "UPDATE attendance SET mark = 'present' WHERE learner_id = $1 AND day = current_date",
        [ids.learnerCId],
      );
      assert(outsideMark.rowCount === 0, "teacher cannot change attendance outside their assigned classes");

      const deleteMark = await c.query(
        "DELETE FROM attendance WHERE learner_id = $1 AND day = current_date",
        [ids.learnerAId],
      );
      assert(deleteMark.rowCount === 0, "teacher cannot delete marks through the generic attendance path");

      const ownApproval = await c.query<{ id: string }>(
        `INSERT INTO approval_request (request_type, requester_id, approver_role, payload)
         VALUES ('fee-waiver', $1, 'admin', '{"about":"Synthetic teacher request"}'::jsonb)
         RETURNING id::text`,
        [ids.teacherId],
      );
      assert(ownApproval.rowCount === 1, "teacher can raise an approval request as themselves");

      const forgedApproval = await expectRlsDeny(c,
        `INSERT INTO approval_request (request_type, requester_id, approver_role, payload)
         VALUES ('fee-waiver', $1, 'admin', '{}'::jsonb)`,
        [ids.principalId],
      );
      assert(forgedApproval, "teacher cannot raise an approval request for another staff member");

      const ownApprovals = await c.query<{ id: string }>("SELECT id::text FROM approval_request");
      assert(
        ownApprovals.rowCount === 1 && ownApprovals.rows[0]?.id === ownApproval.rows[0]?.id,
        `teacher sees only their own approval request (got ${ownApprovals.rowCount})`,
      );

      const otherLeaderRequest = await expectNoMutation(c,
        `UPDATE approval_request SET state = 'approved', decided_by = $1, decision_reason = 'Wrong leader', decided_at = now()
         WHERE id = $2`,
        [ids.principalId, ownApproval.rows[0]!.id],
      );
      assert(otherLeaderRequest, "teacher cannot decide an approval request");

      const taskInsert = await expectRlsDeny(c,
        `INSERT INTO admin_task (title, created_by) VALUES ('Synthetic unauthorized task', $1)`,
        [ids.teacherId],
      );
      assert(taskInsert, "teacher cannot create manual admin tasks");
    });

    await asRole(DB, { userId: ids.adminId, role: "admin" }, async (c) => {
      const visible = await c.query<{ id: string }>("SELECT id::text FROM approval_request");
      assert(visible.rowCount === 3, `admin sees requests assigned to admin and their own request (got ${visible.rowCount})`);

      const rewrittenApproval = await expectNoMutation(c,
        `UPDATE approval_request SET payload = '{"about":"rewritten"}'::jsonb,
                state = 'approved', decided_by = $1, decision_reason = 'Within budget', decided_at = now()
         WHERE id = $2`,
        [ids.adminId, requestAssignedToAdmin.id],
      );
      assert(rewrittenApproval, "leader cannot rewrite approval request content while deciding it");

      const assignedDecision = await c.query(
        `UPDATE approval_request SET state = 'approved', decided_by = $1,
                decision_reason = 'Within budget', decided_at = now()
         WHERE id = $2`,
        [ids.adminId, requestAssignedToAdmin.id],
      );
      assert(assignedDecision.rowCount === 1, "admin can decide a pending request assigned to admin");

      const selfDecision = await expectNoMutation(c,
        `UPDATE approval_request SET state = 'approved', decided_by = $1,
                decision_reason = 'Self approval', decided_at = now()
         WHERE id = $2`,
        [ids.adminId, requestAssignedToPrincipal.id],
      );
      assert(selfDecision, "admin cannot decide a request assigned to principal");

      const task = await c.query(
        `INSERT INTO admin_task (title, created_by) VALUES ('Synthetic leader task', $1) RETURNING id`,
        [ids.adminId],
      );
      assert(task.rowCount === 1, "admin can create a manual task");

      const payrollApproval = await c.query(
        `INSERT INTO approval_request (request_type, requester_id, approver_role, payload, state, decided_by, decision_reason, decided_at)
         VALUES ('other', $1, 'admin', '{"about":"Payroll synthetic sign-off"}'::jsonb,
                 'approved', $1, 'Synthetic payroll approval', now()) RETURNING id`,
        [ids.adminId],
      );
      assert(payrollApproval.rowCount === 1, "admin can record the existing payroll sign-off path");

      const rewrittenTask = await expectNoMutation(c,
        "UPDATE admin_task SET title = 'Rewritten task' WHERE id = $1",
        [task.rows[0]!.id],
      );
      assert(rewrittenTask, "leader cannot rewrite task content after creation");

      const closedTask = await c.query(
        `UPDATE admin_task SET state = 'done', done_by = $1, done_at = now() WHERE id = $2`,
        [ids.adminId, task.rows[0]!.id],
      );
      assert(closedTask.rowCount === 1, "leader can close a task as themselves");

      const forgedTask = await expectRlsDeny(c,
        `INSERT INTO admin_task (title, created_by) VALUES ('Synthetic forged task', $1)`,
        [ids.principalId],
      );
      assert(forgedTask, "admin cannot create a task attributed to another staff member");
    });

    await asRole(DB, { userId: ids.principalId, role: "principal" }, async (c) => {
      const visible = await c.query<{ id: string }>("SELECT id::text FROM approval_request");
      assert(visible.rowCount === 2, `principal sees requests assigned to principal and their own request (got ${visible.rowCount})`);
    });

    const clientId = randomUUID();
    const replayInput = {
      clientId,
      op: "attendance.mark",
      payload: { marks: [{ learnerId: ids.learnerBId, mark: "late" }] },
    };
    const replayPrincipal = { kind: "staff" as const, userId: ids.teacherId, role: "teacher" };
    const replay = await flushOutboxOp(DB, replayPrincipal, replayInput);
    assert(replay.state === "applied", "assigned-class attendance outbox replay applies");
    const replayEvidence = await school.query<{ mark: string; owner_id: string; audits: string }>(
      `SELECT a.mark::text, o.owner_id::text,
              (SELECT count(*)::text FROM audit_log l
               WHERE l.action = 'offline.flush' AND l.entity_id = $1::text) AS audits
       FROM attendance a JOIN sync_outbox o ON o.client_id = $1
       WHERE a.learner_id = $2 AND a.day = current_date`,
      [clientId, ids.learnerBId],
    );
    assert(
      replayEvidence.rowCount === 1 && replayEvidence.rows[0]?.mark === "late"
        && replayEvidence.rows[0]?.owner_id === ids.teacherId && replayEvidence.rows[0]?.audits === "1",
      "replay writes the mark, owner-scoped outbox row, and one audit record",
    );
    const duplicate = await flushOutboxOp(DB, replayPrincipal, replayInput);
    assert(duplicate.state === "duplicate", "replaying the same client operation is idempotent");

    await asRole(DB, { userId: ids.bursarId, role: "bursar" }, async (c) => {
      const hidden = await c.query("SELECT * FROM sync_outbox");
      assert(hidden.rowCount === 0, "another staff member cannot read the teacher's outbox record");
      const forgedOwner = await expectRlsDeny(c,
        `INSERT INTO sync_outbox (client_id, owner_id, endpoint, payload, applied_by)
         VALUES ($1, $2, 'spoof', '{}'::jsonb, $3)`,
        [randomUUID(), ids.teacherId, ids.bursarId],
      );
      assert(forgedOwner, "staff cannot insert an outbox record for another owner");
    });

    await asRole(DB, { userId: ids.bursarId, role: "bursar" }, async (c) => {
      const updateLearner = await c.query(
        "UPDATE learner SET first_name = 'Changed' WHERE id = $1",
        [ids.learnerAId],
      );
      assert(updateLearner.rowCount === 0, "bursar cannot directly change learner identity");

      const insertLearner = await expectRlsDeny(c,
        `INSERT INTO learner (admission_no, first_name, last_name, gender)
         VALUES ('BURSAR-FORBIDDEN', 'Not', 'Allowed', 'F')`,
        [],
      );
      assert(insertLearner, "bursar cannot directly insert a learner");

      const forgedLink = await expectRlsDeny(c,
        "INSERT INTO learner_guardian (learner_id, guardian_id) VALUES ($1, $2)",
        [ids.learnerBId, ids.guardianId],
      );
      assert(forgedLink, "bursar cannot directly create guardian-to-learner links");

      const updateLink = await c.query(
        `UPDATE learner_guardian SET relationship = 'other'
         WHERE learner_id = $1 AND guardian_id = $2`,
        [ids.learnerAId, ids.guardianId],
      );
      assert(updateLink.rowCount === 0, "bursar cannot directly change a guardian link");

      const hiddenAdmissions = await c.query("SELECT * FROM admission_inquiry");
      assert(hiddenAdmissions.rowCount === 0, "bursar cannot read admissions inquiries");

      const payrollTask = await c.query(
        `INSERT INTO admin_task (title, detail, due_on, source)
         VALUES ('Synthetic payroll reminder', 'Synthetic due date', CURRENT_DATE + 1, 'payroll') RETURNING id`,
      );
      assert(payrollTask.rowCount === 1, "bursar payroll route can emit a system reminder task");

      const fees = await c.query<{ learner_id: string }>("SELECT learner_id FROM fee_item");
      const a = fees.rows.filter((r) => r.learner_id === ids.learnerAId).length;
      const b = fees.rows.filter((r) => r.learner_id !== ids.learnerAId).length;
      assert(a >= 1 && b >= 1, `bursar sees fees of BOTH fixture learners (ADM-001: ${a}, others: ${b}, total ${fees.rowCount})`);
    });

    await asRole(DB, { userId: ids.counterId, role: "counter" }, async (c) => {
      const inquiry = await c.query<{ id: string }>(
        `INSERT INTO admission_inquiry (child_first, child_last, parent_name, phone)
         VALUES ('Synthetic', 'Applicant', 'Synthetic Parent', '254733000009')
         RETURNING id::text`,
      );
      assert(inquiry.rowCount === 1, "admissions counter can create an inquiry");

      const convertedLearner = await c.query<{ id: string }>(
        `INSERT INTO learner (admission_no, first_name, last_name, gender)
         VALUES ('COUNTER-ADM-001', 'Synthetic', 'Applicant', 'F') RETURNING id::text`,
      );
      assert(convertedLearner.rowCount === 1, "admissions counter can create the converted learner");

      const link = await expectRlsDeny(c,
        `INSERT INTO learner_guardian (learner_id, guardian_id) VALUES ($1, $2)`,
        [convertedLearner.rows[0]!.id, ids.guardianId],
      );
      assert(link, "admissions counter cannot directly create guardian links");
    });

    await asRole(DB, { userId: ids.principalId, role: "principal" }, async (c) => {
      const learner = await c.query(
        `INSERT INTO learner (admission_no, first_name, last_name, gender)
         VALUES ('PRINCIPAL-ADM-001', 'Synthetic', 'Principal', 'M')`,
      );
      assert(learner.rowCount === 1, "principal retains learner insert permission");

      const link = await c.query(
        `INSERT INTO learner_guardian (learner_id, guardian_id) VALUES ($1, $2)`,
        [(await c.query<{ id: string }>("SELECT id::text FROM learner WHERE admission_no = 'PRINCIPAL-ADM-001'")).rows[0]!.id, ids.guardianId],
      );
      assert(link.rowCount === 1, "principal retains guardian-link insert permission");

      const attendance = await c.query(
        `INSERT INTO attendance (learner_id, day, mark, marked_by)
         VALUES ($1, current_date, 'excused', $2)
         ON CONFLICT (learner_id, day) DO UPDATE
         SET mark = EXCLUDED.mark, marked_by = EXCLUDED.marked_by`,
        [ids.learnerCId, ids.principalId],
      );
      assert(attendance.rowCount === 1, "principal retains attendance correction permission across classes");

      const inquiry = await c.query(
        `INSERT INTO admission_inquiry (child_first, child_last, parent_name, phone)
         VALUES ('Principal', 'Inquiry', 'Synthetic Parent', '254733000010')`,
      );
      assert(inquiry.rowCount === 1, "principal retains admissions inquiry permission");
    });

    if (failures > 0) {
      console.error(`\n${failures} RLS assertion(s) FAILED`);
      throw new Error(`${failures} RLS assertion(s) failed`);
    } else {
      console.log("\nAll RLS assertions passed — isolation is real, not assumed.");
    }
  } finally {
    await closeAllPools();
    await stopEmbeddedPostgres();
  }
}

main().catch((err) => {
  console.error("[rls-test] failed:", err.message ?? err);
  process.exit(1);
});
