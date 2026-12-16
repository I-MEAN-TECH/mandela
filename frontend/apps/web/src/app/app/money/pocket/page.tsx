import { requireSession, requireBootstrap, getPocketWallets, getLaundryCustody, getLearners } from "@/lib/api";
import { KpiCard, SerifHeader, Money } from "@mandela/ui";
import { BedDouble, Sun, Users, Wallet } from "lucide-react";
import { redirect } from "next/navigation";
import { AppLiveBar } from "../../LiveBar";
import { PocketClient } from "./PocketClient";
import { LaundryClient } from "./LaundryClient";

/**
 * Pocket money (boarding flank) — per-learner wallets the counter runs like
 * a bank till: top-ups in, purchases out, running balance, everything audited.
 */
export default async function PocketPage() {
  const me = await requireSession();
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  if (!["admin", "bursar", "counter"].includes(me.principal.role ?? "")) redirect("/app");

  const [p, l, learnersRes] = await Promise.all([getPocketWallets(), getLaundryCustody(), getLearners(5000)]);
  const learnerRows = "learners" in learnersRes ? learnersRes.learners : [];
  const learnerById = new Map(learnerRows.map((x) => [x.id, x]));
  const wallets = p && "wallets" in p ? p.wallets : [];
  const laundry = l && "rows" in l ? l.rows : [];
  const total = wallets.reduce((a, x) => a + Number(x.balance_cents), 0);
  const boarders = wallets.filter((x) => x.boarding);
  const outNow = laundry.filter((x) => x.out_at).length;

  return (
    <>
      <SerifHeader
        crumb="Finances"
        title="Pocket money"
        sub="Learner wallets run at the counter — honest balances, audited movements."
        actions={<AppLiveBar />}
      />

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard hot label="Held for learners" value={<Money cents={total} />} note="a liability, not income" icon={<Wallet size={18} strokeWidth={1.9} />} />
        <KpiCard label="Wallets" value={wallets.length} icon={<Users size={18} strokeWidth={1.9} />} />
        <KpiCard label="Boarders" value={boarders.length} note="weekly spenders" icon={<BedDouble size={18} strokeWidth={1.9} />} />
        <KpiCard label="Day scholars" value={wallets.length - boarders.length} icon={<Sun size={18} strokeWidth={1.9} />} />
      </div>

      <div className="mt-3.5">
        <PocketClient wallets={wallets} />
      </div>

      <div className="mt-3.5">
        <LaundryClient
          rows={laundry}
          boarders={boarders.map((w) => ({
            id: w.learner_id,
            name: w.learner,
            class: learnerById.get(w.learner_id)?.class ?? null,
            stream: learnerById.get(w.learner_id)?.stream ?? null,
          }))}
          outNow={outNow}
        />
      </div>
    </>
  );
}
