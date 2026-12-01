/** Relative widths for a billed-versus-collected comparison, using exact cents. */
export function termMoneyBarWidths(billedCents: string, collectedCents: string) {
  const parse = (value: string) => {
    try {
      const cents = BigInt(value);
      return cents > 0n ? cents : 0n;
    } catch {
      return 0n;
    }
  };
  const billed = parse(billedCents);
  const collected = parse(collectedCents);
  const max = billed > collected ? billed : collected;
  const width = (amount: bigint) => {
    if (amount === 0n || max === 0n) return 0;
    return Math.min(100, Math.max(2, Number((amount * 100n) / max)));
  };
  return { billed: width(billed), collected: width(collected) };
}
