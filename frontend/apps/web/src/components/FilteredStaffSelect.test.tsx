import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as Picker from "./FilteredStaffSelect";

(globalThis as typeof globalThis & { React: typeof React }).React = React;

const staff = [
  { id: "synthetic-a", name: "Synthetic Staff A", role: "teacher", department: "Sciences" },
  { id: "synthetic-b", name: "Synthetic Staff B", role: "teacher", department: "Languages" },
  { id: "synthetic-c", name: "Synthetic Staff C", role: "bursar", department: "Finance" },
];

let failures = 0;

function assert(condition: boolean, message: string) {
  if (condition) console.log(`  ✓ ${message}`);
  else {
    failures += 1;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

console.log("\nFiltered staff picker contract");

const filtered = Picker.filterStaffOptions(staff, { search: "sciences", role: "teacher", department: "Sciences" }, "synthetic-c");
assert(filtered.map((s) => s.id).join(",") === "synthetic-c,synthetic-a", "search, role, and department filters compose while retaining the selected staff member");
const narrowed = Picker.filterStaffOptions(staff, { role: "teacher", department: "Languages" }, "synthetic-a");
assert(narrowed.map((s) => s.id).join(",") === "synthetic-a,synthetic-b", "selected staff member stays visible when filters hide them");

const markup = renderToStaticMarkup(
  <Picker.FilteredStaffSelect
    staff={staff}
    value="synthetic-a"
    onChange={() => undefined}
    size="touch"
  />,
);
const largeTargets = markup.match(/min-h-\[48px\]/g) ?? [];
assert(largeTargets.length >= 4, "touch-sized search, role, department, and staff controls meet 48px");
const focusTargets = markup.match(/focus-visible:ring-2 focus-visible:ring-ink-700/g) ?? [];
assert(focusTargets.length >= 4, "touch-sized staff controls have a visible keyboard focus ring");

if (failures) process.exitCode = 1;
else console.log("Filtered staff picker contract passed.");
