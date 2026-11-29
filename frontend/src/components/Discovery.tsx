"use client";

import { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { money, num, rate } from "@/lib/format";
import type { Meta, Team, TradeIdea } from "@/lib/types";
import { useAsync, type AsyncState } from "@/lib/useAsync";
import { BargainField } from "./viz/BargainField";
import { ErrorState, LoadingRows } from "./States";

export type IdeasState = AsyncState<TradeIdea[]> & { reload: () => void };
const modes = ["Who’s blocked?", "Find an outlier", "Scout a role"] as const;
const linkStyle = "text-sm font-semibold text-accent hover:underline";

const positions: Record<string, string> = { SS: "shortstop", "1B": "first base", "2B": "second base", "3B": "third base", C: "catcher", LF: "left field", RF: "right field", CF: "center field", DH: "designated hitter" };

function BlockedStory({ idea, teams, season }: { idea: TradeIdea; teams: Team[]; season: number }) {
  const roster = useAsync(() => api.roster(idea.buyer), [idea.buyer]);
  if (roster.status === "error") return <ErrorState message={roster.error} onRetry={roster.reload}/>;
  if (!roster.data) return <LoadingRows label="Comparing depth charts…" rows={2}/>;
  const young = roster.data.players.find(p => p.name === idea.return_name);
  const starter = young && roster.data.players.find(p => p.id === roster.data?.evaluation.depth.lineup[young.position]);
  const buyer = roster.data.team.name;
  const seller = teams.find(t => t.abbrev === idea.seller)?.name ?? idea.seller;
  const position = young && (positions[young.position] ?? young.position);
  const speed = young?.ratings.speed;
  return <>
    <h2 className="max-w-3xl text-balance font-display text-4xl font-bold">Could a change of clubs give {idea.return_name} a chance to {idea.role.includes("#") ? "play" : "start"}?</h2>
    <div className="mt-4 max-w-prose space-y-2 text-sm leading-relaxed text-ink-2">
      <p><strong className="text-ink">{idea.return_name}</strong> is {idea.age}{position ? ` and plays ${position}` : ""} for the {buyer}.{young?.bats === "L" ? " He bats left-handed." : young?.bats === "R" ? " He bats right-handed." : young?.bats === "S" ? " He switch-hits." : ""}
        {speed != null && speed > 50 && ` His speed grades ${speed} on the 20–80 scouting scale, above the league average of 50.`}
        {young?.stats.avg != null && young.stats.pa != null && ` He hit ${rate(young.stats.avg)} in ${young.stats.pa} major-league plate appearances in ${season}${young.stats.pa < 100 ? " — too few to judge his bat" : ""}.`}</p>
      <p><strong className="text-ink">The opportunity:</strong> {starter ? `${starter.name} starts ahead of him for the ${buyer}.` : `He is outside the ${buyer}’ modeled active roster.`} In a hypothetical trade for {idea.target}, the model puts him {idea.role.includes("#") ? `in the ${idea.role.split(" #")[0]} group` : `in the starting lineup at ${positions[idea.role] ?? idea.role}`} for the {seller}, with team control estimated through {idea.control}.</p>
    </div>
    {young && starter && young.stats.pa != null && starter.stats.pa != null && (
      <figure className="mt-4 max-w-xl border-y border-line py-3">
        <figcaption className="mb-2 text-sm font-semibold">Playing time in {season} · MLB plate appearances</figcaption>
        {[young, starter].map(p => (
          <div key={p.id} className="grid grid-cols-[minmax(0,1.3fr)_minmax(2rem,2fr)_4ch] items-center gap-2 py-1 text-sm">
            <span>{p.name}</span>
            <span aria-hidden className="h-2 rounded bg-surface-2">
              <span className={`block h-full rounded ${p.id === young.id ? "bg-accent" : "bg-ink-3"}`}
                style={{width: `${100 * (p.stats.pa ?? 0) / Math.max(1, young.stats.pa ?? 0, starter.stats.pa ?? 0)}%`}} />
            </span>
            <strong className="tabular text-right">{p.stats.pa}</strong>
          </div>
        ))}
      </figure>
    )}
    <details className="mt-3"><summary className={`min-h-11 cursor-pointer py-3 ${linkStyle}`}>Compare depth charts</summary>
    <div className="mt-3 grid gap-4 border-t border-line pt-3 sm:grid-cols-2">
    {[[idea.buyer, starter ? `${starter.name} starts at ${young?.position}. ${idea.return_name} is outside the active roster.` : `${idea.return_name} is outside the modeled active roster.`],
      [idea.seller, `After the swap: ${idea.return_name} at ${idea.role}. ${idea.replacement} covers ${idea.slot} after ${idea.target} leaves.`]].map(([team, text]) =>
      <div key={team}><Link className={`inline-flex min-h-11 items-center ${linkStyle}`} href={`/lab/war-room?team=${team}`}>{team} War Room →</Link><p className="mt-1 text-sm text-ink-2">{text}</p></div>)}
  </div></details></>;
}

function Blocked({ ideas, teams, season }: { ideas: IdeasState; teams: Team[]; season: number }) {
  if (ideas.status === "error") return <ErrorState message={ideas.error} onRetry={ideas.reload}/>;
  if (!ideas.data) return <LoadingRows label="Finding blocked players…" rows={2}/>;
  const idea = ideas.data.find(t => !t.role.includes("#")) ?? ideas.data[0];
  if (!idea) return <p>No blocked-player swaps qualify in this snapshot.</p>;
  return <BlockedStory key={idea.buyer} idea={idea} teams={teams} season={season}/>;
}

function Outlier({ meta }: { meta: Meta }) {
  const pool = useAsync(() => api.players({group:"hitter"}), []);
  const [picked, setPicked] = useState<number | null>(null);
  if (pool.status === "error") return <ErrorState message={pool.error} onRetry={pool.reload}/>;
  if (!pool.data) return <LoadingRows label="Comparing salaries…" rows={3}/>;
  const perWin = meta.assumptions.dollars_per_war_m;
  const value = (p: typeof players[number]) => (p.proj_war ?? 0) * perWin - p.contract.salary_now;
  const players = pool.data.filter(p => p.proj_war != null && p.contract.control_through >= meta.plan_season);
  const top = [...players].sort((a,b) => value(b)-value(a))[0];
  if (!top) return <p>No comparable salaries and projections available.</p>;
  const peers = players.filter(p => p.position === top.position);
  const p = peers.find(x => x.id === picked) ?? top;
  return <div className="grid items-center gap-4 md:grid-cols-2"><div>
    <h2 className="font-display text-3xl font-bold">{top.name} stands apart at {top.position}</h2>
    <p className="mt-2 text-sm text-ink-2">Largest gap among hitters between projected win value and {meta.plan_season} salary at {money(perWin)} per win. Compare {peers.length} players at his position.</p>
    <label className="mt-4 block text-xs text-ink-2">Compare a peer
      <select className="mt-1 block max-w-full rounded border border-line bg-bg p-2 text-sm text-ink" value={p.id} onChange={e => setPicked(Number(e.target.value))}>{peers.map(x => <option key={x.id} value={x.id}>{x.name} · {x.team}</option>)}</select>
    </label><p className="tabular mt-2 text-sm">{num(p.proj_war)} projected sWAR · {money(p.contract.salary_now)} {p.contract.verified ? "reported" : "estimated"} salary</p>
  </div><BargainField players={peers} dollarsPerWar={perWin} height={215} selectedId={p.id} highlightIds={[top.id,p.id]} onSelect={setPicked}/></div>;
}

function Scout() {
  const [budget, setBudget] = useState(6);
  const results = useAsync(() => api.search({group:"pitcher", roles:["RP"], throws:["L"], control_min_years:2, salary_max:budget, sort:"war", descending:true, limit:3}), [budget]);
  return <><h2 className="font-display text-3xl font-bold">Find a lefty reliever under team control</h2>
    <label className="my-3 flex flex-wrap items-center gap-2 text-sm">At least 2 years of control · salary ceiling
      <select className="rounded border border-line bg-bg p-2 text-ink" value={budget} onChange={e=>setBudget(Number(e.target.value))}>{[2,4,6].map(n=><option key={n} value={n}>${n}M</option>)}</select>
    </label>
    {results.status === "error" ? <ErrorState message={results.error} onRetry={results.reload}/> : results.status === "loading" || !results.data ? <LoadingRows label="Scouting relievers…" rows={2}/> :
    <div aria-live="polite"><p className="text-xs text-ink-2">{results.data.total} matches · showing up to 3 by season sWAR</p>{results.data.results.map(({player:p})=><p key={p.id} className="border-b border-line py-2 text-sm"><Link className={linkStyle} href={`/lab/war-room?team=${p.team}`}>{p.name} · {p.team}</Link> · {money(p.contract.salary_now)} {p.contract.verified ? "reported" : "estimated"} · control through {p.contract.control_through}</p>)}</div>}
  </>;
}

export function Discovery({ meta, ideas, teams }: { meta: Meta; ideas: IdeasState; teams: Team[] }) {
  const [mode, setMode] = useState<typeof modes[number]>(modes[0]);
  return <section aria-label="Discover MLB" className="mt-5 rounded-lg border border-line bg-surface p-4 sm:p-6">
    <div role="group" aria-label="Discovery view" className="mb-5 flex flex-wrap gap-1">{modes.map(m=><button type="button" key={m} aria-pressed={mode===m} className={`min-h-10 rounded px-3 text-sm font-semibold ${mode===m?"bg-surface-2 text-ink":"text-ink-2 hover:underline"}`} onClick={()=>setMode(m)}>{m}</button>)}</div>
    {mode===modes[0]?<Blocked ideas={ideas} teams={teams} season={meta.stats_season}/>:mode===modes[1]?<Outlier meta={meta}/>:<Scout/>}
  </section>;
}
