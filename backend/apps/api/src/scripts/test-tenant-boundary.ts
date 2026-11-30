import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Pool } from "pg";
import { AppModule } from "../app.module.js";
import { effectivePg, useEmbeddedPostgres } from "../config.js";
import { closeAllPools, getControlPool, getSchoolPool } from "../db/pool.js";
import { startEmbeddedPostgres, stopEmbeddedPostgres } from "../embedded-postgres.js";
import { applyMigrations, CONTROL_MIGRATIONS } from "../provisioner/migrator.js";
import { provisionSchool } from "../provisioner/provisioner.service.js";
import { hashPassword } from "../web/password.js";
import { issueToken } from "../web/queries.js";

/**
 * Phase 1 tenant-boundary regression — authenticated HTTP checks.
 *
 * Two disposable synthetic schools, real login tokens, real API routes and
 * real RLS-backed queries. Proves the API does not cross the school boundary
 * for reads or writes, that a session issued by school A cannot act in school
 * B, and that role/active changes in the staff row take effect on the very
 * next request of an already-issued session.
 *
 * Guarded: refuses shared/hosted databases, requires an explicit disposable
 * acknowledgement, unique names, and removes only its own temp directory.
 */

const SESSION_COOKIE = "mandela_session";
const SYNTHETIC_PASSWORD = "demo";
let failures = 0;

function assert(condition: boolean, label: string) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    failures++;
    console.error(`  ✗ FAIL: ${label}`);
  }
}

function guardEnvironment() {
  const dataPath = process.env.DEV_PG_DATA ?? "";
  const controlDb = process.env.POSTGRES_CONTROL_DB ?? "";
  const port = Number(process.env.DEV_PG_PORT);
  if (process.env.NODE_ENV !== "test" || !useEmbeddedPostgres || (process.env.POSTGRES_HOST ?? "") !== "") {
    throw new Error("Phase 1 tenant-boundary run requires NODE_ENV=test and embedded local Postgres; refusing shared or hosted databases");
  }
  if (process.env.PHASE1_TENANT_DISPOSABLE !== "yes") {
    throw new Error("Set PHASE1_TENANT_DISPOSABLE=yes only for a fresh cluster you will delete after this run");
  }
  if (!/^mandela_p1tb_control_[a-f0-9]{8,32}$/.test(controlDb)) {
    throw new Error("POSTGRES_CONTROL_DB must be a unique mandela_p1tb_control_<hex> database for this disposable run");
  }
  if (!path.isAbsolute(dataPath) || !/^mandela-p1tb-test-[a-f0-9]{8,32}$/.test(path.basename(dataPath))) {
    throw new Error("DEV_PG_DATA must be a unique absolute mandela-p1tb-test-<hex> directory");
  }
  if (!Number.isInteger(port) || port < 1024) {
    throw new Error("Set an explicit unprivileged DEV_PG_PORT for this disposable run");
  }
  return { dataPath, controlDb };
}

async function bootstrapControl(controlDb: string) {
  const server = new Pool({
    host: effectivePg.host,
    port: effectivePg.port,
    user: effectivePg.user,
    password: effectivePg.password,
    database: "postgres",
  });
  try {
    const exists = await server.query("SELECT datname FROM pg_database WHERE datname = $1", [controlDb]);
    if (!exists.rowCount) await server.query(`CREATE DATABASE ${controlDb}`);
    const rolesSql = fs.readFileSync(new URL("../../../../db/cluster/000_roles.sql", import.meta.url), "utf8");
    await server.query(rolesSql);
  } finally {
    await server.end().catch(() => undefined);
  }
  const control = await getControlPool();
  await applyMigrations(control, CONTROL_MIGRATIONS, controlDb);
}

type SeedIds = {
  teacherId: string;
  otherTeacherId: string;
  adminId: string;
  classId: number;
  otherClassId: number;
  learnerIds: string[];
  guardianId: string;
};

async function seedSchool(dbName: string, tag: string): Promise<SeedIds> {
  const db = getSchoolPool(dbName);
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const passwordHash = hashPassword(SYNTHETIC_PASSWORD);
    const upsertStaff = async (role: string, email: string, name: string, classes: string[]) => {
      const existing = await client.query<{ id: string }>("SELECT id FROM staff WHERE email = $1", [email]);
      if (existing.rowCount) {
        await client.query(
          "UPDATE staff SET role = $2, classes = $3, active = true, login_hash = $4 WHERE id = $1",
          [existing.rows[0]!.id, role, classes, passwordHash],
        );
        return existing.rows[0]!.id;
      }
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO staff (auth_user_id, full_name, email, phone, role, classes, active, login_hash)
         VALUES ($1, $2, $3, $4, $5, $6, true, $7) RETURNING id`,
        [`${tag}_${role}_${email.split("@")[0]}`, name, email, "254700990001", role, classes, passwordHash],
      );
      return inserted.rows[0]!.id;
    };

    const teacherId = await upsertStaff("teacher", `teacher1@${tag}.mandela.test`, `Teacher One ${tag}`, ["SYN-A"]);
    const otherTeacherId = await upsertStaff("teacher", `teacher2@${tag}.mandela.test`, `Teacher Two ${tag}`, ["SYN-B"]);
    const adminId = await upsertStaff("admin", `admin@${tag}.mandela.test`, `Admin ${tag}`, []);

    const upsertClass = async (code: string, name: string, teacher: string) => {
      const row = await client.query<{ id: number }>(
        `INSERT INTO class (code, name, level, stream, teacher_id, level_id)
         SELECT $1, $2, 'Grade 7', 'Blue', $3, lv.id
         FROM curriculum_level lv JOIN curriculum cu ON cu.id = lv.curriculum_id
         WHERE cu.code = 'cbe' AND lv.code = 'G7'
         ON CONFLICT (code) DO UPDATE SET teacher_id = EXCLUDED.teacher_id, name = EXCLUDED.name
         RETURNING id`,
        [code, name, teacher],
      );
      return row.rows[0]!.id;
    };
    const classId = await upsertClass("SYN-A", `Synthetic A ${tag}`, teacherId);
    const otherClassId = await upsertClass("SYN-B", `Synthetic B ${tag}`, otherTeacherId);

    const upsertLearner = async (admission: string, first: string, last: string, classIdValue: number) => {
      const row = await client.query<{ id: string }>(
        `INSERT INTO learner (admission_no, first_name, last_name, gender, class_id, boarding)
         VALUES ($1, $2, $3, 'F', $4, false)
         ON CONFLICT (admission_no) DO UPDATE SET class_id = EXCLUDED.class_id
         RETURNING id`,
        [admission, first, last, classIdValue],
      );
      return row.rows[0]!.id;
    };
    const learnerIds = [
      await upsertLearner(`ADM-${tag}-1`, "Amina", `Synthetic ${tag}`, classId),
      await upsertLearner(`ADM-${tag}-2`, "Brian", `Synthetic ${tag}`, classId),
      await upsertLearner(`ADM-${tag}-3`, "Cynthia", `Synthetic ${tag}`, otherClassId),
    ];

    const guardian = await client.query<{ id: string }>(
      `INSERT INTO guardian (full_name, phone, relationship, is_primary, wa_opt_in)
       VALUES ($1, $2, 'mother', true, false)
       ON CONFLICT (phone) DO UPDATE SET full_name = EXCLUDED.full_name RETURNING id`,
      [`Guardian ${tag}`, "254700990001"],
    );
    await client.query(
      "INSERT INTO learner_guardian (learner_id, guardian_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [learnerIds[0], guardian.rows[0]!.id],
    );

    // attendance is partitioned by month — create the partitions this run needs.
    for (const offset of [-1, 0, 1]) {
      const d = new Date();
      d.setUTCDate(1);
      d.setUTCMonth(d.getUTCMonth() + offset);
      const year = d.getUTCFullYear();
      const month = String(d.getUTCMonth() + 1).padStart(2, "0");
      const start = `${year}-${month}-01`;
      const next = new Date(Date.UTC(year, d.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
      // DDL cannot take bind parameters; these dates are built here, not user input.
      await client.query(`CREATE TABLE IF NOT EXISTS attendance_${year}_${month} PARTITION OF attendance FOR VALUES FROM ('${start}') TO ('${next}')`);
    }

    await client.query("COMMIT");
    return {
      teacherId,
      otherTeacherId,
      adminId,
      classId,
      otherClassId,
      learnerIds,
      guardianId: guardian.rows[0]!.id,
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

type Session = { cookie: string; userId: string };

async function login(baseUrl: string, host: string, email: string): Promise<Session> {
  const res = await fetch(`${baseUrl}/web/login/staff`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-mandela-host": host },
    body: JSON.stringify({ email, password: SYNTHETIC_PASSWORD }),
  });
  const body = (await res.json()) as { ok?: boolean; staff?: { id: string }; error?: string };
  const cookieHeader = res.headers.get("set-cookie") ?? "";
  const cookie = cookieHeader.split(";")[0] ?? "";
  if (!body.ok || !cookie.startsWith(`${SESSION_COOKIE}=`)) {
    throw new Error(`synthetic staff login failed for ${email}: ${body.error ?? res.status}`);
  }
  return { cookie, userId: body.staff?.id ?? "" };
}

async function call(
  baseUrl: string,
  host: string,
  route: string,
  options: { method?: "GET" | "POST"; session?: Session; body?: unknown } = {},
) {
  const headers: Record<string, string> = { "x-mandela-host": host };
  if (options.session) headers.cookie = options.session.cookie;
  if (options.body !== undefined) headers["content-type"] = "application/json";
  const res = await fetch(`${baseUrl}${route}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = { raw: text.slice(0, 120) };
  }
  return { status: res.status, body: json };
}

function errorOf(body: Record<string, unknown>): string {
  return typeof body.error === "string" ? body.error : "";
}

async function countRows(dbName: string, sql: string, params: unknown[]): Promise<number> {
  const r = await getSchoolPool(dbName).query<{ n: string }>(sql, params);
  return Number(r.rows[0]?.n ?? 0);
}

async function main() {
  const { dataPath, controlDb } = guardEnvironment();
  console.log("\nPhase 1 tenant-boundary authenticated HTTP checks");

  await startEmbeddedPostgres();
  let app: INestApplication | null = null;
  let failed = false;
  try {
    await bootstrapControl(controlDb);

    const suffix = controlDb.slice(-12);
    const slugA = `ph1a${suffix}`;
    const slugB = `ph1b${suffix}`;
    await provisionSchool({ name: `Synthetic Tenant A ${suffix}`, slug: slugA, county: "Nairobi", plan: "ubuntu", tier: "standard", admin: { name: "Synthetic Admin A", email: `owner-a@${suffix}.mandela.test`, phone: "254700990011" } });
    await provisionSchool({ name: `Synthetic Tenant B ${suffix}`, slug: slugB, county: "Nairobi", plan: "ubuntu", tier: "standard", admin: { name: "Synthetic Admin B", email: `owner-b@${suffix}.mandela.test`, phone: "254700990012" } });
    const dbA = `mandela_${slugA}`;
    const dbB = `mandela_${slugB}`;
    const seedA = await seedSchool(dbA, `a${suffix}`);
    const seedB = await seedSchool(dbB, `b${suffix}`);

    app = await NestFactory.create(AppModule, { logger: false });
    await app.listen(0, "127.0.0.1");
    const baseUrl = await app.getUrl();
    const hostA = `${slugA}.localhost`;
    const hostB = `${slugB}.localhost`;

    const teacherA = await login(baseUrl, hostA, `teacher1@a${suffix}.mandela.test`);
    const teacherA2 = await login(baseUrl, hostA, `teacher2@a${suffix}.mandela.test`);
    const teacherB = await login(baseUrl, hostB, `teacher1@b${suffix}.mandela.test`);
    const adminA = await login(baseUrl, hostA, `admin@a${suffix}.mandela.test`);
    assert(Boolean(teacherA.userId && teacherB.userId && adminA.userId), "synthetic staff can sign in through the real login route");

    // ---- read boundary -------------------------------------------------------
    const ownRoster = await call(baseUrl, hostA, `/web/roster/${seedA.classId}`, { session: teacherA });
    const ownRows = (ownRoster.body.roster as unknown[] | undefined) ?? [];
    assert(ownRows.length === 2, "teacher reads only their assigned class roster");

    const otherClass = await call(baseUrl, hostA, `/web/roster/${seedA.otherClassId}`, { session: teacherA });
    assert(((otherClass.body.roster as unknown[] | undefined) ?? []).length === 0, "teacher cannot read another class roster in the same school");

    const crossHost = await call(baseUrl, hostB, `/web/roster/${seedA.classId}`, { session: teacherA });
    assert(Boolean(errorOf(crossHost.body)) && !crossHost.body.roster, "school A session is rejected when the request resolves school B");

    const forgedHost = await call(baseUrl, hostA, `/web/roster/${seedA.classId}`, { session: teacherB });
    assert(Boolean(errorOf(forgedHost.body)) && !forgedHost.body.roster, "school B session plus a forged school A host still cannot read school A");

    const anonymous = await call(baseUrl, hostA, `/web/roster/${seedA.classId}`);
    assert(Boolean(errorOf(anonymous.body)) && !anonymous.body.roster, "an unauthenticated request cannot read a roster");

    // ---- write boundary -------------------------------------------------------
    const beforeA = await countRows(dbA, "SELECT count(*)::text AS n FROM attendance WHERE learner_id = $1", [seedA.learnerIds[0]]);
    const crossTenantWrite = await call(baseUrl, hostB, "/web/attendance", {
      method: "POST",
      session: teacherB,
      body: { marks: [{ learnerId: seedA.learnerIds[0], mark: "present" }] },
    });
    const afterA = await countRows(dbA, "SELECT count(*)::text AS n FROM attendance WHERE learner_id = $1", [seedA.learnerIds[0]]);
    assert(beforeA === afterA, "a school B session cannot write attendance for a school A learner");
    console.log(`    (cross-tenant write response: status=${crossTenantWrite.status} error=${errorOf(crossTenantWrite.body) || "none"} marked=${String(crossTenantWrite.body.marked ?? "n/a")})`);

    const otherClassWrite = await call(baseUrl, hostA, "/web/attendance", {
      method: "POST",
      session: teacherA2,
      body: { marks: [{ learnerId: seedA.learnerIds[0], mark: "present" }] },
    });
    const afterCrossClass = await countRows(dbA, "SELECT count(*)::text AS n FROM attendance WHERE learner_id = $1", [seedA.learnerIds[0]]);
    assert(afterCrossClass === beforeA, "a teacher cannot mark attendance for a learner outside their assigned class");
    console.log(`    (cross-class write response: status=${otherClassWrite.status} marked=${String(otherClassWrite.body.marked ?? "n/a")})`);

    const ownWrite = await call(baseUrl, hostA, "/web/attendance", {
      method: "POST",
      session: teacherA,
      body: { marks: [{ learnerId: seedA.learnerIds[0], mark: "present" }] },
    });
    const afterOwn = await countRows(dbA, "SELECT count(*)::text AS n FROM attendance WHERE learner_id = $1", [seedA.learnerIds[0]]);
    assert(ownWrite.body.ok === true && afterOwn === beforeA + 1, "the assigned teacher's attendance write still succeeds");

    // ---- current role / status on an already-issued session -------------------
    const retentionBefore = await call(baseUrl, hostA, "/web/admin/retention", {
      method: "POST",
      session: adminA,
      body: { backups: "Synthetic disposable tenant-boundary policy", exportWindowDays: 90 },
    });
    assert(!errorOf(retentionBefore.body), "an admin session can use an admin-only route");

    await getSchoolPool(dbA).query("UPDATE staff SET role = 'teacher' WHERE id = $1", [seedA.adminId]);
    const retentionAfter = await call(baseUrl, hostA, "/web/admin/retention", {
      method: "POST",
      session: adminA,
      body: { backups: "Synthetic disposable tenant-boundary policy", exportWindowDays: 90 },
    });
    assert(errorOf(retentionAfter.body).toLowerCase().includes("only admin"), "a downgraded session loses an admin-only route on its next request");
    const stillStaff = await call(baseUrl, hostA, "/web/whoami", { session: adminA });
    assert(stillStaff.body.authenticated === true && (stillStaff.body.principal as { role?: string } | undefined)?.role === "teacher", "the downgraded session continues with the current database role");

    await getSchoolPool(dbA).query("UPDATE staff SET active = false WHERE id = $1", [seedA.teacherId]);
    const inactive = await call(baseUrl, hostA, `/web/roster/${seedA.classId}`, { session: teacherA });
    assert(Boolean(errorOf(inactive.body)) && !inactive.body.roster, "a deactivated staff session is rejected on its next request");

    // ---- guardian boundary ---------------------------------------------------
    const guardianToken = issueToken({ kind: "guardian", guardianId: seedA.guardianId }, slugA);
    const guardianSession: Session = { cookie: `${SESSION_COOKIE}=${guardianToken}`, userId: seedA.guardianId };
    const guardianOwn = await call(baseUrl, hostA, "/web/guardian/profile", { session: guardianSession });
    assert(!errorOf(guardianOwn.body), "a guardian session reads its own profile in its school");
    const guardianCross = await call(baseUrl, hostB, "/web/guardian/profile", { session: guardianSession });
    assert(Boolean(errorOf(guardianCross.body)), "a guardian session cannot read a profile in another school");

    const guardianOnStaffRoute = await call(baseUrl, hostA, "/web/staff", { session: guardianSession });
    assert(Boolean(errorOf(guardianOnStaffRoute.body)) && !guardianOnStaffRoute.body.staff, "a guardian session cannot use a staff route");
  } catch (err) {
    failed = true;
    console.error("  ✗ RUN ABORTED:", err instanceof Error ? err.message : err);
  } finally {
    if (app) await app.close().catch(() => undefined);
    await closeAllPools().catch(() => undefined);
    await stopEmbeddedPostgres().catch(() => undefined);
    const resolved = path.resolve(dataPath);
    if (resolved.startsWith(os.tmpdir()) && /^mandela-p1tb-test-[a-f0-9]{8,32}$/.test(path.basename(resolved))) {
      fs.rmSync(resolved, { recursive: true, force: true });
      console.log(`  · removed disposable cluster ${resolved}`);
    } else {
      console.error(`  ✗ refused to remove unverified path ${resolved}`);
      failed = true;
    }
  }

  if (failures || failed) {
    console.error(`\n${failures} assertion(s) failed${failed ? "; run aborted" : ""}.`);
    process.exit(1);
  } else {
    console.log("\nAll tenant-boundary assertions passed.");
  }
}

void main();
