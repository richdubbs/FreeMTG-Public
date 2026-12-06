/**
 * edh-j-363: the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). CR cites from memory, unverified.
 *
 *   CR 502.3, 611.3a   "As long as ~ is untapped, each player chooses artifact, creature, or land during their untap step. That player can untap only permanents of the chosen type this step."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { answer, isTapped, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
const automated = (d: CardDef): boolean => d.automation.level === 'full';

/** Pass until the given turn and step, answering the untap-step choice of a type with `type` (the options asked are collected). */
function toStep(s0: GameState, turn: number, step: GameState['turn']['step'], type: string): { s: GameState; asked: string[][] } {
  let s = s0;
  const asked: string[][] = [];
  for (let guard = 0; !(s.turn.number === turn && s.turn.step === step); guard++) {
    if (s.result || guard > 500) throw new Error(`could not reach turn ${turn} ${step}`);
    const p = s.pending as unknown as { kind: string; options: { id: string }[] };
    if (p.kind === 'chooseOption') { asked.push(p.options.map((o) => o.id)); s = answer(s, { kind: 'chooseOption', ids: [type] }); }
    else if (p.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return { s, asked };
}
const tapped = (name: string): { name: string; tapped: true } => ({ name, tapped: true });

const MATRIX = card('Test Matrix', 'Artifact', 'As long as this artifact is untapped, each player chooses artifact, creature, or land during their untap step. That player can untap only permanents of the chosen type this step.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const FIELD = card('Test Field', 'Land', '{T}: Add {C}.');
const GEM = card('Test Gem', 'Artifact', '{T}: Add {C}.');
const defs = [MATRIX, BEAR, FIELD, GEM];
const mine = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && isTapped(s, id)).map((id) => s.defs[s.objects[id]!.defId]!.name);

describe('CR 502.3, 611.3a: Storage Matrix reading', () => {
  it('is automated', () => { expect(automated(MATRIX), JSON.stringify(MATRIX.automation)).toBe(true); });
  const p2 = { battlefield: [tapped('Test Bear'), tapped('Test Field'), tapped('Test Gem')] };
  for (const [type, stay] of [['Land', ['Test Bear', 'Test Gem']], ['Creature', ['Test Field', 'Test Gem']], ['Artifact', ['Test Bear', 'Test Field']]] as const) {
    it(`untapped: the active player chooses ${type} and only their permanents of that type untap (the others stay tapped)`, () => {
      const { s, asked } = toStep(scenario([], { defs, p1: { battlefield: ['Test Matrix'] }, p2 }), 2, 'upkeep', type);
      expect(asked).toEqual([['Artifact', 'Creature', 'Land']]);
      expect(mine(s, 'p2').sort()).toEqual([...stay].sort());
    });
  }
  it('negative: tapped, it limits nothing and nothing is asked', () => {
    const { s, asked } = toStep(scenario([], { defs, p1: { battlefield: [tapped('Test Matrix')] }, p2 }), 2, 'upkeep', 'Land');
    expect(asked).toEqual([]);
    expect(mine(s, 'p2')).toEqual([]);
  });
  it('negative: only the active player chooses: the other player\'s permanents are not untapped by this step and are not asked about', () => {
    const { s, asked } = toStep(scenario([], { defs, p1: { battlefield: ['Test Matrix', tapped('Test Bear')] }, p2 }), 2, 'upkeep', 'Land');
    expect(asked).toHaveLength(1);
    expect(mine(s, 'p1')).toEqual(['Test Bear']);
  });
  it('its own controller chooses too in their own untap step (the Matrix is untapped, so it limits them)', () => {
    const { s, asked } = toStep(scenario([], { defs, p1: { battlefield: ['Test Matrix', tapped('Test Bear'), tapped('Test Field')] }, p2: { battlefield: [] } }), 3, 'upkeep', 'Land');
    expect(asked).toHaveLength(1);
    expect(mine(s, 'p1')).toEqual(['Test Bear']);
  });
});

describe('CR 115.1, 601.2c, 401.4: "At the beginning of your end step, for each opponent, choose up to one target creature they control with a rejection counter on it. That creature\'s owner puts it on their choice of the top or bottom of their library."', () => {
  const CONTEMPT = card('Test Contempt', 'Enchantment', "When this enchantment enters, put a rejection counter on each creature your opponents control.\nAt the beginning of your end step, for each opponent, choose up to one target creature they control with a rejection counter on it. That creature's owner puts it on their choice of the top or bottom of their library.");
  const cdefs = [CONTEMPT, BEAR];
  /** Pass to the end step of turn 1, answering the target choice with `pick` (the objects offered are collected) and the end of the library with `end`. */
  function run(s0: GameState, pick: (objects: string[]) => string[], end: 'top' | 'bottom'): { s: GameState; offered: string[][] } {
    let s = s0;
    const offered: string[][] = [];
    for (let guard = 0; s.turn.number === 1 && guard < 200; guard++) {
      const p = s.pending as unknown as { kind: string; objects: string[]; options: { id: string }[] };
      if (p.kind === 'chooseTargets') { offered.push(p.objects.slice()); s = answer(s, { kind: 'chooseTargets', targets: pick(p.objects).map((id) => ({ kind: 'object', id })) } as never); }
      else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [end] });
      else if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return { s, offered };
  }
  const withCounter = (n: number) => {
    const s = scenario([], { defs: cdefs, p1: { battlefield: ['Test Contempt'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] } });
    const bears = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2');
    for (const b of bears.slice(0, n)) s.objects[b]!.counters['rejection'] = 1;
    return { s, bears };
  };
  it('is automated', () => { expect(automated(CONTEMPT), JSON.stringify(CONTEMPT.automation)).toBe(true); });
  const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
  const bearsOn = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && nameOf(s, id) === 'Test Bear').length;
  for (const end of ['top', 'bottom'] as const) {
    it(`the creature with a rejection counter is offered alone and goes to the ${end} of its owner's library (the owner chooses)`, () => {
      const { s: s0, bears } = withCounter(1);
      const { s, offered } = run(s0, (o) => o.slice(0, 1), end);
      expect(offered).toEqual([[bears[0]!]]);
      expect(bearsOn(s)).toBe(1);
      expect(s.zones.battlefield).toContain(bears[1]);
      const lib = (s.zones.library as unknown as Record<string, string[]>)['p2']!;
      expect(lib.filter((id) => nameOf(s, id) === 'Test Bear')).toHaveLength(1);
      expect(nameOf(s, lib[end === 'top' ? 0 : lib.length - 1]!)).toBe('Test Bear');
    });
  }
  it('negative: up to one: choosing none leaves everything where it is', () => {
    const { s: s0, bears } = withCounter(2);
    const { s, offered } = run(s0, () => [], 'top');
    expect(offered).toHaveLength(1);
    expect([...offered[0]!].sort()).toEqual([...bears].sort());
    expect(bearsOn(s)).toBe(2);
  });
  it('negative: with no creature that has a rejection counter nothing is chosen and nothing moves', () => {
    const { s: s0 } = withCounter(0);
    const { s, offered } = run(s0, (o) => o.slice(0, 1), 'top');
    expect(offered).toEqual([]);
    expect(bearsOn(s)).toBe(2);
  });
});
