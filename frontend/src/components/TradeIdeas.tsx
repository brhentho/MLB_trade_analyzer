"use client";

import { api } from "@/lib/api";
import { money, rate } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";
import { ErrorState, LoadingRows } from "./States";
import { TeamMark } from "./TeamMark";
import type { Team } from "@/lib/types";

export function TradeIdeas({ teams, season, statsSeason, tax }: { teams: Team[]; season: number; statsSeason: number; tax: number }) {
  const ideas = useAsync(api.tradeIdeas, []);
  const clubs = new Map(teams.map(t => [t.abbrev, t]));
  return <section id="trade-ideas" aria-labelledby="trades-title" className="my-8 scroll-mt-4 border-t border-line pt-5">
    <h2 id="trades-title" className="font-display text-3xl font-bold">Trade ideas</h2>
    <p className="mt-1 max-w-prose text-sm text-ink-2">Compare lineup fit, playing time and payroll for both clubs. Model scenarios, not trade rumors.</p>
    {ideas.status === "error" ? <ErrorState message={ideas.error} onRetry={ideas.reload} /> :
      !ideas.data ? <LoadingRows label="Matching trade partners…" rows={3} /> :
      !ideas.data.length ? <p>No swaps clear the lineup, value and payroll checks in this snapshot.</p> :
      <>
      <nav aria-label="Compare trade targets" className="mt-4 lg:hidden">
        <div aria-hidden className="grid grid-cols-[minmax(0,1.3fr)_1fr_1fr] items-end gap-2 text-right text-xs text-ink-2">
          <span className="text-left">Trade target</span><span>{statsSeason} AVG vs. incumbent</span><span>{season} payroll change</span>
        </div>
        {ideas.data.map(t => <a key={t.buyer} href={`#trade-${t.buyer}`} className="grid min-h-11 grid-cols-[minmax(0,1.3fr)_1fr_1fr] items-center gap-2 border-b border-line py-2 text-right text-sm hover:bg-surface">
          <span className="text-left"><span className="flex items-center gap-1 text-xs text-ink-2"><TeamMark id={clubs.get(t.buyer)?.id} size={16}/>{t.buyer} · {t.slot}</span>{t.target}</span>
          <span className="tabular text-base font-semibold text-good"><span className="sr-only">{statsSeason} AVG vs. incumbent </span>+{rate(t.avg-t.incumbent_avg)}</span>
          <span className="tabular text-base font-semibold"><span className="sr-only">Estimated {season} payroll change </span>{t.delta > 0 ? "+" : ""}{money(t.delta,2)}</span>
        </a>)}
      </nav>
      <div className="mt-5 grid items-start gap-6 lg:grid-cols-3">
        {ideas.data.map(t => <article id={`trade-${t.buyer}`} key={t.buyer} className="min-w-0 scroll-mt-4 rounded-lg border border-line bg-surface px-5 pt-5 has-[details[open]]:border-accent/50 has-[details[open]]:shadow-[0_4px_18px_rgb(var(--accent)/0.08)]">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink-2"><TeamMark id={clubs.get(t.buyer)?.id} size={28}/>{clubs.get(t.buyer)?.name ?? t.buyer} receives · {t.slot}</p>
          <h3 className="mt-1 font-display text-3xl font-bold leading-tight">{t.target}</h3>
          <p className="mt-2 flex items-start gap-2 text-sm text-ink-2"><TeamMark id={clubs.get(t.seller)?.id} size={20}/><span>{t.seller} gets {t.return_name} · projected {t.role.includes("#") ? t.role : `starting ${t.role}`}</span></p>
          <dl className="my-5 grid grid-cols-2 gap-3 border-y border-line py-3">
            <div className="flex flex-col"><dt className="mt-1 text-xs text-ink-2">{statsSeason} AVG vs. incumbent</dt><dd className="tabular order-first font-display text-3xl font-bold leading-none text-good">+{rate(t.avg - t.incumbent_avg)}</dd></div>
            <div className="flex flex-col"><dt className="mt-1 text-xs text-ink-2">{season} payroll Δ (est.)</dt><dd className="tabular order-first font-display text-3xl font-bold leading-none">{t.delta > 0 ? "+" : ""}{money(t.delta, 2)}</dd></div>
          </dl>
          <p className="text-sm leading-relaxed">{t.bats === "L" ? "Left-handed hitter" : t.bats === "S" ? "Switch-hitter" : t.bats === "R" ? "Right-handed hitter" : "Hitter"}: <strong>{rate(t.avg)}</strong> in {t.pa} PA, versus {rate(t.incumbent_avg)} in {t.incumbent_pa} PA for {t.incumbent} at {t.slot}.</p>
          <details name="trade-proposals" className="mt-5 border-t border-line open:pb-5">
            <summary className="cursor-pointer py-3.5 text-sm font-semibold hover:text-accent">Return fit &amp; payroll<span className="sr-only"> for {t.target}</span></summary>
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
          </details>
        </article>)}
      </div></>}
    <p className="mt-3 max-w-prose text-xs text-ink-3">AVG uses full-season stats, not platoon splits. Young players come from 40-man rosters, not farm rankings.</p>
  </section>;
}
