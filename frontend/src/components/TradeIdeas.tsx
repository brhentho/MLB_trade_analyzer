"use client";

import { money, rate } from "@/lib/format";
import type { IdeasState } from "./Discovery";
import { ErrorState, LoadingRows } from "./States";
import { TeamMark } from "./TeamMark";
import type { Team } from "@/lib/types";
import wire from "@/lib/trade-wire.json";

function TradeCall({ run }: { run: typeof wire.runs[number] }) {
  const result = run.outcome === "deal" ? "Terms agreed" : run.outcome === "invalid_over_budget" ? "Blocked by budget" : "No deal";
  const labels: Record<string, string> = { original: "Offers original terms", counter_cash: `Counters with ${money(run.cash, 2)} cash`, accept: "Accepts terms", decline: "Walks away" };
  return <section aria-label="Simulated trade call" className="my-4 rounded border border-line p-3 text-sm">
    <h4 className="font-semibold">Simulated trade call · {result}</h4>
    <p className="mt-1 text-xs text-ink-2">Scenario: {run.buyer} can add at most {money(wire.cap)} in payroll. Not actual club policy.</p>
    <ol className="mt-2 divide-y divide-line">{run.turns.map(turn => <li key={turn.team} className="py-2">
      <strong>{turn.team} · {labels[turn.action]}</strong><p>{turn.reason}</p>
      {turn.reason !== turn.tradeoff && <p className="text-ink-2">Also weighed: {turn.tradeoff}</p>}
    </li>)}</ol>
    {run.cash > 0 && <p className="text-xs text-ink-2">The payroll table below shows the original offer, before the cash counter.</p>}
  </section>;
}

export function TradeIdeas({ teams, ideas, season, statsSeason, tax, snapshot }: { teams: Team[]; ideas: IdeasState; season: number; statsSeason: number; tax: number; snapshot: string }) {
  const clubs = new Map(teams.map(t => [t.abbrev, t]));
  return <section id="trade-ideas" aria-labelledby="trades-title" className="my-8 scroll-mt-4 border-t border-line pt-5">
    <h2 id="trades-title" className="font-display text-3xl font-bold">Trade ideas</h2>
    <p className="mt-1 max-w-prose text-sm text-ink-2">Compare lineup fit, playing time and payroll for both clubs. Model scenarios, not trade rumors.</p>
    {ideas.status === "error" ? <ErrorState message={ideas.error} onRetry={ideas.reload} /> :
      !ideas.data ? <LoadingRows label="Matching trade partners…" rows={3} /> :
      !ideas.data.length ? <p>No swaps clear the lineup, value and payroll checks in this snapshot.</p> :
      <div className="mt-3 divide-y divide-line border-y border-line">
        {ideas.data.map(t => <details name="trade-proposals" id={`trade-${t.buyer}`} key={t.buyer} className="open:bg-surface">
          <summary className="cursor-pointer px-2 py-2 text-sm hover:bg-surface-2">
            <span className="inline-grid w-[calc(100%-1.5rem)] grid-cols-[minmax(0,1fr)_auto] items-center gap-2 align-middle sm:grid-cols-[1fr_1fr_auto]">
              <span className="flex items-center gap-2"><TeamMark id={clubs.get(t.buyer)?.id}/><span><b>{t.target}</b> → {t.buyer}</span></span>
              <span className="col-start-1 row-start-2 flex items-center gap-2 sm:col-auto sm:row-auto"><TeamMark id={clubs.get(t.seller)?.id}/>{t.return_name} → {t.seller}</span>
              <span className="col-start-2 row-start-1 row-span-2 text-right sm:col-auto sm:row-auto"><b className="tabular">{t.delta>0?"+":""}{money(t.delta,2)}</b><small className="block text-ink-2">{t.buyer} payroll</small></span>
            </span>
          </summary>
          <div className="max-w-2xl p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink-2"><TeamMark id={clubs.get(t.buyer)?.id} size={28}/>{clubs.get(t.buyer)?.name ?? t.buyer} receives · {t.slot}</p>
          <h3 className="mt-1 font-display text-3xl font-bold leading-tight">{t.target}</h3>
          {wire.snapshot === snapshot && wire.runs.filter(r => r.buyer === t.buyer && r.seller === t.seller && r.target === t.target && r.return_name === t.return_name).map(r => <TradeCall key={r.buyer} run={r}/>)}
          <p className="mt-2 flex items-start gap-2 text-sm text-ink-2"><TeamMark id={clubs.get(t.seller)?.id} size={20}/><span>{t.seller} gets {t.return_name} · projected {t.role.includes("#") ? t.role : `starting ${t.role}`}</span></p>
          <dl className="my-5 grid grid-cols-2 gap-3 border-y border-line py-3">
            <div className="flex flex-col"><dt className="mt-1 text-xs text-ink-2">{statsSeason} AVG vs. incumbent</dt><dd className="tabular order-first font-display text-3xl font-bold leading-none text-good">+{rate(t.avg - t.incumbent_avg)}</dd></div>
            <div className="flex flex-col"><dt className="mt-1 text-xs text-ink-2">{season} payroll Δ (est.)</dt><dd className="tabular order-first font-display text-3xl font-bold leading-none">{t.delta > 0 ? "+" : ""}{money(t.delta, 2)}</dd></div>
          </dl>
          <p className="text-sm leading-relaxed">{t.bats === "L" ? "Left-handed hitter" : t.bats === "S" ? "Switch-hitter" : t.bats === "R" ? "Right-handed hitter" : "Hitter"}: <strong>{rate(t.avg)}</strong> in {t.pa} PA, versus {rate(t.incumbent_avg)} in {t.incumbent_pa} PA for {t.incumbent} at {t.slot}.</p>
            <p className="text-sm">{t.return_name}, {t.age}, rates {t.potential}/80 for potential and is outside {t.buyer}’s modeled active roster. {t.replacement} covers {t.slot} for {t.seller} after the swap.</p>
            <h4 className="mt-4 text-sm font-semibold">Estimated team control through</h4>
            <dl className="mt-1 text-sm">{[[t.target,t.target_control],[t.return_name,t.control]].map(([name,value]) =>
              <div key={name} className="flex justify-between gap-2"><dt>{name}</dt><dd className="tabular">{value ?? "Unknown"}</dd></div>)}</dl>
            <h4 className="mt-4 text-sm font-semibold">{statsSeason} glove rating · 20–80</h4>
            <dl className="mt-1 text-sm">{[[t.target,t.target_glove],[t.incumbent,t.incumbent_glove]].map(([name,value]) =>
              <div key={name} className="flex justify-between gap-2"><dt>{name}</dt><dd className="tabular">{value ?? "Not rated"}</dd></div>)}</dl>
            <table className="mt-5 w-full text-right text-sm">
              <caption className="mb-2 text-left font-semibold">{season} estimated payroll</caption>
              <thead className="border-b border-line text-xs text-ink-3"><tr><th className="py-1 text-left">Club</th><th>Before</th><th>After</th></tr></thead>
              <tbody>{([{team:t.buyer, before:t.buyer_before, change:t.delta}, {team:t.seller, before:t.seller_before, change:-t.delta}]).map(({team, before, change}) =>
                <tr key={team}><th scope="row" className="py-1 text-left">{team}</th><td className="tabular text-ink-2">{money(before)}</td><td className="tabular">{money(before + change)}</td></tr>)}</tbody>
            </table>
            <p className="mt-2 text-xs text-ink-2">{t.buyer} stays {money(tax - t.buyer_before - t.delta)} under the modeled tax line.</p>
          </div>
        </details>)}
      </div>}
    <p className="mt-3 max-w-prose text-xs text-ink-3">AVG uses full-season stats, not platoon splits. Young players come from 40-man rosters, not farm rankings.</p>
  </section>;
}
