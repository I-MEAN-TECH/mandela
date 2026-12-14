import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as Picker from "./FilteredLearnerSelect";

(globalThis as typeof globalThis & { React: typeof React }).React = React;

const learners = [
  { id: "synthetic-a", name: "Synthetic Learner A", class: "Grade 5", stream: "Blue" },
  { id: "synthetic-b", name: "Synthetic Learner B", class: "Grade 5", stream: "Green" },
  { id: "synthetic-c", name: "Synthetic Learner C", class: "Grade 6", stream: "Blue" },
];

let failures = 0;

function assert(condition: boolean, message: string) {
  if (condition) console.log(`  ✓ ${message}`);
  else {
    failures += 1;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

console.log("\nFiltered learner picker contract");

const filterLearnerOptions = (Picker as typeof Picker & {
  filterLearnerOptions?: (
    options: typeof learners,
    filters: { search?: string; className?: string; stream?: string },
    selectedId?: string,
  ) => typeof learners;
}).filterLearnerOptions;

assert(typeof filterLearnerOptions === "function", "picker exposes the filtering behavior for regression checks");
if (filterLearnerOptions) {
  const filtered = filterLearnerOptions(learners, { search: "blue", className: "Grade 5", stream: "Blue" }, "synthetic-b");
  assert(filtered.map((learner) => learner.id).join(",") === "synthetic-b,synthetic-a", "search, class, and stream filters compose while retaining the selected learner");
}

const markup = renderToStaticMarkup(
  <Picker.FilteredLearnerSelect
    learners={learners}
    value="synthetic-a"
    onChange={() => undefined}
    size="touch"
  />,
);
const largeTargets = markup.match(/min-h-\[48px\]/g) ?? [];
assert(largeTargets.length >= 4, "touch-sized search, class, stream, and learner controls meet 48px");
const focusTargets = markup.match(/focus-visible:ring-2 focus-visible:ring-ink-700/g) ?? [];
assert(focusTargets.length >= 4, "touch-sized controls have a visible keyboard focus ring");

if (failures) process.exitCode = 1;
else console.log("Filtered learner picker contract passed.");
