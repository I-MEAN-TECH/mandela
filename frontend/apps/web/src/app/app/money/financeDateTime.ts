const SCHOOL_TIME_ZONE = "Africa/Nairobi";

function partsInSchoolTime(date: Date): Record<string, string> {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: SCHOOL_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );
}

export function formatNairobiDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time unavailable";
  return new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: SCHOOL_TIME_ZONE,
  }).format(date);
}

/** Format an instant for the browser's timezone-less datetime-local input. */
export function formatNairobiDateTimeInput(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = partsInSchoolTime(date);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** Convert a datetime-local wall time in Nairobi back to an ISO instant. */
export function nairobiDateTimeInputToIso(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const wallTimeAsUtc = Date.UTC(year!, month! - 1, day!, hour!, minute!);
  const calendarCheck = new Date(wallTimeAsUtc);
  if (
    calendarCheck.getUTCFullYear() !== year || calendarCheck.getUTCMonth() !== month! - 1 ||
    calendarCheck.getUTCDate() !== day || calendarCheck.getUTCHours() !== hour ||
    calendarCheck.getUTCMinutes() !== minute
  ) return null;

  const schoolParts = partsInSchoolTime(new Date(wallTimeAsUtc));
  const schoolWallTimeAsUtc = Date.UTC(
    Number(schoolParts.year), Number(schoolParts.month) - 1, Number(schoolParts.day),
    Number(schoolParts.hour), Number(schoolParts.minute),
  );
  const offsetMilliseconds = schoolWallTimeAsUtc - wallTimeAsUtc;
  return new Date(wallTimeAsUtc - offsetMilliseconds).toISOString();
}
