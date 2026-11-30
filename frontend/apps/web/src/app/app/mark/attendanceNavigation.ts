export function attendanceClassHref(classId: number | string): string {
  return `/app/mark?classId=${encodeURIComponent(String(classId))}`;
}
