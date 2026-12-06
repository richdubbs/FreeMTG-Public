/** Deck check and online fixes: the sideboard reading the deck check reports, search toggles, the by-hand rejection reason. */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '@openmtg/engine';
import { f1Adapter, type AdapterDeck } from '../src/formats-adapter';

const legal = { commander: 'legal' } as Record<string, string>;
const card = (name: string, extra: Partial<OracleCard> = {}): OracleCard => ({ name, layout: 'normal', type_line: 'Instant', oracle_text: '', color_identity: [], legalities: legal, ...extra }) as OracleCard;
const basic = (name: string) => card(name, { type_line: 'Basic Land — Plains', color_identity: [] });

describe('the deck check reports what it read from an MTGO-style sideboard', () => {
  const atraxa = card("Atraxa, Praetors' Voice", { type_line: 'Legendary Creature — Phyrexian Angel Horror', color_identity: ['W', 'U', 'B', 'G'] });
  const deck = (sideboard: OracleCard[]): AdapterDeck => ({
    main: [{ card: card('Sol Ring', { type_line: 'Artifact' }), count: 1 }, { card: basic('Plains'), count: 98 }],
    sideboard: sideboard.map((c) => ({ card: c, count: 1 })),
    commander: [],
    companion: [],
    unresolved: [],
  });

  it('a one-card sideboard read as the commander comes back as fromSideboard', () => {
    const r = f1Adapter().validate(deck([atraxa]), 'commander');
    expect('unknownFormat' in r).toBe(false);
    if ('unknownFormat' in r) return;
    expect(r.problems.map((p) => p.code)).toContain('commander-from-sideboard');
    expect(r.fromSideboard).toEqual({ commanders: ["Atraxa, Praetors' Voice"] });
  });

  it('nothing is reported when the sideboard is not read as a commander', () => {
    const r = f1Adapter().validate(deck([card('Lightning Bolt')]), 'commander');
    if ('unknownFormat' in r) throw new Error('format');
    expect(r.fromSideboard).toBeUndefined();
  });
});
