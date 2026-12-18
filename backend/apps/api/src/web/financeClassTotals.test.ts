import assert from "node:assert/strict";
import { useEmbeddedPostgres } from "../config.js";
import { closeAllPools, getControlPool } from "../db/pool.js";
import { CLASS_COLLECTIONS_SQL } from "./queries.js";

// Use session-local tables in the development control database. Nothing is
// written to a school database, and the transaction is rolled back on exit.
if (!useEmbeddedPostgres) throw new Error("This check requires local embedded PostgreSQL");

const pool = await getControlPool();
const client = await pool.connect();
try {
  await client.query("BEGIN");
  await client.query(`
    CREATE TEMP TABLE term (id int, label text, starts_on date, ends_on date) ON COMMIT DROP;
    CREATE TEMP TABLE class (id int, code text, name text) ON COMMIT DROP;
    CREATE TEMP TABLE learner (id int, class_id int, status text) ON COMMIT DROP;
    CREATE TEMP TABLE consent (id int, choice text) ON COMMIT DROP;
    CREATE TEMP TABLE fee_item (id int, learner_id int, term_id int, amount bigint, is_optional boolean, consent_id int) ON COMMIT DROP;
    CREATE TEMP TABLE payments (id int, learner_id int, amount bigint, state text, paid_at timestamptz) ON COMMIT DROP;
    CREATE TEMP TABLE payment_allocation (payment_id int, fee_item_id int, amount bigint) ON COMMIT DROP;
    INSERT INTO term VALUES (1, 'Current', CURRENT_DATE - 1, CURRENT_DATE + 1);
    INSERT INTO class VALUES (1, 'G7', 'Grade 7'), (2, 'G8', 'Grade 8');
    INSERT INTO learner VALUES (1, 1, 'active'), (2, 1, 'active');
    INSERT INTO fee_item VALUES (1, 1, 1, 10000, false, null), (2, 2, 1, 10000, false, null);
    INSERT INTO payments VALUES
      (1, 1, 6000, 'confirmed', now() - interval '10 days'),
      (2, 1, 9000, 'confirmed', now()),
      (3, 2, 2000, 'confirmed', now()),
      (4, 2, 3000, 'pending', now());
    INSERT INTO payment_allocation VALUES (1, 1, 6000);
  `);
  const result = await client.query(CLASS_COLLECTIONS_SQL, [null]);
  assert.deepEqual(result.rows.map(({ class: name, billed_cents, paid_cents, pending_cents }) =>
    ({ name, billed_cents, paid_cents, pending_cents })), [
    { name: "Grade 7", billed_cents: "20000", paid_cents: "12000", pending_cents: "3000" },
    { name: "Grade 8", billed_cents: "0", paid_cents: "0", pending_cents: "0" },
  ]);
  await client.query(`
    INSERT INTO term VALUES (2, 'Previous', CURRENT_DATE - 30, CURRENT_DATE - 20);
    INSERT INTO fee_item VALUES (3, 2, 2, 5000, false, null);
    INSERT INTO payments VALUES (5, 2, 1500, 'confirmed', now() - interval '25 days');
  `);
  const previous = await client.query(CLASS_COLLECTIONS_SQL, [2]);
  assert.equal(previous.rows[0].term_label, "Previous");
  assert.equal(previous.rows[0].billed_cents, "5000");
  assert.equal(previous.rows[0].paid_cents, "1500");
  assert.equal(previous.rows[0].pending_cents, "0");
  console.log("Finance class totals passed for cross-term allocation, excess payment and pending receipt");
} finally {
  await client.query("ROLLBACK").catch(() => undefined);
  client.release();
  await closeAllPools();
}
