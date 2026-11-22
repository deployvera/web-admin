import { useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { countOpenQuarantines } from "./abuse-signals";

/** Menü rozeti: bekleyen (açık block/quarantine) olay sayısı, 30 sn'de bir yenilenir; hata olursa rozet gizlenir. */
export function usePendingAbuse() {
  const state = useApi(() => api.adminAbuseSignals("OPEN").then((r) => r.signals), []);
  usePolling(() => void state.refresh(), 30_000);
  const count = state.data ? countOpenQuarantines(state.data) : null;
  const [pulse, setPulse] = useState(false);
  const previous = useRef<number | null>(null);
  useEffect(() => {
    if (count === null) return;
    const before = previous.current;
    previous.current = count;
    if (before === null || count <= before) { setPulse(false); return; }
    setPulse(true);
    const timer = window.setTimeout(() => setPulse(false), 6000);
    return () => window.clearTimeout(timer);
  }, [count]);
  return { count, pulse };
}
