export interface ApprovalDecisionTarget {
  state: string;
  requesterId: string;
  approverRole: string;
}

const INBOX_READ_ROLES = new Set(["admin", "principal", "teacher", "bursar", "counter"]);

export function canReadAdminInbox(role: string | null | undefined): boolean {
  return role !== null && role !== undefined && INBOX_READ_ROLES.has(role);
}

export function canManageAdminInbox(role: string | null | undefined): boolean {
  return role === "admin" || role === "principal";
}

/** SQL visibility scope for the inbox. Bind userId at $1 and, for leaders, role at $2. */
export function approvalVisibilityClause(role: string): string {
  if (role !== "admin" && role !== "principal") {
    return "(a.requester_id = $1 OR a.decided_by = $1)";
  }

  return "(a.requester_id = $1 OR a.decided_by = $1 OR (a.state = 'pending' AND a.approver_role = $2))";
}

/** Return a safe refusal reason when this principal cannot decide the row. */
export function approvalDecisionError(
  role: string,
  userId: string,
  request: ApprovalDecisionTarget,
): string | null {
  if (request.state !== "pending") return `already ${request.state}`;
  if (request.requesterId === userId) return "you cannot decide your own request";
  if (request.approverRole !== role) return "this request is assigned to the other school leader";
  return null;
}
