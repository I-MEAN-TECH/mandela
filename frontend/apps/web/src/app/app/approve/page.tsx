import { redirect } from "next/navigation";

/** Governance approvals live in the inbox; payment confirmation has one queue. */
export default function ApprovePage() {
  redirect("/app/inbox");
}
