/**
 * edh-j-309 scenarios (Kaboom!): for each chosen player or planeswalker, one at a time, reveal cards from the top of your library until a nonland card, deal damage equal to its mana value to the
 * one the loop is on, and put the revealed cards on the bottom of the library. CR cites are from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, drive, find, lands, resolveTop, scenario } from '../../m6/dfc/support';
import { put } from '../../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; loyalty?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}), ...(o.loyalty ? { loyalty: o.loyalty } : {}) } as OracleCard);
}
const names = (s: GameState, ids: readonly string[]): string[] => ids.map((id) => s.defs[s.objects[id]!.defId]!.name);
const BOOM = card('Test Loud Boom', 'Instant', "Choose any number of target players or planeswalkers. For each of them, reveal cards from the top of your library until you reveal a nonland card, Test Loud Boom deals damage equal to that card's mana value to that player or planeswalker, then you put the revealed cards on the bottom of your library in any order.", { cost: '{R}' });
const MV3 = card('Test Heavy Idol', 'Artifact', '{T}: You gain 1 life.', { cost: '{3}' });
const MV1 = card('Test Light Idol', 'Artifact', '{T}: You gain 1 life.', { cost: '{1}' });
const WALKER = card('Test Quiet Walker', 'Legendary Planeswalker — Test', '+1: You gain 1 life.', { cost: '{2}', loyalty: '5' });

describe('Kaboom!: each chosen player or planeswalker in turn (CR 608.2f, 701.20a, 120.3, 202.3, 401.4)', () => {
  const board = (): GameState => scenario(['Mountain'], { defs: [BOOM, MV3, MV1, WALKER], p1: { hand: ['Test Loud Boom'], battlefield: lands('Mountain', 3), library: ['Mountain', 'Mountain', 'Test Heavy Idol', 'Test Light Idol', 'Mountain'] }, p2: {} });
  const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
  const run = (s0: GameState, targets: { kind: 'player' | 'object'; id: string }[]): GameState => {
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Loud Boom', 'hand') }), [{ kind: 'chooseTargets', targets }]);
    s = resolveTop(s);
    if (s.pending?.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as { items: { id: string }[] }).items.map((i) => i.id) });
    return drive(s);
  };

  it('CR 608.2f: two targets: a player takes the first nonland card (3), the planeswalker the second (1); lands revealed go to the bottom', () => {
    const s0 = board();
    const walker = put(s0, 'p2', 'battlefield', { name: 'Test Quiet Walker', counters: { loyalty: 5 } });
    const loyaltyBefore = s0.objects[walker]!.counters?.['loyalty'];
    const s = run(s0, [{ kind: 'player', id: 'p2' }, { kind: 'object', id: walker }]);
    expect(life(s, 'p2')).toBe(life(s0, 'p2') - 3);
    const loyaltyAfter = s.objects[walker]!.counters?.['loyalty'];
    expect((loyaltyBefore as number) - (loyaltyAfter as number)).toBe(1);
    const lib = names(s, s.zones.library.p1!);
    expect(lib.length).toBe(s0.zones.library.p1!.length); // revealed cards are put back, none is lost
    expect(lib.slice(-2)).toContain('Test Heavy Idol'); // both revealed runs went to the bottom
    expect(lib.slice(-2)).toContain('Test Light Idol');
    expect(lib[0]).not.toBe('Test Heavy Idol');
  });

  it('CR 601.2c: choosing yourself is legal: you are dealt the damage', () => {
    const s0 = board();
    const s = run(s0, [{ kind: 'player', id: 'p1' }]);
    expect(life(s, 'p1')).toBe(life(s0, 'p1') - 3);
  });

  it('negative: no target chosen: nothing is revealed and no damage is dealt', () => {
    const s0 = board();
    const s = run(s0, []);
    expect(life(s, 'p2')).toBe(life(s0, 'p2'));
    expect(names(s, s.zones.library.p1!)).toEqual(names(s0, s0.zones.library.p1!));
  });
});
