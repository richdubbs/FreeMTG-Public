/**
 * The Home screen's automation panel (left side): the single "All cards" hero bar showing total rules-engine card coverage. The bar fills up when Home opens
 * and locks into a charged state once full.
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import measured from './coverage-stats.json';

export interface Counts {
  cards: number;
  full: number;
  partial: number;
  manual: number;
}
export interface CoverageStats {
  measured: string;
  revision: string;
  all: Counts;
  formats: (Counts & { key: string; label: string })[];
  standardSets: (Counts & { code: string; name: string; released: string })[];
  /** Sets not out yet, with their child sets: the cards known so far (notInIndex: known cards our card data does not have yet). */
  upcoming?: (Counts & { code: string; name: string; released: string; sets: string[]; notInIndex: number })[];
}

const pct = (c: Counts) => (c.cards ? (100 * c.full) / c.cards : 0);
const fmt = (n: number) => n.toLocaleString('en-US');

/** Reduced motion: the system setting or the UI profile's "Animated backgrounds" off (data-motion, profiles.ts). Also when the browser can't tell (tests). */
function stillMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
}

/** A number that counts up from 0 to `to` over `ms` after `delay` ms, eased like the bar it labels; the final value at once when motion is off. */
function useCountUp(to: number, ms: number, delay: number): number {
  const [still] = useState(stillMotion);
  const [v, setV] = useState(still ? to : 0);
  useEffect(() => {
    if (still) {
      setV(to);
      return;
    }
    let frame = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      setV(to * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, ms, delay, still]);
  return v;
}

function Bar({
  label,
  counts,
  size,
  delay,
  title,
  note,
}: {
  label: string;
  counts: Counts;
  size: 'hero' | 'big' | 'mid' | 'set';
  delay: number;
  title?: string;
  /** Replaces the "N of M cards" line under the bar. */
  note?: ReactNode;
}) {
  const p = pct(counts);
  const done = p >= 100;
  const shown = useCountUp(p, size === 'set' ? 1100 : 1700, delay);
  const togo = counts.cards - counts.full;
  const pctLabel = done && shown >= 99.95 ? '100%' : `${shown.toFixed(1)}%`;
  const delayVar = { '--hp-delay': `${delay}ms` } as CSSProperties;
  return (
    <div className={`hp-bar hp-${size}${done ? ' is-done' : ''}`} style={delayVar} title={title}>
      <div className="hp-label">
        <span className="hp-name">{label}</span>
        <span className="hp-pct">{pctLabel}</span>
      </div>
      <div
        className="hp-track"
        role="progressbar"
        aria-label={`${label}: cards fully automated`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(p * 10) / 10}
        aria-valuetext={`${done ? '100%' : `${p.toFixed(1)}%`}, ${fmt(counts.full)} of ${fmt(counts.cards)} cards`}
      >
        <div className="hp-fill" style={{ width: `${p}%`, animationDelay: `${delay}ms` }} />
      </div>
      {note ? (
        <div className="hp-count">{note}</div>
      ) : size !== 'set' && (
        <div className="hp-count">
          {fmt(counts.full)} of {fmt(counts.cards)} cards
          {togo > 0 ? <span className="hp-togo"> · {fmt(togo)} to go</span> : <span className="hp-complete"> · ✓ complete</span>}
        </div>
      )}
    </div>
  );
}

export function HomeProgress({ stats = measured as CoverageStats }: { stats?: CoverageStats }) {
  return (
    <aside className="home-progress hud-panel" aria-label="Card automation progress">
      <header className="hp-head">
        <h2 className="hp-title neon-title">Cards automated</h2>
      </header>
      <Bar label="All cards" counts={stats.all} size="hero" delay={250} />
    </aside>
  );
}
