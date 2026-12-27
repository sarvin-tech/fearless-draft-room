"use client";
import { useScoutingData } from "@/components/useData";

export default function Method() {
  const { data } = useScoutingData();
  const bt = data?.model.backtest_2025_to_2026;
  return (
    <div className="card" style={{ maxWidth: 860 }}>
      <h1>Method</h1>
      <p className="sub">How the numbers are made, and what they can and cannot say.</p>
      <h2>Data</h2>
      <p>
        Official esports data from GRID (Sky&apos;s The Limit 2026 starter): LCK, LEC, LTA North/South and LCS series from {data?.range[0] ?? "2025"} to {data?.range[1] ?? "2026"}.
        A Python pipeline streams each series feed, takes the last full <code>seriesState</code> of every game, reads its 20 <code>draftActions</code>, and records which team
        took the first grubs, dragon, herald, tower and blood. Only games with a complete 20-action draft and GRID&apos;s <code>valid</code> flag are counted
        ({data?.windows.all.games ?? "…"} games). The app ships <b>aggregate counts only</b>; the raw feeds stay on the analyst&apos;s machine as the data licence requires.
      </p>
      <h2>Fearless</h2>
      <p>
        In {data?.fearless.seriesChecked ?? "…"} multi-game series, {data?.fearless.repeatPicks ?? "…"} champions were ever picked twice — the leagues in this data play hard Fearless.
        The Draft Room therefore locks every champion either team picked in an earlier game of the series. Bans do not carry over.
      </p>
      <h2>Ban targets</h2>
      <p>
        score = (½ overall pick rate + ½ pick rate in this series slot: game 1, 2 or 3+) × (0.5 + smoothed win rate) × (1 + ½ share of picks made in the first rotation).
        Win rates are smoothed toward 50% ((wins+3)/(picks+6)), so 2/2 never outranks 14/20. Champions picked fewer than twice are left out.
      </p>
      <h2>Pick suggestions</h2>
      <p>Our smoothed win rate × (0.3 + how often we play it). A warning appears when the opponent bans that champion in 25%+ of its games.</p>
      <h2>Indicative win chance</h2>
      <p>
        Team strength (smoothed log-odds of record) + 0.2 × the sum of each picked champion&apos;s smoothed win-rate log-odds, then a logistic curve.
        Trained on 2025 and tested on {bt?.testGames ?? "…"} unseen 2026 games, it picked the winner {bt?.accuracy != null ? Math.round(bt.accuracy * 100) : "…"}% of the time.
        That is a little better than a coin flip, so treat it as a rough guide to how a draft moves the odds, not a prediction.
      </p>
      <h2>Limits</h2>
      <ul>
        <li>Roles are not in the draft data, so suggestions are not role-aware.</li>
        <li>Patch changes are not modelled; use the 2026 window for the current meta.</li>
        <li>Small samples are shown with their counts — read the numbers, not just the ranking.</li>
      </ul>
    </div>
  );
}
