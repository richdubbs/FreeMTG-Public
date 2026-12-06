/**
 * A discard that pays a cost (CR 701.9a, 118.3, 601.2b): the pick prompt says how many cards and what they pay for, "Discard 1 card to pay for
 * Thrill of Possibility.", and the log names the card discarded.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string, pt: object = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...pt } as OracleCard);
}
const THRILL = card('Thrill of Possibility', 'Instant', 'As an additional cost to cast this spell, discard a card.\nDraw two cards.', '{1}{R}');
const MONGREL = card('Wild Mongrel', 'Creature — Dog', 'Discard a card: This creature gets +1/+1 and becomes the color of your choice until end of turn.', '{1}{G}', { power: '2', toughness: '2' });
const prompt = (s: { pending?: unknown }): string => (s.pending as { prompt?: string } | null)?.prompt ?? '';

describe('discard as a cost: the pick says how many cards', () => {
  it('Thrill of Possibility: "Discard 1 card to pay for Thrill of Possibility."', () => {
    let s = scenario(['Mountain', 'Lightning Bolt'], { p1: { hand: ['Thrill of Possibility', 'Mountain', 'Lightning Bolt'], battlefield: ['Mountain', 'Mountain'] }, defs: [THRILL] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Thrill of Possibility', 'hand', 'p1') });
    for (let i = 0; i < 5 && s.pending?.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true });
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1', min: 1, max: 1 });
    expect(prompt(viewFor(s, 'p1'))).toBe('Discard 1 card to pay for Thrill of Possibility.');
    const bolt = find(s, 'Lightning Bolt', 'hand', 'p1');
    s = answer(s, { kind: 'chooseObjects', ids: [bolt] } as DecisionAnswer);
    expect(s.log.map((e) => e.text)).toContain('Alice discards Lightning Bolt (cost of Thrill of Possibility).');
  });
  it('Wild Mongrel: the activated ability\'s pick says "card" too', () => {
    let s = scenario(['Mountain', 'Lightning Bolt'], { p1: { hand: ['Mountain', 'Lightning Bolt'], battlefield: ['Wild Mongrel'] }, defs: [MONGREL] });
    s = act(s, { type: 'activate', player: 'p1', source: find(s, 'Wild Mongrel', 'battlefield', 'p1'), ability: 'p:0:0' } as never);
    for (let i = 0; i < 5 && s.pending?.kind !== 'chooseObjects'; i++) s = answer(s, { kind: 'payCost', auto: true });
    expect(prompt(s)).toMatch(/^Discard 1 card to pay for /);
  });
});
