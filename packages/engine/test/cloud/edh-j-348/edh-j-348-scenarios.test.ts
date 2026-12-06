/**
 * edh-j-348 (Commander replacement worker): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * CR cites from memory, unverified.
 *
 *   CR 205.2a, 608.2c, 701.12a, 701.12b, 303.4, 701.8a  "Exchange control of target artifact, creature, or land you control and target permanent an opponent controls that shares one of those
 *                                                      types with it. If those permanents are exchanged this way, destroy all Auras attached to them."  (Gauntlets of Chaos)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, mpScenario, pass } from '../../m12/rules/helpers';

const card = (name: string, type: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', type_line: type, mana_cost: '{0}', oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

const SWAP = card('Test Chaos Swap', 'Sorcery', 'Exchange control of target artifact, creature, or land you control and target permanent an opponent controls that shares one of those types with it. If those permanents are exchanged this way, destroy all Auras attached to them.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const RAIDER = card('Test Hill Raider', 'Creature — Goblin', '', ['1', '1']);
const RELIC = card('Test Relic', 'Artifact', '');
const SHRINE = card('Test Shrine', 'Enchantment', '');
const SHRELIC = card('Test Shrine Relic', 'Artifact Enchantment', '');
const BIND = card('Test Binding', 'Enchantment — Aura', 'Enchant creature');
const DEFS = [SWAP, BEAR, RAIDER, RELIC, SHRINE, SHRELIC, BIND];

const onBf = (s: GameState, name: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name && (p === undefined || s.objects[id]!.controller === p));
const ctl = (s: GameState, id: ObjectId): PlayerId => s.objects[id]!.controller;

function play(s0: GameState, first: ObjectId, second?: ObjectId): { s: GameState; secondOptions: ObjectId[] } {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Chaos Swap', 'hand', 'p1') });
  const seen: ObjectId[][] = [];
  for (let i = 0; i < 20 && s.pending?.kind === 'chooseTargets'; i++) {
    seen.push([...s.pending.objects]);
    const pick = seen.length === 1 ? first : second;
    if (pick === undefined) return { s, secondOptions: seen[1] ?? [] };
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: pick }] });
  }
  for (let i = 0; i < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
  return { s, secondOptions: seen[1] ?? [] };
}
const game = (p1: string[], p2: string[], attach: [string, PlayerId, string, PlayerId][] = []): GameState =>
  mpScenario({
    defs: DEFS, zones: { p1: { hand: ['Test Chaos Swap'], battlefield: p1 }, p2: { battlefield: p2 } },
    setup: (x) => { for (const [aura, ap, host, hp] of attach) x.objects[onBf(x, aura, ap)[0]!]!.attachedTo = onBf(x, host, hp)[0]!; },
  });

describe('the synthetic card is automated', () => {
  it('Test Chaos Swap plays fully', () => expect(full(SWAP), JSON.stringify(SWAP.automation)).toBe(true));
});

describe('CR 701.12a, 701.12b, 303.4, 701.8a: exchange control, then destroy every Aura attached to either permanent', () => {
  it('two creatures: control is exchanged and the Auras on both are destroyed, an Aura on another creature stays', () => {
    const s0 = game(['Test Bear', 'Test Bear', 'Test Binding'], ['Test Hill Raider', 'Test Binding'], [['Test Binding', 'p1', 'Test Bear', 'p1'], ['Test Binding', 'p2', 'Test Hill Raider', 'p2']]);
    const bears = onBf(s0, 'Test Bear', 'p1');
    const mine = bears.find((b) => s0.objects[onBf(s0, 'Test Binding', 'p1')[0]!]!.attachedTo === b)!;
    const [theirs] = onBf(s0, 'Test Hill Raider', 'p2') as [ObjectId];
    const r = play(s0, mine, theirs);
    expect(ctl(r.s, mine)).toBe('p2');
    expect(ctl(r.s, theirs)).toBe('p1');
    expect(onBf(r.s, 'Test Binding')).toHaveLength(0);
  });
  it('an Aura attached to neither permanent is not destroyed', () => {
    const s0 = game(['Test Bear', 'Test Bear', 'Test Binding'], ['Test Hill Raider'], [['Test Binding', 'p1', 'Test Bear', 'p1']]);
    const hosted = s0.objects[onBf(s0, 'Test Binding')[0]!]!.attachedTo!;
    const other = onBf(s0, 'Test Bear', 'p1').find((b) => b !== hosted)!;
    const r = play(s0, other, onBf(s0, 'Test Hill Raider', 'p2')[0]!);
    expect(onBf(r.s, 'Test Binding')).toHaveLength(1);
    expect(ctl(r.s, other)).toBe('p2');
  });
  it('two artifacts: control is exchanged', () => {
    const s0 = game(['Test Relic'], ['Test Relic']);
    const r = play(s0, onBf(s0, 'Test Relic', 'p1')[0]!, onBf(s0, 'Test Relic', 'p2')[0]!);
    expect(ctl(r.s, onBf(s0, 'Test Relic', 'p1')[0]!)).toBe('p2');
    expect(ctl(r.s, onBf(s0, 'Test Relic', 'p2')[0]!)).toBe('p1');
  });
  it('negative: sharing only the enchantment type is not enough (an artifact enchantment pairs with an artifact, not with a plain enchantment or a creature)', () => {
    const s0 = game(['Test Shrine Relic'], ['Test Shrine', 'Test Bear', 'Test Relic']);
    const r = play(s0, onBf(s0, 'Test Shrine Relic', 'p1')[0]!);
    expect(r.secondOptions).toContain(onBf(s0, 'Test Relic', 'p2')[0]);
    expect(r.secondOptions).not.toContain(onBf(s0, 'Test Shrine', 'p2')[0]);
    expect(r.secondOptions).not.toContain(onBf(s0, 'Test Bear', 'p2')[0]);
  });
  it('negative: the second target must be a permanent an opponent controls (your own permanents are not offered)', () => {
    const s0 = game(['Test Relic', 'Test Relic'], ['Test Relic']);
    const mine = onBf(s0, 'Test Relic', 'p1');
    const r = play(s0, mine[0]!);
    expect(r.secondOptions).not.toContain(mine[1]);
    expect(r.secondOptions).toContain(onBf(s0, 'Test Relic', 'p2')[0]);
  });
});
