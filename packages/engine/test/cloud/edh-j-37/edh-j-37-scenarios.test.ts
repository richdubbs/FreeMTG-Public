/**
 * Round edh-j-37 scenarios: automatic payment favours snow mana when a permanent the player controls asks whether snow mana was spent (Boreal Outrider). CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, card, drive, find, resolveAll, scenario } from '../r3-cost/support';
import { counters, named } from '../cmd3/helpers';

const colored = (name: string, type: string, text: string, cost: string, colors: string[], pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);

describe('CR 107.4h, 601.2h: automatic payment favours snow mana when a permanent asks whether snow mana was spent (Boreal Outrider)', () => {
  const OUTRIDER = card('Test Frost Scout', 'Snow Creature — Elf Warrior', 'Whenever you cast a creature spell, if {S} of any of that spell\'s colors was spent to cast it, that creature enters with an additional +1/+1 counter on it.', '{0}', ['2', '2']);
  const BEAR = colored('Test Green Bear', 'Creature — Bear', '', '{1}{G}', ['G'], ['2', '2']);
  const SNOW_FOREST = card('Test Snow Forest', 'Basic Snow Land — Forest', '{T}: Add {G}.');
  const PLAIN = card('Test Plain Bear', 'Creature — Bear', '', '{1}{G}', ['2', '2']);
  const run = (bear: string, extraDefs: CardDef[]): GameState => {
    const s0 = scenario(['Forest'], { defs: [OUTRIDER, BEAR, SNOW_FOREST, ...extraDefs], p1: { hand: [bear], battlefield: ['Test Frost Scout', 'Forest', 'Forest', 'Test Snow Forest'] } });
    return resolveAll(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, bear, 'hand', 'p1') })));
  };
  it('with three lands, one of them snow, the automatic payment of a {1}{G} green spell uses the snow land and the creature gets its counter', () => {
    const s = run('Test Green Bear', []);
    expect(named(s, 'Test Green Bear').reduce((n, id) => n + counters(s, id, '+1/+1'), 0)).toBe(1);
  });
  it('negative: without a permanent that asks, the snow land is kept (a plain Forest pays; no counter)', () => {
    const s0 = scenario(['Forest'], { defs: [BEAR, SNOW_FOREST], p1: { hand: ['Test Green Bear'], battlefield: ['Forest', 'Forest', 'Test Snow Forest'] } });
    const s = resolveAll(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Green Bear', 'hand', 'p1') })));
    const snow = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Snow Forest')!;
    expect(s.objects[snow]!.tapped).toBe(false);
  });
});
