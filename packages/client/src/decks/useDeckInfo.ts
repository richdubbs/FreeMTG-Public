/**
 * What the deck library shows on each deck box besides what is stored: its colors (from the cards' data) and whether the format check passes. Both come
 * from the local server, batched so scrolling stays smooth even with large libraries; a failed lookup just leaves that box without the extra (the library
 * never claims a deck is legal without an answer).
 */
import { useEffect, useRef, useState } from 'react';
import type { Color } from '@openmtg/engine';
import type { CardSummary } from '@openmtg/server/api';
import type { DecksApi } from './context';
import { deckColors } from './look';
import { sectionCount, type Deck } from './model';
import { COLORS } from './stats';

export type Validity =
  | { kind: 'checking' }
  | { kind: 'empty' }
  | { kind: 'legal' }
  | { kind: 'illegal'; problems: number }
  | { kind: 'unchecked'; warnings: number }
  | { kind: 'unknown' };

export interface DeckInfo {
  /** Null until the cards' data has arrived. */
  colors: Color[] | null;
  validity: Validity;
  /** The deck's cover card, once its data has arrived (null: no cover, or the lookup failed: the box shows the card back). */
  cover: CardSummary | null;
}

const PARALLEL = 6;
const VISIBLE_PRIORITY = 6;
const FLUSH_INTERVAL_MS = 140;

const COMMANDER_FORMATS = new Set(['commander', 'duel', 'brawl']);

export function useDeckInfo(api: DecksApi, decks: Deck[] | null): ReadonlyMap<string, DeckInfo> {
  const [info, setInfo] = useState<ReadonlyMap<string, DeckInfo>>(new Map());
  // Card data and answers are kept for the life of the screen; a deck is asked about again only when it changed.
  const cards = useRef(new Map<string, CardSummary | null>());
  const known = useRef(new Map<string, CardSummary>());
  const done = useRef(new Map<string, string>());
  const staged = useRef(new Map<string, DeckInfo>());
  const key = decks ? decks.map((d) => `${d.id}@${d.updatedAt}`).join('|') : '';

  useEffect(() => {
    if (!decks) return;
    let alive = true;
    let dirty = false;
    let lastFlush = performance.now();
    let flushTimer: ReturnType<typeof setTimeout> | null = null;

    const flushNow = () => {
      if (flushTimer !== null) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      if (!alive || !dirty) return;
      dirty = false;
      lastFlush = performance.now();
      setInfo(new Map(staged.current));
    };

    const put = (id: string, patch: Partial<DeckInfo>, immediate = false) => {
      if (!alive) return;
      const cur = staged.current.get(id) ?? { colors: null, validity: { kind: 'checking' as const }, cover: null };
      staged.current.set(id, { ...cur, ...patch });
      dirty = true;
      if (immediate || performance.now() - lastFlush >= FLUSH_INTERVAL_MS) {
        flushNow();
      } else if (flushTimer === null) {
        flushTimer = setTimeout(flushNow, FLUSH_INTERVAL_MS);
      }
    };

    const lookup = async (names: string[]) => {
      const todo = names.filter((n) => !cards.current.has(n));
      if (!todo.length) return;
      const queue = [...todo];
      const worker = async () => {
        for (let n = queue.shift(); alive && n !== undefined; n = queue.shift()) {
          try {
            const c = (await api.card(n)).card;
            cards.current.set(n, c);
            known.current.set(n, c);
          } catch {
            cards.current.set(n, null);
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(PARALLEL, todo.length) }, worker));
    };

    void (async () => {
      for (let i = 0; i < decks.length; i++) {
        const d = decks[i]!;
        if (!alive) return;
        const stamp = `${d.updatedAt}`;
        if (done.current.get(d.id) === stamp) continue;

        const isPriority = i < VISIBLE_PRIORITY;
        let cover: CardSummary | null = null;
        if (d.cover) {
          await lookup([d.cover]);
          if (!alive) return;
          cover = cards.current.get(d.cover) ?? null;
          if (isPriority) put(d.id, { cover }, true);
        }

        if (sectionCount(d, 'main') + sectionCount(d, 'commander') === 0) {
          put(d.id, { cover, colors: [], validity: { kind: 'empty' } }, isPriority);
          done.current.set(d.id, stamp);
          continue;
        }

        if (isPriority) put(d.id, { cover, validity: { kind: 'checking' } }, true);

        let validity: Validity;
        try {
          const res = await api.validate(d, d.format);
          const problems = res.problems.filter((p) => p.severity !== 'note').length;
          validity =
            res.status === 'legal'
              ? { kind: 'legal' }
              : res.status === 'illegal'
                ? { kind: 'illegal', problems }
                : { kind: 'unchecked', warnings: problems };
        } catch {
          validity = { kind: 'unknown' };
        }
        if (!alive) return;

        let colors: Color[];
        if (d.commander.length > 0 && COMMANDER_FORMATS.has(d.format)) {
          await lookup([...new Set(d.commander.map((e) => e.name))]);
          if (!alive) return;
          const cmdSet = new Set<Color>();
          let allFound = true;
          for (const e of d.commander) {
            const c = known.current.get(e.name);
            if (!c) {
              allFound = false;
              break;
            }
            for (const col of c.colorIdentity) cmdSet.add(col);
          }
          if (allFound) {
            colors = COLORS.filter((c) => cmdSet.has(c));
          } else {
            await lookup([...new Set([...d.main, ...d.commander].map((e) => e.name))]);
            if (!alive) return;
            colors = deckColors(d, known.current);
          }
        } else {
          await lookup([...new Set([...d.main, ...d.commander].map((e) => e.name))]);
          if (!alive) return;
          colors = deckColors(d, known.current);
        }

        put(d.id, { cover, validity, colors }, isPriority);
        done.current.set(d.id, stamp);
      }
      flushNow();
    })();

    return () => {
      alive = false;
      if (flushTimer !== null) clearTimeout(flushTimer);
    };
    // `decks` is captured through `key`.
  }, [api, key]);

  return info;
}
