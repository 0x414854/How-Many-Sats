"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import styles from "./page.module.css";
import type { BitcoinSpotPrice } from "@/lib/bitcoin-price";

type Point = { date: string; price: number };
type HistoryResponse = { history: Point[]; source: string };
const PRESETS = [0.5, 1, 5, 10, 50, 100];
const LIVE_REFRESH_MS = 15_000;
const HISTORY_REFRESH_MS = 60 * 60_000;

function satsFor(amount: number, btcPrice: number) {
  return amount / btcPrice * 100_000_000;
}
function money(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(value);
}
function sats(value: number) {
  return Math.round(value).toLocaleString("en-US");
}
function btc(valueInSats: number) {
  return (valueInSats / 100_000_000).toLocaleString("en-US", {
    minimumFractionDigits: 8,
    maximumFractionDigits: 8
  });
}
function shortDate(value: string) {
  return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}
function fullDate(value: string) {
  return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}
function updatedTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short"
  }).format(new Date(value));
}

export default function HomeClient({ initialSpot }: { initialSpot: BitcoinSpotPrice | null }) {
  const [history, setHistory] = useState<Point[]>([]);
  const [historySource, setHistorySource] = useState("Coin Metrics");
  const [amount, setAmount] = useState("1");
  const [custom, setCustom] = useState(false);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [liveSpot, setLiveSpot] = useState<BitcoinSpotPrice | null>(initialSpot);
  const [liveError, setLiveError] = useState(false);
  const [priceDirection, setPriceDirection] = useState<"up" | "down">("up");
  const [pricePulse, setPricePulse] = useState(0);
  const previousPrice = useRef(initialSpot?.price ?? null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const historyRef = useRef(history);
  const indexRef = useRef(index);

  useEffect(() => { historyRef.current = history; }, [history]);
  useEffect(() => { indexRef.current = index; }, [index]);

  useEffect(() => {
    let active = true;
    const refreshHistory = async () => {
      try {
        const response = await fetch("/api/history", { cache: "no-store" });
        if (!response.ok) throw new Error("Bitcoin history is temporarily unavailable. Please try again shortly.");
        const data = await response.json() as HistoryResponse;
        if (!data.history?.length) throw new Error("No historical price data was returned.");
        if (!active) return;
        const previousHistory = historyRef.current;
        const previousIndex = indexRef.current;
        const wasAtLatest = previousHistory.length === 0 || previousIndex === previousHistory.length - 1;
        historyRef.current = data.history;
        setHistory(data.history);
        setHistorySource(data.source || "Coin Metrics");
        const selectedDate = previousHistory[previousIndex]?.date;
        const updatedIndex = selectedDate
          ? data.history.findIndex((point) => point.date === selectedDate)
          : -1;
        setIndex(wasAtLatest || updatedIndex < 0 ? data.history.length - 1 : updatedIndex);
        setError("");
      } catch (err: unknown) {
        if (active && historyRef.current.length === 0) {
          setError(err instanceof Error ? err.message : "Something went wrong.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void refreshHistory();
    };

    void refreshHistory();
    const interval = window.setInterval(refreshHistory, HISTORY_REFRESH_MS);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const updateSpotPrice = async () => {
      try {
        const response = await fetch("/api/spot", { cache: "no-store" });
        if (!response.ok) throw new Error("The live Bitcoin price is temporarily unavailable.");
        const nextSpot = await response.json() as BitcoinSpotPrice;
        if (!Number.isFinite(nextSpot.price) || nextSpot.price <= 0) {
          throw new Error("The live Bitcoin price response was invalid.");
        }
        if (!active) return;
        if (previousPrice.current !== null && nextSpot.price !== previousPrice.current) {
          setPriceDirection(nextSpot.price < previousPrice.current ? "up" : "down");
          setPricePulse((pulse) => pulse + 1);
        }
        previousPrice.current = nextSpot.price;
        setLiveSpot(nextSpot);
        setLiveError(false);
      } catch {
        if (active) setLiveError(true);
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void updateSpotPrice();
    };

    void updateSpotPrice();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void updateSpotPrice();
    }, LIVE_REFRESH_MS);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  const numericAmount = Math.max(0, Number(amount) || 0);
  const selected = history[index];
  const selectedSats = selected ? satsFor(numericAmount, selected.price) : 0;
  const liveSats = liveSpot ? satsFor(1, liveSpot.price) : 0;

  useEffect(() => {
    if (!playing || history.length === 0) return;
    timer.current = setInterval(() => {
      setIndex((previous) => {
        if (previous >= history.length - 1) {
          setPlaying(false);
          return previous;
        }
        return Math.min(previous + Math.max(1, Math.floor(history.length / 220)), history.length - 1);
      });
    }, 38);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [playing, history.length]);

  const chart = useMemo(() => {
    if (!history.length) return { path: "", min: 0, range: 1 };
    const logs = history.map((point) => Math.log10(Math.max(satsFor(numericAmount || 1, point.price), 1)));
    const min = Math.min(...logs);
    const max = Math.max(...logs);
    const range = max - min || 1;
    const path = logs.map((value, pointIndex) => {
      const x = pointIndex / Math.max(1, logs.length - 1) * 1000;
      const y = 12 + (1 - (value - min) / range) * 190;
      return `${pointIndex === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
    }).join(" ");
    return { path, min, range };
  }, [history, numericAmount]);

  const progress = history.length > 1 ? index / (history.length - 1) : 0;
  const markerY = selected
    ? 12 + (1 - (Math.log10(Math.max(selectedSats, 1)) - chart.min) / chart.range) * 190
    : 12;
  const setPreset = (value: number) => { setAmount(String(value)); setCustom(false); };

  return (
    <main className={styles.shell}>
      <nav className={styles.nav}>
        <a className={styles.brand} href="#"><span className={styles.coin}>₿</span> HOW MANY <b>SATS?</b></a>
        <div className={styles.liveBadge} title={liveSpot ? `Live BTC/USD from ${liveSpot.source}, updated ${updatedTime(liveSpot.updatedAt)}` : "Connecting to live BTC/USD"}>
          <span className={`${styles.liveDot} ${liveError ? styles.liveDotStale : ""}`} />
          <span className={styles.liveBadgeLabel}>$1 TODAY</span>
          <strong key={pricePulse} className={pricePulse ? styles[priceDirection] : ""}>{liveSpot ? `${sats(liveSats)} SATS` : "— SATS"}</strong>
        </div>
      </nav>

      <section className={styles.hero}>
        <div className={styles.eyebrow}><span /> THE BITCOIN TIME MACHINE</div>
        <h1>Your dollar,<br /><em>back in time.</em></h1>
        <p className={styles.intro}>Choose an amount and watch its satoshi power travel through Bitcoin history.</p>
      </section>

      <section className={styles.resultCard} aria-live={playing ? "off" : "polite"}>
        <div className={styles.resultTop}>
          <div>
            <span className={styles.historicalTag}>HISTORICAL PURCHASING POWER</span>
            <span className={styles.resultDate}>{selected ? fullDate(selected.date) : "Loading history…"}</span>
          </div>
          <button className={styles.playButton} onClick={() => { if (index >= history.length - 1) setIndex(0); setPlaying(!playing); }} disabled={loading || !!error}>
            <span>{playing ? "Ⅱ" : "▶"}</span> {playing ? "Pause" : "Play"}
          </button>
        </div>
        <div className={styles.resultCaption}>{money(numericAmount)} could have bought</div>
        <div className={styles.resultValues}>
          <div key={`${selected?.date ?? "loading"}-${numericAmount}`} className={`${styles.resultAmount} ${selected && !playing ? styles.historicalTick : ""}`} aria-live="off">
            {loading ? "—" : error ? "Unavailable" : <>{sats(selectedSats)} <span>SATS</span></>}
          </div>
          {!loading && !error && selected && (
            <div key={`btc-${selected.date}-${numericAmount}`} className={`${styles.resultBtc} ${!playing ? styles.historicalTick : ""}`}>
              <span className={styles.btcLabel}>BTC</span>
              <span className={styles.btcValue}>{btc(selectedSats)}</span>
            </div>
          )}
        </div>
        <div className={styles.resultFoot}>
          <span>Bitcoin price <strong>{selected ? money(selected.price) : "—"}</strong></span>
          <span>Daily reference · UTC</span>
        </div>
        {error && <p className={styles.error}>{error}</p>}
      </section>

      <section className={styles.amountPanel}>
        <div className={styles.panelLabel}>CHOOSE YOUR AMOUNT <span>USD</span></div>
        <div className={styles.presets}>
          {PRESETS.map((value) => (
            <button key={value} onClick={() => setPreset(value)} className={`${styles.preset} ${!custom && numericAmount === value ? styles.active : ""}`}>
              ${value < 1 ? value.toFixed(2) : value}
            </button>
          ))}
          <button onClick={() => setCustom(true)} className={`${styles.preset} ${custom ? styles.active : ""}`}>Custom</button>
        </div>
        {custom && <label className={styles.customInput}><span>$</span><input aria-label="Custom dollar amount" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Enter amount" /></label>}
      </section>

      <section className={styles.timelineSection}>
        <div className={styles.timelineHeading}>
          <div><span className={styles.sectionEyebrow}>THE WHOLE JOURNEY</span><h2>Bitcoin, day by day.</h2></div>
        </div>

        <div className={styles.chartWrap}>
          {history.length > 1 ? (
            <svg className={styles.chart} viewBox="0 0 1000 220" preserveAspectRatio="none" role="img" aria-label="Historical satoshi purchasing power chart">
              <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#f7931a" stopOpacity=".22"/><stop offset="100%" stopColor="#f7931a" stopOpacity="0"/></linearGradient></defs>
              {[55, 110, 165].map((y) => <line key={y} x1="0" x2="1000" y1={y} y2={y} stroke="rgba(255,255,255,.07)" strokeDasharray="4 8" />)}
              <path d={`${chart.path} L 1000 220 L 0 220 Z`} fill="url(#area)" />
              <path d={chart.path} fill="none" stroke="#f7931a" strokeWidth="2.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
              <line x1={progress * 1000} x2={progress * 1000} y1="0" y2="220" stroke="#fff" strokeOpacity=".55" strokeDasharray="4 5" />
              <circle cx={progress * 1000} cy={markerY} r="5" fill="#f7931a" stroke="#fff" strokeWidth="2" />
            </svg>
          ) : <div className={styles.chartEmpty}>{loading ? "Preparing the timeline…" : "Timeline unavailable."}</div>}
          <div className={styles.chartYears}><span>{history[0] ? shortDate(history[0].date) : "—"}</span><span>{history.length ? shortDate(history[history.length - 1].date) : "—"}</span></div>
        </div>

        <div className={styles.scrubber}>
          <input aria-label="Select a date in Bitcoin history" type="range" min="0" max={Math.max(0, history.length - 1)} value={index} onChange={(event) => { setPlaying(false); setIndex(Number(event.target.value)); }} disabled={!history.length} style={{ background: `linear-gradient(90deg, var(--orange) ${progress * 100}%, rgba(255,255,255,.12) ${progress * 100}%)` }} />
          <div className={styles.scrubberMeta}><span>FIRST MARKET DATA</span><span>{selected ? fullDate(selected.date).toUpperCase() : "—"}</span><span>{history.length ? `LATEST · ${shortDate(history[history.length - 1].date).toUpperCase()}` : "LATEST DATA"}</span></div>
        </div>
        <div className={styles.timelineActions}>
          <button onClick={() => { setIndex(0); setPlaying(false); }} disabled={!history.length}>← Back to the beginning</button>
          <button onClick={() => { setIndex(history.length - 1); setPlaying(false); }} disabled={!history.length}>Jump to latest data →</button>
        </div>
      </section>

      <footer className={styles.footer}>
        <span><b>₿</b> A tiny perspective shift.</span>
        <span>Historical daily prices · {historySource}{liveError ? " · live quote delayed" : ""}</span>
      </footer>
      <p className={styles.disclaimer}>For curiosity, not financial advice. Daily BTC/USD reference prices are shown only when published by the data source; first available market data begins July 18, 2010. The live $1 quote refreshes every 15 seconds.</p>
    </main>
  );
}
