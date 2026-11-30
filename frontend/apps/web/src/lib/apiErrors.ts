const SERVER_FAILURE = "We couldn't save this change. Check the details and try again.";
const CLIENT_FAILURE = "This change couldn't be saved. Check the details and try again.";

export function getMutationError(status: number, body: unknown): string {
  if (status >= 500) return SERVER_FAILURE;

  const response = body && typeof body === "object"
    ? body as Record<string, unknown>
    : {};
  const detail = typeof response.error === "string"
    ? response.error
    : typeof response.message === "string" ? response.message : "";

  return detail.trim().slice(0, 240) || CLIENT_FAILURE;
}
