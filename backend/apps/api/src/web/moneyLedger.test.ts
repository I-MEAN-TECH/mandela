import { buildPaymentLedgerQuery } from "./moneyLedger.js";

const query = buildPaymentLedgerQuery({
  page: 2,
  pageSize: 25,
  search: "R-100",
  className: "Grade 7 Blue",
  method: "mpesa",
  state: "confirmed",
  dateFrom: "2026-01-01",
  dateTo: "2026-03-31",
});

if (query.page !== 2 || query.pageSize !== 25) throw new Error("page metadata is retained");
if (!query.where.includes("p.receipt_no ILIKE $1")) throw new Error("search is parameterized");
if (!query.where.includes("cl.name = $2")) throw new Error("class filter reaches the database");
if (!query.where.includes("p.paid_at >= (($5::date)::timestamp AT TIME ZONE 'Africa/Nairobi')")) throw new Error("start date is inclusive in the school timezone");
if (!query.where.includes("p.paid_at < ((($6::date + 1))::timestamp AT TIME ZONE 'Africa/Nairobi')")) throw new Error("end date includes the full local date");
if (query.values[0] !== "%R-100%" || query.values[1] !== "Grade 7 Blue") throw new Error("filter values are passed separately");
if (query.values.at(-2) !== 25 || query.values.at(-1) !== 50) throw new Error("limit and offset are bounded and parameterized");

const bounded = buildPaymentLedgerQuery({ page: -1, pageSize: 500 });
if (bounded.page !== 0 || bounded.pageSize !== 100) throw new Error("pagination bounds prevent unbounded reads");
console.log("payment ledger query contract passed");
