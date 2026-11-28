"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { money, num, positionLabel, ratingKeys, RATING_LABELS } from "@/lib/format";
import { Fingerprint } from "./viz/Fingerprint";
import { TradeIdeas } from "./TradeIdeas";
import { TeamMark } from "./TeamMark";
import { useAsync } from "@/lib/useAsync";
import { ErrorState, LoadingRows } from "./States";

const clubUrl = (abbrev: string) => `/lab/war-room?team=${encodeURIComponent(abbrev)}`;

function PlayerLeaders({ season }: { season: number }) {
  const board = useAsync(() => Promise.all((["hitter", "pitcher"] as const).map(group =>
    api.search({ group, sort: "war", descending: true, limit: 5 })
  )), []);
  const max = Math.max(1, ...(board.data ?? []).flatMap(group => group.results.map(({ player }) => player.war)));
  return (
    <section id="players" aria-labelledby="player-leaders" className="mt-7 scroll-mt-4 border-t border-line pt-5">
      <h2 id="player-leaders" className="font-display text-3xl font-bold">Player leaders</h2>
      <p className="mt-1 text-sm text-ink-2">Ranked by {season} sWAR, StatSlugger’s estimate of wins above replacement.</p>
      {board.status === "error" ? <ErrorState message={board.error} onRetry={board.reload} /> : !board.data ? <LoadingRows label="Loading player leaders…" rows={5} /> : (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {board.data.map(({ results }, index) => {
            const lead = results[0]?.player;
            return <section key={index} className="min-w-0 rounded-lg border border-line bg-surface px-4 py-4 sm:px-5">
              <h3 className="text-sm font-semibold text-ink-2">{index === 0 ? "Position players" : "Pitchers"}</h3>
              {lead ? <>
                <div className="flex items-center justify-between gap-2 border-b border-line py-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-xs text-ink-2"><TeamMark id={lead.team_id} />No. 1 · {lead.team} · {positionLabel(lead)}</p>
                    <p className="mt-1 text-balance font-display text-2xl font-bold sm:text-3xl">{lead.name}</p>
                    <p className="tabular mt-1 font-display text-4xl font-bold leading-none text-accent">{num(lead.war)}</p>
                    <p className="mt-1 text-xs text-ink-2">{season} sWAR</p>
                  </div>
                  <figure className="shrink-0 text-center">
                    <Fingerprint group={lead.group} ratings={lead.ratings} size={112} labels />
                    <figcaption className="text-xs text-ink-3">20–80 ratings</figcaption>
                  </figure>
                </div>
                <details className="text-sm text-ink-2">
                  <summary className="cursor-pointer py-2 hover:text-ink">Ratings for {lead.name}</summary>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1 pb-2">{ratingKeys(lead.group).map(key =>
                    <div className="flex justify-between gap-1" key={key}><dt>{RATING_LABELS[key]}</dt><dd className="tabular">{lead.ratings[key] ?? "—"}</dd></div>)}</dl>
                </details>
                <ol aria-label="Ranked by season sWAR" className="mt-2">
                  {results.map(({ player }, rank) => <li key={player.id} className="grid min-h-11 grid-cols-[2ch_minmax(0,1fr)_auto] items-center gap-x-2 py-1 text-sm">
                    <span className="tabular text-ink-3">{rank + 1}</span>
                    <span className="flex items-center gap-2"><TeamMark id={player.team_id} size={18}/><span>{player.name} <span className="whitespace-nowrap text-xs text-ink-3">{player.team}</span></span></span>
                    <span className="tabular text-right text-lg font-semibold">{num(player.war)}</span>
                    <span aria-hidden className="col-start-2 col-end-4 h-1 rounded bg-surface-2"><span className={`block h-full rounded ${rank === 0 ? "bg-accent/70" : "bg-ink-3/60"}`} style={{width: `${Math.max(0, player.war) / max * 100}%`}} /></span>
                  </li>)}
                </ol>
              </> : <p className="mt-4 text-sm text-ink-2">No ranked players in this snapshot.</p>}
            </section>;
          })}
        </div>
      )}
    </section>
  );
}

export function LeagueOverview() {
  const { data, error, status, reload } = useAsync(() => Promise.all([api.meta(), api.teams()]), []);
  const [metric, setMetric] = useState<"war" | "payroll_now">("war");
  const [meta, teams] = data ?? [null, []];
  const leaders = [...teams].sort((a, b) => b[metric] - a[metric]).slice(0, 5);
  return (
    <main data-theme="warroom" className="min-h-screen bg-bg text-ink">
      <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-8">
        <a href="#overview" className="sr-only focus:not-sr-only focus:inline-block focus:p-2">Skip to league overview</a>
        <header className="flex flex-wrap items-center justify-between gap-x-4 border-b border-line py-2">
          <span className="font-display text-xl font-bold">StatSlugger</span>
          <nav aria-label="League overview sections" className="flex flex-wrap gap-x-4 text-sm text-ink-2">
            {[["#players","Players"], ["#trade-ideas","Trade ideas"], ["#clubs","Clubs"]].map(([href, label]) =>
              <a key={href} href={href} className="inline-flex min-h-11 items-center hover:text-ink hover:underline">{label}</a>)}
          </nav>
        </header>
        <h1 id="overview" tabIndex={-1} className="mt-8 scroll-mt-4 font-display text-5xl font-bold">MLB overview</h1>
        {status === "error" ? <ErrorState message={error} onRetry={reload} /> : !meta ? <LoadingRows label="Loading league snapshot…" rows={6} /> : (
          <>
            <p className="mt-2 text-sm text-ink-2">{meta.stats_season} season · {meta.plan_season} payroll outlook</p>
            <PlayerLeaders season={meta.stats_season} />
            <TradeIdeas teams={teams} season={meta.plan_season} statsSeason={meta.stats_season} tax={meta.assumptions.cbt_threshold_m} />
            <section aria-labelledby="leaders" className="my-8 grid gap-5 rounded-lg border border-line bg-surface p-5 md:grid-cols-[1fr_2fr]">
              <div>
                <h2 id="leaders" className="font-display text-3xl font-bold">Club leaders</h2>
                <p className="mt-2 max-w-xs text-sm text-ink-2">{metric === "war" ? `Top five clubs by estimated wins above replacement in ${meta.stats_season}.` : `Top five projected payrolls for ${meta.plan_season}, including estimated salaries.`}</p>
                <div role="group" aria-label="Rank clubs by" className="mt-4 flex gap-1">
                  {(["war", "payroll_now"] as const).map(key => (
                    <button key={key} type="button" aria-pressed={metric === key} onClick={() => setMetric(key)}
                      className={`min-h-10 rounded px-3 text-sm font-semibold ${metric === key ? "bg-surface-2 text-ink" : "text-ink-2 hover:underline"}`}>
                      {key === "war" ? "Team sWAR" : "Payroll"}
                    </button>
                  ))}
                </div>
              </div>
              <ol>
                {leaders.map((t, i) => <li key={t.id}>
                  <Link href={clubUrl(t.abbrev)} className="group grid min-h-11 grid-cols-[2ch_1fr_auto] items-center gap-x-3 py-1 text-sm">
                    <span className="tabular text-ink-3">{i + 1}</span><span className="flex items-center gap-2 font-semibold group-hover:underline"><TeamMark id={t.id}/>{t.name}</span>
                    <span className="tabular text-lg font-semibold">{metric === "war" ? num(t.war) : money(t.payroll_now, 1)}</span>
                    <span aria-hidden className="col-start-2 col-end-4 h-1 rounded bg-surface-2"><span className={`block h-full rounded ${i === 0 ? "bg-accent/70" : "bg-ink-3/60"}`} style={{width: `${Math.max(0, t[metric]) / Math.max(1, leaders[0]?.[metric] ?? 1) * 100}%`}} /></span>
                  </Link>
                </li>)}
              </ol>
            </section>
            <section id="clubs" aria-labelledby="club-title" className="scroll-mt-4">
              <h2 id="club-title" className="font-display text-3xl font-bold">Explore the clubs</h2>
              <div className="mt-3 grid items-start gap-3 md:grid-cols-2">
              {(["AL", "NL"] as const).map(league => <details key={league} className="rounded border border-line bg-surface">
                <summary className="cursor-pointer px-4 py-3 text-sm font-semibold hover:bg-surface-2">{league === "AL" ? "American" : "National"} League <span className="ml-2 font-normal text-ink-3">{teams.filter(t => t.league === league).length} clubs</span></summary>
                <div className="grid gap-x-3 gap-y-2 border-t border-line px-4 pb-3 sm:grid-cols-3">
                  {["East", "Central", "West"].map(division => <div key={division}>
                    <h3 className="my-2 text-xs font-semibold uppercase tracking-wide text-ink-3">{division}</h3>
                    {teams.filter(t => t.division === `${league} ${division}`).sort((a,b) => a.name.localeCompare(b.name)).map(t => (
                      <Link key={t.id} href={clubUrl(t.abbrev)} className="flex min-h-10 items-center gap-2 text-sm hover:text-accent hover:underline"><TeamMark id={t.id} size={18}/>{t.name}</Link>
                    ))}
                  </div>)}
                </div>
              </details>)}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
