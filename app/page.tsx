"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useScoutingData, OUR_TEAM_NAME } from "@/components/useData";
import { insights, pct, banTargets, smoothedWinRate } from "@/lib/scout";
import { parseScoutParams, scoutQuery, type Win } from "@/lib/url";

export default function ScoutPage() {
  const { data, error } = useScoutingData();
  const [win, setWin] = useState<Win>("2026");
  const [teamId, setTeamId] = useState<string>("");
  const [sort, setSort] = useState<"p" | "bb" | "ba" | "wr">("p");
  const [urlReady, setUrlReady] = useState(false);

  // shareable state: read ?team=&win= once, then keep the URL in sync
  useEffect(() => {
    const p = parseScoutParams(window.location.search);
    setWin(p.win);
    setTeamId(p.teamId);
    setUrlReady(true);
  }, []);
  useEffect(() => {
    if (!urlReady) return;
    window.history.replaceState(null, "", window.location.pathname + scoutQuery(teamId, win));
  }, [teamId, win, urlReady]);

  const w = data?.windows[win];
  const teams = useMemo(() => (w ? Object.values(w.teams).sort((a, b) => a.name.localeCompare(b.name)) : []), [w]);
  const ours = teams.find((t) => t.name === OUR_TEAM_NAME);
  const team = (teamId && w?.teams[teamId]) || teams.find((t) => t.name === "FlyQuest") || teams.find((t) => t.name !== OUR_TEAM_NAME) || teams[0];

  if (error) return <p>Could not load data: {error}</p>;
  if (!w || !team) return <p className="muted">Loading scouting data…</p>;

  const champs = Object.entries(team.champs)
    .map(([name, c]) => ({ name, ...c, wr: smoothedWinRate(c.w, c.p) }))
    .filter((c) => (sort === "p" || sort === "wr" ? c.p > 0 : sort === "bb" ? c.bb > 0 : c.ba > 0))
    .sort((a, b) => (sort === "wr" ? b.wr - a.wr : (b[sort] as number) - (a[sort] as number)))
    .slice(0, 15);
  const maxV = Math.max(1, ...champs.map((c) => (sort === "wr" ? c.p : (c[sort] as number))));
  const targets = banTargets(team, 1, new Set(), 5);

  return (
    <>
      <h1>Opponent draft scouting</h1>
      <p className="sub">
        Pick an opponent. Every number shows its sample size. Data: {w.games} pro games ({win === "2026" ? "2026 season" : `${data!.range[0]} → ${data!.range[1]}`}),
        official esports data from GRID.
      </p>
      <div className="row" style={{ marginBottom: 16 }}>
        <select value={team.id} onChange={(e) => setTeamId(e.target.value)} aria-label="Team">
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name === OUR_TEAM_NAME ? `${t.name} (self-scout)` : t.name} · {t.games} games
            </option>
          ))}
        </select>
        <select value={win} onChange={(e) => setWin(e.target.value as Win)} aria-label="Window">
          <option value="2026">2026 season</option>
          <option value="all">2025 + 2026</option>
        </select>
        {ours && ours.id !== team.id && (
          <Link href={`/draft?opp=${team.id}&win=${win}`}>
            <button className="primary">Prep a Fearless series vs {team.name} →</button>
          </Link>
        )}
        {ours && ours.id !== team.id && (
          <button onClick={() => setTeamId(ours.id)}>Self-scout {OUR_TEAM_NAME}</button>
        )}
      </div>

      <div className="grid g3" style={{ marginBottom: 16 }}>
        <div className="card"><h3>Record</h3><div className="kpi">{team.wins}-{team.games - team.wins}</div><div className="muted small">{pct(team.wins, team.games)}% over {team.series} series</div></div>
        <div className="card"><h3>Games by series slot</h3><div className="kpi">{team.byGameNumber.join(" / ")}</div><div className="muted small">game 1 / game 2 / game 3+ (Fearless pool shrinks)</div></div>
        <div className="card"><h3>Champion pool</h3><div className="kpi">{Object.values(team.champs).filter((c) => c.p > 0).length}</div><div className="muted small">different champions picked</div></div>
      </div>

      <div className="grid g2">
        <div className="card">
          <h2>Key tendencies</h2>
          {insights(team).map((i) => (
            <div className="ins" key={i.title}><b>{i.title}</b><div>{i.detail}</div></div>
          ))}
        </div>
        <div className="card">
          <h2>Ban these first (game 1)</h2>
          <p className="muted small">Score = how often they pick it × smoothed win rate × first-rotation priority.</p>
          {targets.map((t, k) => (
            <div className="rec" key={t.champion}>
              <div><b>{k + 1}. {t.champion}</b> <span className="pill">{t.reason}</span><div className="muted small">{t.evidence}</div></div>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2>Champion table</h2>
          <div className="row small">
            Sort:
            {([["p", "picks"], ["wr", "win rate"], ["bb", "their bans"], ["ba", "banned vs them"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setSort(k)} className={sort === k ? "primary" : ""}>{l}</button>
            ))}
          </div>
        </div>
        <div className="tablewrap">
        <table>
          <thead><tr><th>Champion</th><th>Picks</th><th><span className="sr-only">Relative bar</span></th><th>Won</th><th>G1 / G2 / G3+</th><th>1st-rotation picks</th><th>Their bans</th><th>Banned vs them</th></tr></thead>
          <tbody>
            {champs.map((c) => (
              <tr key={c.name}>
                <td><b>{c.name}</b></td>
                <td>{c.p}/{team.games}</td>
                <td style={{ width: 120 }}><div className="bar"><span style={{ width: `${(100 * (sort === "wr" ? c.p : (c[sort] as number))) / maxV}%` }} /></div></td>
                <td>{c.p ? `${c.w}/${c.p} (${pct(c.w, c.p)}%)` : "-"}</td>
                <td>{c.g1} / {c.g2} / {c.g3}</td>
                <td>{c.p1}</td>
                <td>{c.bb}</td>
                <td>{c.ba}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </>
  );
}
