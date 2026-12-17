import React from "react";

(globalThis as typeof globalThis & { React: typeof React }).React = React;

let failures = 0;

function assert(condition: boolean, message: string) {
  if (condition) console.log(`  ✓ ${message}`);
  else {
    failures += 1;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

function assertThrows(fn: () => unknown, message: string) {
  try {
    fn();
    assert(false, message);
  } catch {
    assert(true, message);
  }
}

async function main() {
  const { NAV_CHILDREN, TOP_LEVEL_ICONS, TAB_HREFS, childrenForRole, iconForChild, iconForTab, labelForRoleTab, tabToHref } = await import("./navModules");
  console.log("\nNavigation contract");

  const routes = new Map<string, string[]>();
  for (const [parent, children] of Object.entries(NAV_CHILDREN)) {
    for (const child of children) {
      assert(Boolean(child.icon), `${parent} / ${child.label} has an explicit icon`);
      assert(Boolean(iconForChild(child.label)), `${parent} / ${child.label} resolves through the strict icon registry`);
      const owners = routes.get(child.href) ?? [];
      owners.push(`${parent} / ${child.label}`);
      routes.set(child.href, owners);
    }
  }

  const financeRoutes = NAV_CHILDREN.Finances ?? [];
  assert(financeRoutes.some((child) => child.href === "/app/money"), "Finances opens its overview first");
  assert(financeRoutes.some((child) => child.href === "/app/money/fees"), "Finances contains fee setup");
  assert(financeRoutes.some((child) => child.href === "/app/money/invoices"), "Finances contains learner accounts");
  assert(!Object.hasOwn(NAV_CHILDREN, "Money") && !Object.hasOwn(NAV_CHILDREN, "Spend"), "Money and Spend no longer split financial navigation");

  const operationsChildren = NAV_CHILDREN.Operations ?? [];
  assert(operationsChildren.some((child) => child.label === "Operations overview" && child.href === "/app/operations"), "Operations opens its overview first");
  assert(operationsChildren.length === 10, "Operations exposes its overview and nine operational desks");

  const careChildren = NAV_CHILDREN.Care ?? [];
  const peopleChildren = NAV_CHILDREN.People ?? [];
  assert(tabToHref("Care") === "/app/care", "Care opens its own care landing desk");
  assert((NAV_CHILDREN.Care ?? []).some((child) => child.href === "/app/care/conduct"), "Care links Conduct & Welfare");
  assert((NAV_CHILDREN.Inbox ?? []).some((child) => child.href === "/app/inbox"), "Inbox groups approvals, messages and broadcast");
  assert(
    careChildren.some((child) => child.label === "Conduct & Welfare" && child.href === "/app/care/conduct"),
    "Care owns Conduct & Welfare at its canonical route",
  );
  assert(!peopleChildren.some((child) => child.label === "Conduct & Welfare"), "People does not duplicate Conduct & Welfare");
  assert(childrenForRole("Academics", "admin").some((c) => c.href === "/app/academics/curriculum"), "Admin sees every sub-module");
  assert(!childrenForRole("Academics", "teacher").some((c) => c.href === "/app/academics/curriculum"), "Teacher does not see admin-only sub-modules");
  assert(childrenForRole("Academics", "teacher").some((c) => c.href === "/app/academics/marking"), "Teacher sees classroom sub-modules");
  assert(!childrenForRole("Settings", "principal").some((c) => c.href === "/app/settings/health"), "Principal does not see admin-only School Health");

  for (const [href, owners] of routes) {
    assert(owners.length === 1, `${href} has one navigation owner; found ${owners.join(", ")}`);
  }

  const childIconKinds = new Map<unknown, string>();
  for (const [parent, children] of Object.entries(NAV_CHILDREN)) {
    for (const child of children) {
      const icon = child.icon as React.ReactElement;
      const label = `${parent} / ${child.label}`;
      const prior = childIconKinds.get(icon.type);
      assert(!prior, `${label} does not reuse ${prior ?? "another"} module icon`);
      childIconKinds.set(icon.type, label);
    }
  }

  const roleTabs = [
    "Today", "Overview", "Pay", "Homework", "Messages", "Profile", "Mark", "Class",
    "Collect", "Reconcile", "Levies", "Reports", "Approve", "Insights",
    "Broadcast", "Directory", "People", "Finances", "Settings", "Route",
    "Manifest", "Done", "Visitors", "Inquiries", "Calendar", "Rollcall",
    "Exeats", "Laundry", "My dorm", "Repairs", "Supplies", "My zones",
    "Issue/Return", "Catalogue", "Overdue", "Sections", "Points", "Events",
    "Department", "Marks", "Coverage",
  ];
  const iconKinds = new Map<unknown, string>();
  for (const label of roleTabs) {
    const icon = TOP_LEVEL_ICONS[label] as React.ReactElement | undefined;
    assert(Boolean(icon), `${label} has an explicit top-level icon`);
    if (!icon) continue;
    const prior = iconKinds.get(icon.type);
    assert(!prior, `${label} does not reuse ${prior ?? "another"} workflow icon`);
    iconKinds.set(icon.type, label);
  }

  const defaultTabs = [
    "Today", "Overview", "Home", "Pay", "Homework", "Messages", "Profile", "Mark", "Class",
    "Collect", "Reconcile", "Levies", "Reports", "Transport", "Visitors", "Inquiries",
    "Directory", "Finances", "People", "Academics", "Operations", "Care", "Insights",
    "Settings", "Approve", "Broadcast", "Hostel", "Laundry", "Facilities", "Store", "Library",
    "Sections", "Houses", "Events", "Exams", "Inbox",
  ];
  for (const tab of defaultTabs) {
    const href = tabToHref(tab);
    assert(href.startsWith("/app"), `${tab} resolves to an app route`);
    assert(Object.hasOwn(TAB_HREFS, tab), `${tab} has an explicit route owner`);
  }
  assertThrows(() => tabToHref("Unknown tenant module"), "unknown tabs cannot create a guessed, broken route");
  for (const role of ["admin", "principal", "bursar", "teacher", "counter", "driver", "dorm_parent", "janitor", "librarian", "patron", "hod"]) {
    assert(labelForRoleTab("Today", role) === "Overview", `${role} sees the shared Overview label`);
  }
  assert(labelForRoleTab("Today", "parent") === "Today", "guardian labels are not rewritten as staff Overview");
  assert(labelForRoleTab("Overview", "admin") === "Overview", "new Overview tab keeps its name");
  assert(tabToHref("Overview") === "/app", "Overview keeps the existing app landing route");
  assert(Boolean(iconForTab("Overview")), "Overview has an explicit navigation icon");

  const defaultIconKinds = new Map<unknown, string>();
  for (const tab of [...new Set([...roleTabs, ...defaultTabs])]) {
    const icon = TOP_LEVEL_ICONS[tab] as React.ReactElement | undefined;
    assert(Boolean(icon), `${tab} has an explicit active-role icon`);
    assert(Boolean(iconForTab(tab)), `${tab} never uses a generic icon fallback`);
    if (!icon) continue;
    const prior = defaultIconKinds.get(icon.type);
    assert(!prior, `${tab} does not share ${prior ?? "another"} active-role icon`);
    defaultIconKinds.set(icon.type, tab);
  }

  if (failures) process.exitCode = 1;
  else console.log("Navigation contract passed.");
}

void main();
