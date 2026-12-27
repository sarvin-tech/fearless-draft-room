"use client";
import { useEffect, useState } from "react";
import type { ScoutingData } from "@/lib/types";

let cache: ScoutingData | null = null;
export function useScoutingData() {
  const [data, setData] = useState<ScoutingData | null>(cache);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (cache) return;
    fetch("/data/scouting.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: ScoutingData) => {
        cache = d;
        setData(d);
      })
      .catch((e) => setError(String(e)));
  }, []);
  return { data, error };
}

export const OUR_TEAM_NAME = "Cloud9 Kia";
