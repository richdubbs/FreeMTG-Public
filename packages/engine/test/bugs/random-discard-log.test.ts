/**
 * Cards moved by an opponent's effect, as each player's log tells it (CR 400.2): a discard at random says it was at random (CR 701.9b), a chosen discard
 * does not; the discarded cards are named to everyone (a graveyard is public); the cards an opponent draws are named only to that opponent.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const ROCK = card('Test Rock', 'Artifact', '');
const GEM = card('Test Gem', 'Artifact', '');
const HYMN = card('Test Hymn', 'Sorcery', 'Target player discards two cards at random.');
const ROT = card('Test Rot', 'Sorcery', 'Target player discards two cards.');
const GIFT = card('Test Gift', 'Sorcery', 'Target opponent draws two cards.');

/** Alice casts `spell` at Bob (three cards in hand); Bob chooses his own discard; returns the new lines as each player reads them. */
function atBob(spell: string): { p1: string[]; p2: string[] } {
  let s: GameState = scenario([], { p1: { hand: [spell] }, p2: { hand: ['Test Rock', 'Test Gem', 'Test Rock'], library: ['Test Gem', 'Test Gem'] }, defs: [ROCK, GEM, HYMN, ROT, GIFT] });
  const at = s.log.length;
  s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
  if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) {
    if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (s.pending as { options: string[] }).options.slice(0, 2) });
    else s = pass(s);
  }
  const lines = (v: 'p1' | 'p2') => viewFor(s, v).log.slice(at).map((l) => l.text);
  return { p1: lines('p1'), p2: lines('p2') };
}

describe('the log of cards moved by an opponent\'s effect', () => {
  it('CR 701.9b: a discard at random says so, and names the cards to both players', () => {
    const { p1, p2 } = atBob('Test Hymn');
    for (const lines of [p1, p2]) expect(lines.filter((t) => /^Test Hymn resolves: Bob discards Test (Rock|Gem), Test (Rock|Gem) at random\.$/.test(t))).toHaveLength(1);
  });
  it('CR 701.9a: a discard the player chose does not say "at random"', () => {
    const { p1 } = atBob('Test Rot');
    expect(p1.filter((t) => /^Test Rot resolves: Bob discards Test (Rock|Gem), Test (Rock|Gem)\.$/.test(t))).toHaveLength(1);
  });
  it('CR 400.2, 121.1: the cards an opponent draws are named to that player only', () => {
    const { p1, p2 } = atBob('Test Gift');
    expect(p1.filter((t) => t === 'Test Gift resolves: Bob draws two cards.')).toHaveLength(1);
    expect(p1.some((t) => t.includes('Test Gem'))).toBe(false);
    expect(p2.filter((t) => t === 'Test Gift resolves: Bob draws Test Gem, Test Gem.')).toHaveLength(1);
  });
});
