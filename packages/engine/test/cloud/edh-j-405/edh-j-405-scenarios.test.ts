/**
 * Round edh-j-405 (Commander replacement worker): Scheming Fence's wording ("As this creature enters, you may choose a nonland permanent. Activated abilities of the chosen permanent can't be
 * activated. This creature has all activated abilities of the chosen permanent except for loyalty abilities. You may spend mana as though it were mana of any color to activate those abilities.")
 * played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler, with the negative cases. CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer, find, legal, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[]; loyalty?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}), ...(opts.loyalty ? { loyalty: opts.loyalty } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

const TEXT = 'As this creature enters, you may choose a nonland permanent.\nActivated abilities of the chosen permanent can\'t be activated.\nThis creature has all activated abilities of the chosen permanent except for loyalty abilities. You may spend mana as though it were mana of any color to activate those abilities.';
const FENCE = card('Test Schemer', 'Creature — Human Citizen', TEXT, { pt: ['2', '2'], colors: ['U'] });
const IDOL = card('Test Idol', 'Artifact', '{R}: You gain 2 life.\n{T}: Add {C}.', { colors: [] });
const SAGE = card('Test Sage', 'Planeswalker — Sage', '+1: You gain 1 life.\n{R}: You gain 3 life.', { loyalty: '3', colors: ['R'] });
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '{R}: You gain 4 life.', { pt: ['2', '2'] });
const defs = [FENCE, IDOL, SAGE, GOLEM];

interface Script { objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; seen?: ObjectId[][]; yes?: boolean }
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseObjects') { script.seen?.push([...p.options]); const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : [] } as DecisionAnswer); }
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
function castFence(s0: GameState, script: Script = {}): GameState {
  let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Schemer', 'hand', 'p1') }), script);
  for (let g = 0; g < 20 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; g++) s = drive(pass(s), script);
  return s;
}
const board = (extra: { p1?: (string | { name: string; counters: Record<string, number> })[]; p2?: string[] } = {}): GameState =>
  mpScenario({ players: 4, defs, cards: ['Mountain', 'Forest'], zones: { p1: { hand: ['Test Schemer'], battlefield: [...(extra.p1 ?? []), 'Mountain', 'Forest'] }, p2: { battlefield: [...(extra.p2 ?? [])] } } });
const on = (s: GameState, name: string, who: PlayerId): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.controller === who && s.defs[s.objects[id]!.defId]?.name === name)!;
const activations = (s: GameState, player: PlayerId, source: ObjectId) => legal(s, player).filter((a) => a.kind === 'activate' && a.object === source);
const choose = (name: string, who: PlayerId): NonNullable<Script['objects']>[number] => (opts, s) => [opts.find((id) => s.defs[s.objects[id]!.defId]?.name === name && s.objects[id]!.controller === who)!];

describe('Scheming Fence: "As this creature enters, you may choose a nonland permanent." and the abilities that read it', () => {
  it('is automated', () => expect(full(FENCE), JSON.stringify(FENCE.automation)).toBe(true));
  it('offers every nonland permanent on the battlefield, lands excluded', () => {
    const seen: ObjectId[][] = [];
    const s0 = board({ p2: ['Test Idol', 'Test Golem'] });
    castFence(s0, { seen, objects: [choose('Test Idol', 'p2')] });
    const names = (seen[0] ?? []).map((id) => s0.defs[s0.objects[id]!.defId]?.name).sort();
    expect(names).toEqual(['Test Golem', 'Test Idol']);
  });
  it('the chosen permanent cannot be activated (mana abilities too), and Fence has its activated abilities', () => {
    const s0 = board({ p1: ['Test Idol'] });
    expect(activations(s0, 'p1', on(s0, 'Test Idol', 'p1')).length).toBeGreaterThan(0);
    const s = castFence(s0, { objects: [choose('Test Idol', 'p1')] });
    expect(activations(s, 'p1', on(s, 'Test Idol', 'p1'))).toEqual([]);
    expect(activations(s, 'p1', on(s, 'Test Schemer', 'p1')).length).toBeGreaterThan(0);
  });
  it('negative: choosing nothing leaves every permanent alone and gives Fence nothing', () => {
    const s0 = board({ p1: ['Test Idol'] });
    const s = castFence(s0, { objects: [() => []] });
    expect(activations(s, 'p1', on(s, 'Test Idol', 'p1')).length).toBeGreaterThan(0);
    expect(activations(s, 'p1', on(s, 'Test Schemer', 'p1'))).toEqual([]);
  });
  it('a loyalty ability is not granted, but the planeswalker cannot activate any ability either', () => {
    const s0 = board({ p1: [{ name: 'Test Sage', counters: { loyalty: 3 } }] });
    const s = castFence(s0, { objects: [choose('Test Sage', 'p1')] });
    expect(activations(s, 'p1', on(s, 'Test Sage', 'p1'))).toEqual([]);
    const fence = activations(s, 'p1', on(s, 'Test Schemer', 'p1'));
    expect(fence.length).toBe(1); // {R}: gain 3 life only; the +1 is a loyalty ability
  });
  it('the granted ability can be paid with mana of any color (a Forest pays {R})', () => {
    const s0 = board({ p2: ['Test Golem'] });
    const s1 = castFence(s0, { objects: [choose('Test Golem', 'p2')] });
    const fence = on(s1, 'Test Schemer', 'p1');
    const [a] = activations(s1, 'p1', fence);
    expect(a).toBeDefined();
    const s2 = drive(act(s1, { type: 'activate', player: 'p1', source: fence, ability: (a!.action as { ability: string }).ability } as never), {});
    expect(s2.zones.stack.length).toBe(1);
  });
  it('negative: when the chosen permanent leaves the battlefield, Fence has nothing left', () => {
    const s0 = board({ p2: ['Test Idol'] });
    const s = castFence(s0, { objects: [choose('Test Idol', 'p2')] });
    expect(activations(s, 'p1', on(s, 'Test Schemer', 'p1')).length).toBeGreaterThan(0);
    const t = structuredClone(s) as GameState;
    const idol = on(t, 'Test Idol', 'p2');
    t.zones.battlefield = t.zones.battlefield.filter((id) => id !== idol);
    t.objects[idol]!.zone = 'graveyard';
    expect(activations(t, 'p1', on(t, 'Test Schemer', 'p1'))).toEqual([]);
  });
});
