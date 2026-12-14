import { redirect } from "next/navigation";

/**
 * Classroom marking moved into Academics (no old UI at this address).
 * The teacher tab and any saved links keep working: the class id is carried
 * over so a bookmarked roll opens on the same class.
 */
export default async function MarkPage({
  searchParams,
}: {
  searchParams?: Promise<{ classId?: string; day?: string }>;
}) {
  const params = await searchParams;
  const q = new URLSearchParams();
  if (params?.classId) q.set("classId", params.classId);
  if (params?.day) q.set("day", params.day);
  const suffix = q.toString();
  redirect(`/app/academics/marking${suffix ? `?${suffix}` : ""}`);
}
