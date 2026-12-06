/**
 * Round edh-j-383 (Commander group B/D, worker J): Infectious Rage's wording ("When enchanted creature dies, choose a creature at random this Aura can enchant. Return this card to the
 * battlefield attached to that creature.") played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler, in four-player games, with the
 * negative cases. Rulings (Infectious Rage): the Aura returns to the battlefield only if there is a creature it can enchant; protection and "can't be enchanted" restrictions
 * decide which creatures it can enchant. CR cites from memory, unverified (available).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

type Target = { kind: 'object'; id: ObjectId } | { kind: 'player'; id: PlayerId };
function drive(s0: GameState, targets: Target[][]): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: targets.shift() ?? [] } as unknown as DecisionAnswer);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function settle(s0: GameState, targets: Target[][] = []): GameState {
  let s = drive(s0, targets);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 120; guard++) s = drive(pass(s), targets);
  return s;
}
function cast(s0: GameState, name: string, targets: Target[][] = [], player: PlayerId = 'p1'): GameState {
  let s = s0;
  for (let g = 0; g < 4 && s.pending?.kind === 'priority' && s.pending.player !== player; g++) s = pass(s);
  return settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), targets);
}
const on = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]?.name === name);
const obj = (id: ObjectId): Target[] => [{ kind: 'object', id }];

const RAGE = card('Test Contagion Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +2/-1.\nWhen enchanted creature dies, choose a creature at random this Aura can enchant. Return this card to the battlefield attached to that creature.', { colors: ['R'] });
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const WYRM = card('Test Sky Wyrm', 'Creature — Dragon', 'Flying', { pt: ['4', '5'], colors: ['R'] });
const KNIGHT = card('Test Warded Knight', 'Creature — Knight', 'Protection from enchantments', { pt: ['2', '2'], colors: ['W'] });
const BOLT = card('Test Bolt', 'Instant', '~ deals 5 damage to target creature.');
const defs = [RAGE, BEAR, WYRM, KNIGHT, BOLT];

describe('CR 608.2d, 303.4a, 303.4f, 702.16 (Infectious Rage): "choose a creature at random this Aura can enchant. Return this card to the battlefield attached to that creature."', () => {
  const board = (p2: string[], seed?: string): GameState =>
    mpScenario({ players: 4, defs, ...(seed !== undefined ? { seed } : {}), zones: { p1: { hand: ['Test Contagion Aura', 'Test Bolt'], battlefield: ['Test Plain Bear'] }, p2: { battlefield: p2 } } });
  const enchantAndKill = (s0: GameState): GameState => {
    const bear = on(s0, 'Test Plain Bear')[0]!;
    const s1 = cast(s0, 'Test Contagion Aura', [obj(bear)]);
    expect(s1.objects[on(s1, 'Test Contagion Aura')[0]!]!.attachedTo).toBe(bear);
    return cast(s1, 'Test Bolt', [obj(bear)]);
  };
  const auraZone = (s: GameState): string => s.objects[Object.keys(s.objects).find((id) => s.defs[s.objects[id]!.defId]?.name === 'Test Contagion Aura')!]!.zone;
  it('is automated', () => expect(full(RAGE), JSON.stringify(RAGE.automation)).toBe(true));
  it('the Aura returns attached to a creature it can enchant, never the creature that died and never one with protection from enchantments', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const s0 = board(['Test Sky Wyrm', 'Test Warded Knight'], seed);
      const wyrm = on(s0, 'Test Sky Wyrm')[0]!;
      const s = enchantAndKill(s0);
      const aura = on(s, 'Test Contagion Aura')[0];
      expect(aura, `seed ${seed}`).toBeDefined();
      expect(s.objects[aura!]!.attachedTo, `seed ${seed}`).toBe(wyrm);
    }
  });
  it('the choice is random among the creatures it can enchant: with two legal creatures both are reached over several games', () => {
    const hosts = new Set<string>();
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l']) {
      const s0 = board(['Test Sky Wyrm', 'Test Plain Bear'], seed);
      const s = enchantAndKill(s0);
      const aura = on(s, 'Test Contagion Aura')[0];
      expect(aura, `seed ${seed}`).toBeDefined();
      const host = s.objects[aura!]!.attachedTo as ObjectId;
      expect(s.zones.battlefield).toContain(host);
      expect(['Test Sky Wyrm', 'Test Plain Bear']).toContain(s.defs[s.objects[host]!.defId]!.name);
      hosts.add(host);
    }
    expect(hosts.size).toBe(2);
  });
  it('negative: with no creature it can enchant (only a creature with protection from enchantments is left) the Aura stays in the graveyard', () => {
    const s = enchantAndKill(board(['Test Warded Knight']));
    expect(on(s, 'Test Contagion Aura')).toEqual([]);
    expect(auraZone(s)).toBe('graveyard');
  });
});
