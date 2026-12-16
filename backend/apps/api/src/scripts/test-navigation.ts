import { DEFAULT_NAV, buildRoleNavigation } from "../web/queries.js";

let failures = 0;

function assert(condition: boolean, message: string) {
  if (condition) console.log(`  ✓ ${message}`);
  else {
    failures += 1;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

function main() {
  console.log("\nRole navigation contract");
  const nav = buildRoleNavigation([
    { role: "counter", module_key: "today", sees: true },
    { role: "counter", module_key: "money", sees: true },
    { role: "counter", module_key: "operations", sees: true },
    { role: "counter", module_key: "insights", sees: true },
    { role: "counter", module_key: "people", sees: false },
  ]);

  const counter = nav.counter ?? [];
  const admin = nav.admin ?? [];
  assert(counter.includes("Finances"), "A granted module tab stays visible");
  assert(!counter.includes("People"), "A sees=false matrix row hides that module tab");
  assert(counter.includes("Visitors"), "Role task tabs survive the matrix");

  const granted = buildRoleNavigation([
    { role: "counter", module_key: "today", sees: true },
    { role: "counter", module_key: "people", sees: true },
  ]);
  assert((granted.counter ?? []).includes("People"), "A sees=true matrix row adds that module tab");

  assert(
    JSON.stringify(admin) === JSON.stringify(DEFAULT_NAV.admin),
    "Admin always keeps every main module",
  );
  assert(admin.includes("Inbox") && admin.includes("Care"), "Admin navigation includes Care and Inbox");

  for (const [role, tabs] of Object.entries(nav)) {
    assert(tabs.length === new Set(tabs).size, `${role} navigation has no duplicate tabs`);
    const expectedLanding = role === "admin" ? "Overview" : role === "parent" ? "Home" : "Today";
    assert(tabs[0] === expectedLanding, `${role} starts at its dashboard overview`);
  }

  if (failures) process.exitCode = 1;
  else console.log("Role navigation contract passed.");
}

main();
