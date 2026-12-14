import { redirect } from "next/navigation";

/**
 * Exam entries moved into the Academics exams desk. The old People route
 * stays as a redirect so bookmarks and links keep working.
 */
export default function ExamEntriesPage() {
  redirect("/app/academics/exams?tab=entries");
}
