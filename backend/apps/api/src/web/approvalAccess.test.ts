import assert from "node:assert/strict";
import {
  approvalDecisionError,
  approvalVisibilityClause,
  canManageAdminInbox,
  canReadAdminInbox,
} from "./approvalAccess.js";

assert.equal(canReadAdminInbox("admin"), true);
assert.equal(canReadAdminInbox("teacher"), true);
assert.equal(canReadAdminInbox("driver"), false);
assert.equal(canReadAdminInbox(null), false);
assert.equal(canManageAdminInbox("principal"), true);
assert.equal(canManageAdminInbox("bursar"), false);

assert.equal(
  approvalVisibilityClause("teacher"),
  "(a.requester_id = $1 OR a.decided_by = $1)",
  "non-leader staff can only see requests they raised or decided",
);
assert.equal(
  approvalVisibilityClause("admin"),
  "(a.requester_id = $1 OR a.decided_by = $1 OR (a.state = 'pending' AND a.approver_role = $2))",
  "a leader can see their own requests and pending requests assigned to their role",
);
assert.equal(approvalVisibilityClause("principal"), approvalVisibilityClause("admin"));

const pendingAdminRequest = { state: "pending", requesterId: "teacher-1", approverRole: "admin" };
assert.equal(approvalDecisionError("admin", "admin-1", pendingAdminRequest), null);
assert.equal(
  approvalDecisionError("principal", "principal-1", pendingAdminRequest),
  "this request is assigned to the other school leader",
);
assert.equal(approvalDecisionError("admin", "teacher-1", pendingAdminRequest), "you cannot decide your own request");
assert.equal(
  approvalDecisionError("admin", "admin-1", { ...pendingAdminRequest, state: "approved" }),
  "already approved",
);

console.log("Approval access checks passed.");
