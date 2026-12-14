import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as Care from "./ConductClient";
import type { CounsellingData } from "@/lib/api";

(globalThis as typeof globalThis & { React: typeof React }).React = React;

let failures = 0;

function assert(condition: boolean, message: string) {
  if (condition) console.log(`  ✓ ${message}`);
  else {
    failures += 1;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

console.log("\nCare Conduct & Welfare presentation contract");

const contract = Care as typeof Care & {
  DEFAULT_CARE_TASK?: string;
  CareTaskSwitcher?: React.ComponentType<{ selected: string; onSelect: (task: string) => void }>;
  getCounsellingView?: (data: CounsellingData) => { kind: string; cases?: unknown[] };
};

assert(contract.DEFAULT_CARE_TASK === "conduct", "Conduct is the initial Care task");
assert(typeof contract.CareTaskSwitcher === "function", "Care task switcher is available for focused rendering checks");

if (contract.CareTaskSwitcher) {
  const switcher = React.createElement(contract.CareTaskSwitcher, {
    selected: "conduct",
    onSelect: () => undefined,
  });
  const markup = renderToStaticMarkup(switcher);
  assert(markup.includes('role="group"') && markup.includes('aria-label="Care tasks"'), "task choices have a named group");
  assert((markup.match(/<button/g) ?? []).length === 2, "Conduct and Counselling are separate native buttons");
  assert(markup.includes('aria-pressed="true"'), "selected task is announced to assistive technology");
  assert((markup.match(/min-h-\[48px\]/g) ?? []).length === 2, "both task buttons meet the 48px touch target");
}

if (contract.getCounsellingView) {
  const restricted = contract.getCounsellingView({
    canOpen: false,
    stats: { open_ct: 1, referred_ct: 0, closed_ct: 0 },
    cases: [{
      id: "synthetic-case",
      learner_id: "synthetic-learner",
      learner: "Synthetic Learner",
      class_name: "Grade 5",
      status: "open",
      severity: "low",
      summary: "Synthetic confidential case detail",
      referral: null,
      opened_on: "2026-12-14",
      follow_up_on: null,
      closed_on: null,
      assigned_to: null,
      notes: [],
    }],
  });
  assert(restricted.kind === "restricted", "restricted counselling remains count-only");
  assert(!("cases" in restricted), "restricted view model does not expose case rows");
} else {
  assert(false, "counselling access view model is available for regression checks");
}

if (failures) process.exitCode = 1;
else console.log("Care Conduct & Welfare presentation contract passed.");
