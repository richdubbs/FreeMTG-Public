/**
 * Commander round edh-j-414: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler,
 * each with its negative case. CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type Color, type GameState, type ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, findAll, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; colors?: Color[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const automated = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const counters = (s: GameState, id: ObjectId): number => s.objects[id]!.counters['+1/+1'] ?? 0;
const junk = (s: GameState): number => s.zones.battlefield.filter((id) => getChars(s, id).name === 'Junk Token').length;

const CAMP = card('Test Fortress', 'Artifact — Fortification', 'Whenever fortified land is tapped for mana, put a +1/+1 counter on target creature you control. If that creature shares a color with the mana that land produced, create a Junk token.');
const GREEN = card('Test Green Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const WHITE = card('Test White Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['W'] });
const GREY = card('Test Golem', 'Artifact Creature — Golem', '', { pt: ['2', '2'] });
const defs = [CAMP, GREEN, WHITE, GREY];

/** The fortified land (`land`) is tapped for mana; the trigger's target is the creature named; everything resolves. */
function tapFor(land: string, creature: string): GameState {
  const s0 = scenario(['Forest', 'Plains'], { p1: { battlefield: ['Test Fortress', land, 'Plains', creature] }, defs });
  s0.objects[find(s0, 'Test Fortress', 'battlefield')]!.attachedTo = find(s0, land, 'battlefield');
  const ability = land === 'Forest' ? 'r:basic:G' : 'r:basic:W';
  let s = act(s0, { type: 'activate', player: 'p1', source: find(s0, land, 'battlefield'), ability } as never);
  for (let i = 0; i < 20 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0); i++) {
    const d = s.pending;
    if (d === null || s.result) break;
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, creature, 'battlefield') }] } as never);
    else s = pass(s);
  }
  return s;
}

describe('CR 106.3, 605.1a, 105.2: "Whenever fortified land is tapped for mana, put a +1/+1 counter on target creature you control. If that creature shares a color with the mana that land produced, create a Junk token."', () => {
  it('is automated', () => expect(automated(CAMP)).toBe(true));
  it('a green creature and green mana: the counter and a Junk token', () => {
    const s = tapFor('Forest', 'Test Green Bear');
    expect(counters(s, find(s, 'Test Green Bear', 'battlefield'))).toBe(1);
    expect(junk(s)).toBe(1);
  });
  it('NEGATIVE: a white creature and green mana: the counter only', () => {
    const s = tapFor('Forest', 'Test White Bear');
    expect(counters(s, find(s, 'Test White Bear', 'battlefield'))).toBe(1);
    expect(junk(s)).toBe(0);
  });
  it('NEGATIVE: a colorless creature shares no color with any mana', () => {
    const s = tapFor('Forest', 'Test Golem');
    expect(counters(s, find(s, 'Test Golem', 'battlefield'))).toBe(1);
    expect(junk(s)).toBe(0);
  });
  it('a white creature and white mana: Junk', () => {
    const s = tapFor('Plains', 'Test White Bear');
    expect(junk(s)).toBe(1);
  });
  it('NEGATIVE: an unfortified land tapped for mana does nothing', () => {
    const s0 = scenario(['Forest', 'Plains'], { p1: { battlefield: ['Test Fortress', 'Forest', 'Plains', 'Test Green Bear'] }, defs });
    s0.objects[find(s0, 'Test Fortress', 'battlefield')]!.attachedTo = find(s0, 'Plains', 'battlefield');
    const s = act(s0, { type: 'activate', player: 'p1', source: findAll(s0, 'Forest', 'battlefield')[0]!, ability: 'r:basic:G' } as never);
    expect(s.zones.stack).toHaveLength(0);
    expect(junk(s)).toBe(0);
  });
});
