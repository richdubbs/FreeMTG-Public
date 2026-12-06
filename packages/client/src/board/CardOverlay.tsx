/**
 * What the board draws ON a permanent's card (replacing the chips under the card for these): the current power and toughness on
 * the card's own P/T corner, coloured when they differ from the printed values, the current loyalty or defense the same way, and every other counter as a
 * small icon with its number on the card's left edge. +1/+1 and -1/-1 counters are in a creature's P/T (CR 122.1a, 613.4c) and also get their own badge,
 * first and in green or red. The
 * text stays for screen readers and in each item's tooltip.
 *
 * Nothing here covers the artist and copyright line at the bottom edge of a picture (ARCHITECTURE.md "Card images"): the plate sits on the P/T box above
 * it and the counters on the art's left edge.
 */
import type { CardDef, Chars, GameObject } from '@openmtg/engine';
import { isTokenCopy } from './model';
import { SymbolGlyph, type CardSymbolItem } from './cardSymbols';

export type Tone = 'up' | 'down' | 'same';

export interface StatValue {
  text: string;
  tone: Tone;
}

export interface Overlay {
  /** Creatures: current power and toughness (CR 208.3, 613.4). */
  pt?: { power: StatValue; toughness: StatValue; title: string; printed?: string };
  /** Planeswalkers and battles: current loyalty (CR 306.5b) or defense (CR 310.4b) from their counters. */
  stat?: { kind: 'loyalty' | 'defense'; value: StatValue; title: string; printed?: string };
  counters: { name: string; n: number; icon: string; count: string; title: string }[];
  /** On-card keyword and battlefield state symbol badges. */
  symbols?: readonly CardSymbolItem[];
}

/** A small glyph per common counter (text presentation, never a colour emoji); others use their initial. */
const ICON: Record<string, string> = {
  charge: '⚡︎',
  time: '⧗',
  oil: '◉',
  shield: '◈',
  stun: '✕',
  lore: '❡',
  fade: '◌',
  age: '⌛︎',
  ice: '❄︎',
  page: '❏',
  quest: '★',
  level: '▲',
  '+1/+1': '+1/+1',
  '-1/-1': '−1/−1',
};

/** +1/+1 and -1/-1 counters show their name as the icon and a count only past one ("+1/+1 ×2"); others show their count always. */
const PT_COUNTERS = new Set(['+1/+1', '-1/-1']);

export function counterIcon(name: string): string {
  return ICON[name] ?? (name.replace(/[^A-Za-z]/g, '').charAt(0).toUpperCase() || '•');
}

const num = (v: string | undefined): number | null => (v !== undefined && /^-?\d+$/.test(v.trim()) ? Number(v) : null);

function tone(current: number | null, printed: number | null): Tone {
  if (current === null || printed === null || current === printed) return 'same';
  return current > printed ? 'up' : 'down';
}

const plural = (n: number, what: string) => `${n} ${what} counter${n === 1 ? '' : 's'}`;

/**
 * The printed values to compare with are the shown face's, and only while the permanent still has that face's name: a copy (CR 707.2) or a face-down
 * permanent (CR 708.2a, a 2/2 with no name) has other base values, so its numbers are drawn without a colour (the face-down 2/2 is compared with 2/2).
 */
export function overlayOf(o: GameObject, def: CardDef | null, face: number, chars: Chars | null, isCreature: boolean, copying = false): Overlay {
  const f = def?.faces[face] ?? def?.faces[0];
  // `copying`: a copy effect applies to it (CR 707.2); a token copy's values are the copiable values with the effect's exceptions (CR 707.9b; offspring's 1/1)
  const own = !!f && !copying && !isTokenCopy(o, def) && (o.faceDown ? false : !chars?.name || chars.name === f.name);
  const counters = Object.entries(o.counters).filter(([, n]) => n > 0);
  const out: Overlay = { counters: [] };
  const inPt = new Set<string>();
  if (isCreature && chars?.power !== undefined && chars.toughness !== undefined) {
    // a prototyped permanent's own power and toughness are the prototype's (CR 719.3b): its smaller numbers are not a lowering
    const base = o.prototyped === true && f?.prototype ? f.prototype : f;
    const basePower = o.faceDown ? 2 : own ? num(base!.power) : null;
    const baseToughness = o.faceDown ? 2 : own ? num(base!.toughness) : null;
    const power = num(chars.power);
    const toughness = num(chars.toughness);
    const changed = basePower !== null && baseToughness !== null && (power !== basePower || toughness !== baseToughness);
    const notes = counters.filter(([k]) => PT_COUNTERS.has(k)).map(([k, n]) => plural(n, k));
    out.pt = {
      power: { text: chars.power, tone: tone(power, basePower) },
      toughness: { text: chars.toughness, tone: tone(toughness, baseToughness) },
      title: `Power/toughness ${chars.power}/${chars.toughness}${notes.length ? ` (${notes.join(', ')})` : ''}${changed ? `, ${base !== f ? 'prototype' : 'printed'} ${basePower}/${baseToughness}` : ''}`,
      ...(changed ? { printed: `${basePower}/${baseToughness}` } : {}),
    };
  } else if (chars?.types.includes('Planeswalker') || chars?.types.includes('Battle')) {
    const kind = chars.types.includes('Planeswalker') ? 'loyalty' : 'defense';
    const n = o.counters[kind] ?? 0;
    const printed = own ? num(kind === 'loyalty' ? f!.loyalty : f!.defense) : null;
    inPt.add(kind);
    out.stat = {
      kind,
      value: { text: String(n), tone: tone(n, printed) },
      title: `${kind === 'loyalty' ? 'Loyalty' : 'Defense'} ${n}${printed !== null && printed !== n ? `, printed ${printed}` : ''}`,
      ...(printed !== null && printed !== n ? { printed: String(printed) } : {}),
    };
  }
  const ordered = [...counters.filter(([k]) => PT_COUNTERS.has(k)), ...counters.filter(([k]) => !PT_COUNTERS.has(k))];
  for (const [name, n] of ordered) {
    if (inPt.has(name)) continue;
    const count = PT_COUNTERS.has(name) ? (n > 1 ? `×${n}` : '') : String(n);
    out.counters.push({ name, n, icon: counterIcon(name), count, title: plural(n, name) });
  }
  return out;
}

/**
 * The card close-up's visible lines for what the board card shows only as icons and numbers: which counters the chips are (CR 122.1), and the printed
 * power/toughness, loyalty or defense behind a changed value (CR 208.3, 306.5b, 310.4b). The chips' and plates' tooltips are removed at run time.
 */
export function overlayLines(overlay: Overlay | null): { key: string; text: string; rule: string }[] {
  if (!overlay) return [];
  const out: { key: string; text: string; rule: string }[] = [];
  if (overlay.counters.length > 0) {
    out.push({ key: 'counters', text: `Counters: ${overlay.counters.map((c) => `${c.n} ${c.name}`).join(', ')}`, rule: 'CR 122.1: the round chips on the card, each with its count' });
  }
  if (overlay.pt?.printed !== undefined) out.push({ key: 'printedPt', text: `Printed power/toughness: ${overlay.pt.printed}`, rule: 'CR 208.3, 613: the plate shows the current values; green is raised, red lowered' });
  if (overlay.stat?.printed !== undefined) {
    out.push({ key: 'printedStat', text: `Printed ${overlay.stat.kind}: ${overlay.stat.printed}`, rule: '' });
  }
  return out;
}

/** The plate's glow: green when only raised, red when only lowered, amber when one is raised and the other lowered. */
function plateTone(a: Tone, b: Tone = 'same'): Tone | 'mixed' {
  if (a === b) return a;
  if (a === 'same') return b;
  if (b === 'same') return a;
  return 'mixed';
}

/** A small arrow after a number raised or lowered from the printed value, so the change reads without its green or red. */
function ToneMark({ tone }: { tone: Tone }) {
  if (tone === 'same') return null;
  return (
    <span className={`pt-mark pt-mark-${tone}`} aria-hidden="true">
      {tone === 'up' ? '\u25B2' : '\u25BC'}
    </span>
  );
}

/** True when `CardOverlay` draws something (with `pt` as passed to it). */
export function hasOverlay(overlay: Overlay | null, pt = true): overlay is Overlay {
  return !!overlay && (!!(pt && overlay.pt) || !!overlay.stat || overlay.counters.length > 0 || (overlay.symbols?.length ?? 0) > 0);
}

const MAX_BOARD_SYMBOLS = 8;

/** Counter kinds drawn on a board card before the rest fold into an "N more" chip (a card's height holds about four); the zoom shows them all. */
export const MAX_BOARD_COUNTERS = 4;

/** On a narrow card the +1/+1 and -1/-1 badges read "+3" / "−2" (the long name would be cut to nothing). */
function shortCount(name: string, n: number): string | null {
  if (name === '+1/+1') return `+${n}`;
  if (name === '-1/-1') return `\u2212${n}`;
  return null;
}

/**
 * The overlay itself, drawn inside the card's image box so it turns with the card when it is tapped (CR 701.26a). `id` lets the card's control name it in
 * `aria-describedby`, with the marker strip.
 */
export function CardOverlay({
  overlay,
  pt = true,
  id,
  maxSymbols = MAX_BOARD_SYMBOLS,
  maxCounters = Infinity,
}: {
  overlay: Overlay;
  /** Off where the card's own face already shows the current P/T (CompactFace). */
  pt?: boolean;
  id?: string;
  /** Cap on visible symbol badges on small board cards; the hover zoom shows all of them. */
  maxSymbols?: number;
  /**
   * Cap on counter kinds drawn on a board card: past it the last place is an "N more" chip naming the rest. A card too narrow for more than one badge
   * (board.css) shows the first kind with "…" after it for the others. Pointing at the card, or holding a finger on it, opens the zoom with every counter.
   */
  maxCounters?: number;
}) {
  const { counters, stat, symbols = [] } = overlay;
  const plate = pt ? overlay.pt : undefined;
  if (!hasOverlay(overlay, pt)) return null;
  const shownSymbols = symbols.length > maxSymbols ? symbols.slice(0, maxSymbols - 1) : symbols;
  const hiddenCount = symbols.length - shownSymbols.length;
  const shownCounters = counters.length > maxCounters ? counters.slice(0, Math.max(1, maxCounters - 1)) : counters;
  const restText = (from: number) =>
    `${counters.length - from} more kind${counters.length - from === 1 ? '' : 's'} of counter: ${counters
      .slice(from)
      .map((c) => c.title.replace(/ \(CR [^)]*\)$/, ''))
      .join(', ')} (point at the card or hold it to see them all)`;
  return (
    <div className="card-overlay" id={id}>
      {counters.length > 0 && (
        <ul className="card-counters" aria-label="Counters">
          {shownCounters.map((c) => (
            <li key={c.name} className="card-counter" data-counter={c.name} title={c.title}>
              <span className="card-counter-icon" aria-hidden="true">
                {c.icon}
              </span>
              {c.count && (
                <span className="card-counter-n" aria-hidden="true">
                  {c.count}
                </span>
              )}
              {shortCount(c.name, c.n) && (
                <span className="card-counter-short" aria-hidden="true">
                  {shortCount(c.name, c.n)}
                </span>
              )}
              <span className="sr-only">{c.title}</span>
            </li>
          ))}
          {shownCounters.length < counters.length && (
            <li className="card-counter card-counter-more" data-more="cap" title={restText(shownCounters.length)}>
              <span className="card-counter-n" aria-hidden="true">
                {counters.length - shownCounters.length} more
              </span>
              <span className="sr-only">{restText(shownCounters.length)}</span>
            </li>
          )}
          {counters.length > 1 && (
            <li className="card-counter-more" data-more="narrow">
              {restText(1)}
            </li>
          )}
        </ul>
      )}
      {shownSymbols.length > 0 && (
        <ul className="overlay-badges" aria-hidden="true">
          {shownSymbols.map((s) => (
            <li key={s.key} className={`overlay-badge${s.badgeText ? ' has-num' : ''}`} data-symbol={s.symbolId} data-tone={s.tone} title={`${s.title} — ${s.meaning}`}>
              <SymbolGlyph id={s.symbolId} />
              {s.badgeText && <span className="overlay-badge-num">{s.badgeText}</span>}
            </li>
          ))}
          {hiddenCount > 0 && (
            <li className="overlay-badge is-more" data-tone="keyword" title={`${hiddenCount} more symbols (hover card to see all)`}>
              <span className="overlay-badge-num">+{hiddenCount}</span>
            </li>
          )}
          {symbols.length > 3 && (
            <li className="overlay-badge is-more" data-more="column" data-tone="keyword" title={`${symbols.length - 2} more symbols (point at the card or hold it to see them all)`}>
              <span className="overlay-badge-num">+{symbols.length - 2}</span>
            </li>
          )}
          {symbols.length > 1 && (
            <li className="overlay-badge has-num is-narrow" data-more="narrow" data-symbol={symbols[0]!.symbolId} data-tone={symbols[0]!.tone} title={`${symbols[0]!.title} and ${symbols.length - 1} more (point at the card or hold it to see them all)`}>
              <SymbolGlyph id={symbols[0]!.symbolId} />
              {symbols[0]!.badgeText && <span className="overlay-badge-num">{symbols[0]!.badgeText}</span>}
              <span className="overlay-badge-rest">+{symbols.length - 1}</span>
            </li>
          )}
        </ul>
      )}
      {plate && (
        <span className="card-pt" title={plate.title} data-pt={`${plate.power.text}/${plate.toughness.text}`} data-tone={plateTone(plate.power.tone, plate.toughness.tone)}>
          <span className={`pt-${plate.power.tone}`} aria-hidden="true">
            {plate.power.text}
          </span>
          <ToneMark tone={plate.power.tone} />
          <span aria-hidden="true">/</span>
          <span className={`pt-${plate.toughness.tone}`} aria-hidden="true">
            {plate.toughness.text}
          </span>
          <ToneMark tone={plate.toughness.tone} />
          <span className="sr-only">{plate.title}</span>
        </span>
      )}
      {stat && (
        <span className={`card-pt card-${stat.kind}`} title={stat.title} data-pt={stat.value.text} data-tone={stat.value.tone}>
          <span className={`pt-${stat.value.tone}`} aria-hidden="true">
            {stat.value.text}
          </span>
          <ToneMark tone={stat.value.tone} />
          <span className="sr-only">{stat.title}</span>
        </span>
      )}
    </div>
  );
}
