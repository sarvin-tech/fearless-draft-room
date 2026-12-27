"use client";
import { useEffect, useMemo, useState } from "react";
import { useScoutingData, OUR_TEAM_NAME } from "@/components/useData";
import {
  DRAFT_ORDER, applyAction, exportMarkdown, fearlessLocked, finishGame, newSeries, nextStep, phaseOf, picksOf,
  score, seriesOver, setOurSide, undo, unavailable, type SeriesState,
} from "@/lib/draft";
import { allChampions, banTargets, pct, pickSuggestions, winProbability, type Evidence } from "@/lib/scout";
import type { Side } from "@/lib/types";

const KEY = "fdr-series-v1";
type Win = "2026" | "all";

export default function DraftRoom() {
  const { data, error } = useScoutingData();
  const [win, setWin] = useState<Win>("2026");
  const [series, setSeries] = useState<SeriesState | null>(null);
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [msg, setMsg] = useState("");

  const w = data?.windows[win];
  const teams = useMemo(() => (w ? Object.values(w.teams).sort((a, b) => a.name.localeCompare(b.name)) : []), [w]);
  const ours = teams.find((t) => t.name === OUR_TEAM_NAME);

  // initialise from URL (?opp=&win=) or saved series
  useEffect(() => {
    if (!data || series) return;
    const params = new URLSearchParams(window.location.search);
    const urlWin = params.get("win") as Win | null;
    const win0: Win = urlWin === "all" ? "all" : "2026";
    const ww = data.windows[win0];
    const us = Object.values(ww.teams).find((t) => t.name === OUR_TEAM_NAME);
    if (!us) return;
    const opp = params.get("opp");
    const saved = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    if (!opp && saved) {
      try {
        const s = JSON.parse(saved) as SeriesState & { win?: Win };
        if (data.windows[s.win ?? "2026"].teams[s.opponentId]) {
          setWin(s.win ?? "2026");
          setSeries(s);
          return;
        }
      } catch {}
    }
    setWin(win0);
    const fallback = Object.values(ww.teams).find((t) => t.name === "FlyQuest") ?? Object.values(ww.teams).find((t) => t.id !== us.id)!;
    setSeries(newSeries(us.id, opp && ww.teams[opp] ? opp : fallback.id, 3, "blue"));
  }, [data, series]);

  useEffect(() => {
    if (series) localStorage.setItem(KEY, JSON.stringify({ ...series, win }));
  }, [series, win]);

  if (error) return <p>Could not load data: {error}</p>;
  if (!w || !series || !ours) return <p className="muted">Loading draft room…</p>;

  const opp = w.teams[series.opponentId];
  const us = w.teams[series.ourTeamId] ?? ours;
  const game = series.games[series.current];
  const step = nextStep(game);
  const done = step >= 20;
  const turn = done ? null : DRAFT_ORDER[step];
  const ourTurn = turn ? turn.side === game.ourSide : false;
  const blocked = unavailable(series);
  const locked = fearlessLocked(series);
  const champs = allChampions(w);
  const known = new Set(champs);
  const picks = picksOf(game);
  const gameNumber = series.current + 1;
  const s = score(series);
  const over = seriesOver(series);

  let recTitle = "";
  let recs: Evidence[] = [];
  if (turn && opp) {
    if (ourTurn && turn.type === "ban") { recTitle = `Suggested bans vs ${opp.name}`; recs = banTargets(opp, gameNumber, blocked, 6); }
    else if (ourTurn) { recTitle = `Suggested picks for ${us.name}`; recs = pickSuggestions(us, opp, blocked, 6); }
    else if (turn.type === "pick") { recTitle = `${opp.name} likely picks`; recs = banTargets(opp, gameNumber, blocked, 6); }
    else {
      recTitle = `${opp.name} usually bans`;
      recs = Object.entries(opp.champs)
        .filter(([c, v]) => v.bb > 0 && !blocked.has(c))
        .sort((a, b) => b[1].bb - a[1].bb)
        .slice(0, 6)
        .map(([c, v]) => ({ champion: c, score: v.bb, reason: v.b1 >= v.b2 ? "phase-1 ban" : "phase-2 ban", evidence: `banned ${v.bb}/${opp.games} games (${pct(v.bb, opp.games)}%)` }));
    }
  }

  const act = (c: string) => {
    const r = applyAction(series, c, known);
    if (typeof r === "string") { setMsg(r === "unavailable" ? `${c} is not available (used, banned or Fearless-locked).` : r === "unknown-champion" ? `Unknown champion: ${c}` : "Draft is complete."); return; }
    setMsg(""); setQ(""); setSeries(r);
  };
  const reset = (oppId = series.opponentId, bestOf = series.bestOf) => setSeries(newSeries(us.id, oppId, bestOf, "blue"));
  const prob = opp && (picks.us.length || picks.them.length) ? winProbability(w, us, opp, picks.us, picks.them) : null;
  const filtered = champs.filter((c) => c.toLowerCase().includes(q.toLowerCase()));
  const sideTeam = (side: Side) => (side === game.ourSide ? us.name : opp?.name ?? "Opponent");

  const column = (side: Side) => (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2><span className={`pill ${side}`}>{side}</span> {sideTeam(side)}</h2>
      </div>
      {DRAFT_ORDER.map((a, i) => ({ a, i })).filter(({ a }) => a.side === side).map(({ a, i }) => (
        <div key={i} className={`slot ${game.actions[i] ? "filled" : ""} ${i === step ? "now" : ""}`}>
          <span><span className="k">{a.type === "ban" ? "BAN" : "PICK"} · {i + 1}</span> {game.actions[i] ?? ""}</span>
          {i === step && <span className="pill">now</span>}
        </div>
      ))}
    </div>
  );

  return (
    <>
      <h1>Fearless Draft Room</h1>
      <p className="sub">Plan a whole series: hard Fearless locks every champion already picked by either team, and every suggestion shows the games behind it.</p>

      <div className="card row" style={{ marginBottom: 16 }}>
        <label className="small muted">Opponent</label>
        <select value={series.opponentId} onChange={(e) => reset(e.target.value)} aria-label="Opponent">
          {teams.filter((t) => t.id !== us.id).map((t) => <option key={t.id} value={t.id}>{t.name} · {t.games} games</option>)}
        </select>
        <select value={series.bestOf} onChange={(e) => reset(series.opponentId, Number(e.target.value) as 1 | 3 | 5)} aria-label="Format">
          <option value={1}>Bo1</option><option value={3}>Bo3</option><option value={5}>Bo5</option>
        </select>
        <select value={win} onChange={(e) => { const nw = e.target.value as Win; setWin(nw); const t = data!.windows[nw].teams; if (!t[series.opponentId]) { const u = Object.values(t).find((x) => x.name === OUR_TEAM_NAME)!; setSeries(newSeries(u.id, Object.values(t).find((x) => x.id !== u.id)!.id, series.bestOf)); } }} aria-label="Window">
          <option value="2026">2026 data</option><option value="all">2025 + 2026 data</option>
        </select>
        <span className="small muted">Our side game {gameNumber}:</span>
        {(["blue", "red"] as Side[]).map((sd) => (
          <button key={sd} disabled={step > 0} className={game.ourSide === sd ? "primary" : ""} onClick={() => setSeries(setOurSide(series, sd))}>{sd}</button>
        ))}
        <button onClick={() => reset()}>Reset series</button>
        <button onClick={() => { navigator.clipboard?.writeText(window.location.origin + window.location.pathname + "?opp=" + series.opponentId + "&win=" + win); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); }}>{linkCopied ? "Link copied" : "Copy share link"}</button>
      </div>

      <div className="card row" style={{ marginBottom: 16, justifyContent: "space-between" }}>
        <div>
          <b>Game {gameNumber} of Bo{series.bestOf}</b> · score {us.name} {s.us}–{s.them} {opp?.name}
          <div className="muted small">
            {done ? "Draft complete — record the result to open the next game." : `${phaseOf(step)} · ${sideTeam(turn!.side)} (${turn!.side}) ${turn!.type}`}
            {" · "}Fearless-locked: {locked.size}
          </div>
        </div>
        {prob !== null && (
          <div style={{ minWidth: 260 }}>
            <div className="small">Indicative win chance {us.name}: <b>{Math.round(prob * 100)}%</b></div>
            <div className="prob" title="Team strength + smoothed champion win rates. Rough guide only."><span style={{ width: `${prob * 100}%`, background: "var(--accent)" }} /></div>
            <div className="muted small">model backtest: {Math.round((data!.model.backtest_2025_to_2026.accuracy ?? 0) * 100)}% correct on {data!.model.backtest_2025_to_2026.testGames} unseen 2026 games</div>
          </div>
        )}
        <div className="row">
          <button onClick={() => setSeries(undo(series))} disabled={step === 0}>Undo</button>
          {!over && <button disabled={!done} onClick={() => setSeries(finishGame(series, "us", game.ourSide))}>{us.name} won</button>}
          {!over && <button disabled={!done} onClick={() => setSeries(finishGame(series, "them", game.ourSide))}>{opp?.name} won</button>}
        </div>
      </div>
      {series.games.length > 1 && (
        <div className="row" style={{ marginBottom: 12 }}>
          {series.games.map((g, i) => (
            <button key={i} className={i === series.current ? "primary" : ""} onClick={() => setSeries({ ...series, current: i })}>
              Game {i + 1}{g.winner ? (g.winner === "us" ? " ✓" : " ✗") : ""}
            </button>
          ))}
        </div>
      )}
      {msg && <p className="pill warn" role="alert">{msg}</p>}

      <div className="draft" style={{ marginBottom: 16 }}>
        {column("blue")}
        {column("red")}
      </div>

      <div className="grid g2">
        <div className="card">
          <h2>{recTitle || "Draft complete"}</h2>
          {recs.length === 0 && turn && <p className="muted">No data-backed suggestion left (pool exhausted or small sample).</p>}
          {recs.map((r) => (
            <div className="rec" key={r.champion}>
              <div><b>{r.champion}</b> <span className={`pill ${r.reason.startsWith("opponent bans") ? "warn" : ""}`}>{r.reason}</span><div className="muted small">{r.evidence}</div></div>
              <button onClick={() => act(r.champion)} disabled={!turn}>{turn?.type ?? "-"}</button>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h2>Champions</h2>
            <form onSubmit={(e) => { e.preventDefault(); const exact = champs.find((c) => c.toLowerCase() === q.toLowerCase()) ?? (filtered.filter((c) => !blocked.has(c))[0]); if (exact) act(exact); }}>
              <input placeholder="Search & Enter…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search champion" disabled={done} />
            </form>
          </div>
          <div className="champs">
            {filtered.map((c) => (
              <button key={c} className={`champ ${blocked.has(c) ? "locked" : ""}`} disabled={done || blocked.has(c)} onClick={() => act(c)} title={locked.has(c) ? "Fearless-locked" : ""}>{c}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card">
          <h2>Fearless pool tracker</h2>
          {series.games.map((g, i) => {
            const p = picksOf(g);
            return (
              <div key={i} className="small" style={{ marginBottom: 8 }}>
                <b>Game {i + 1}</b> <span className="muted">({us.name} {g.ourSide})</span><br />
                {us.name}: {p.us.join(", ") || "-"}<br />{opp?.name}: {p.them.join(", ") || "-"}
              </div>
            );
          })}
          <p className="muted small">Locked for game {gameNumber}: {locked.size ? [...locked].sort().join(", ") : "none yet"}</p>
        </div>
        <div className="card">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h2>Export for staff</h2>
            <button onClick={() => { navigator.clipboard?.writeText(exportMarkdown(series, (id) => w.teams[id]?.name ?? id)); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied" : "Copy markdown"}</button>
          </div>
          <pre>{exportMarkdown(series, (id) => w.teams[id]?.name ?? id)}</pre>
        </div>
      </div>
    </>
  );
}
