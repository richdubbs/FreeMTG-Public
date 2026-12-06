/**
 * Round edh-j-721 (Commander group B/D, worker J): Takklemaggot's wording ("When enchanted creature dies, that creature's controller chooses a creature that this card could enchant. If the player
 * does, return this card to the battlefield under your control attached to that creature. If they don't, return this card to the battlefield under your control as a non-Aura enchantment. It loses
 * "enchant creature" and gains "At the beginning of that player's upkeep, this enchantment deals 1 damage to that player."") played through the engine with synthetic cards (invented names, design 6.10),
 * compiled by the game's default compiler, with the negative cases. CR cites from memory, unverified (available).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { charsOfObject } from '../../../src/rules/characteristics';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

type Target = { kind: 'object'; id: ObjectId } | { kind: 'player'; id: PlayerId };
type Pick = (s: GameState) => ObjectId[];
function drive(s0: GameState, targets: Target[][], pick: Pick = () => []): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: targets.shift() ?? [] } as unknown as DecisionAnswer);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: pick(s) } as unknown as DecisionAnswer);
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function settle(s0: GameState, targets: Target[][] = [], pick: Pick = () => []): GameState {
  let s = drive(s0, targets, pick);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 120; guard++) s = drive(pass(s), targets, pick);
  return s;
}
function cast(s0: GameState, name: string, targets: Target[][] = [], player: PlayerId = 'p1', pick: Pick = () => []): GameState {
  let s = s0;
  for (let g = 0; g < 4 && s.pending?.kind === 'priority' && s.pending.player !== player; g++) s = pass(s);
  return settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), targets, pick);
}
const on = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]?.name === name);
const obj = (id: ObjectId): Target[] => [{ kind: 'object', id }];

const TAKKLE = card('Test Rotting Aura', 'Enchantment — Aura', 'Enchant creature\nAt the beginning of the upkeep of enchanted creature\'s controller, put a -0/-1 counter on that creature.\nWhen enchanted creature dies, that creature\'s controller chooses a creature that ~ could enchant. If the player does, return ~ to the battlefield under your control attached to that creature. If they don\'t, return ~ to the battlefield under your control as a non-Aura enchantment. It loses "enchant creature" and gains "At the beginning of that player\'s upkeep, ~ deals 1 damage to that player."');
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const KNIGHT = card('Test Warded Knight', 'Creature — Knight', 'Protection from enchantments', { pt: ['2', '2'], colors: ['W'] });
const BOLT = card('Test Bolt', 'Instant', '~ deals 5 damage to target creature.');
const defs = [TAKKLE, BEAR, KNIGHT, BOLT];

describe('CR 603.10a, 303.4f, 614.1c, 613.1d (Takklemaggot): the dead creature\'s controller chooses a creature the Aura could enchant', () => {
  const board = (p2: string[]): GameState =>
    mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Rotting Aura', 'Test Bolt'], battlefield: [] }, p2: { battlefield: p2 } } });
  const auraId = (s: GameState): ObjectId => Object.keys(s.objects).find((id) => s.defs[s.objects[id]!.defId]?.name === 'Test Rotting Aura')! as ObjectId;
  it('is automated', () => expect(full(TAKKLE), JSON.stringify(TAKKLE.automation)).toBe(true));
  it('with another creature to choose, the chosen creature gets the Aura, under the Aura\'s controller', () => {
    const s0 = board(['Test Plain Bear', 'Test Plain Bear']);
    const [a, b] = on(s0, 'Test Plain Bear');
    const s1 = cast(s0, 'Test Rotting Aura', [obj(a!)]);
    expect(s1.objects[auraId(s1)]!.attachedTo).toBe(a);
    const s2 = cast(s1, 'Test Bolt', [obj(a!)], 'p1', () => [b!]);
    const aura = s2.objects[auraId(s2)]!;
    expect(aura.zone).toBe('battlefield');
    expect(aura.attachedTo).toBe(b);
    expect(aura.controller).toBe('p1');
  });
  it('a creature with protection from enchantments cannot be chosen: with only that creature left the Aura returns as a non-Aura enchantment that hurts the player each upkeep', () => {
    const s0 = board(['Test Plain Bear', 'Test Warded Knight']);
    const bear = on(s0, 'Test Plain Bear')[0]!;
    const s1 = cast(s0, 'Test Rotting Aura', [obj(bear)]);
    const s2 = cast(s1, 'Test Bolt', [obj(bear)], 'p1');
    const aura = s2.objects[auraId(s2)]!;
    expect(aura.zone).toBe('battlefield');
    expect(aura.attachedTo).toBeUndefined();
    expect(aura.controller).toBe('p1');
    const c = charsOfObject(s2, aura);
    expect(c.types).toEqual(['Enchantment']);
    expect(c.subtypes).not.toContain('Aura');
    expect(c.keywords.some((k) => k.keyword === 'enchant')).toBe(false);
    // the chooser (p2, the dead creature's controller) takes 1 damage at the beginning of their own upkeep, never p1 or p3
    const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
    let s = s2;
    const before = { p1: life(s, 'p1'), p2: life(s, 'p2'), p3: life(s, 'p3') };
    for (let g = 0; g < 200 && life(s, 'p2') === before.p2 && s.pending !== null; g++) s = drive(pass(s), []);
    expect(life(s, 'p2')).toBe(before.p2 - 1);
    expect(life(s, 'p1')).toBe(before.p1);
    expect(life(s, 'p3')).toBe(before.p3);
  });
  it('with no creature left to choose, the Aura returns as a non-Aura enchantment too', () => {
    const s0 = board(['Test Plain Bear']);
    const bear = on(s0, 'Test Plain Bear')[0]!;
    const s2 = cast(cast(s0, 'Test Rotting Aura', [obj(bear)]), 'Test Bolt', [obj(bear)], 'p1');
    const aura = s2.objects[auraId(s2)]!;
    expect(aura.zone).toBe('battlefield');
    expect(aura.attachedTo).toBeUndefined();
    expect(charsOfObject(s2, aura).subtypes).not.toContain('Aura');
  });
});
