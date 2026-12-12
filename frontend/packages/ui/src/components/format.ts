/** Pretty-prints a compact money axis label, e.g. 4K / 8K / 1.2M. Server-safe. */
export function compactKes(cents: number): string {
  const v = cents / 100;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v % 1_000_000 === 0 ? 0 : 1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(v % 1_000 === 0 ? 0 : 1)}K`;
  return `${Math.round(v)}`;
}
