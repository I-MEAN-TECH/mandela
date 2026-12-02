import { redirect } from "next/navigation";

/** Legacy address kept for bookmarks; fee structures have one source of truth. */
export default function LegacyLeviesPage() {
  redirect("/app/money/fees");
}
