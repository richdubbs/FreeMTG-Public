/**
 * Round edh-j-415: the behaviour it added, played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * CR cites are from memory and unverified.
 *
 *   CR 118.3, 602.2b, 701.26b, 605.3b, 106.7, 608.2h   "{T}, Untap a tapped land an opponent controls: Add one mana of any type that land could produce." (Benthic Explorers)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, answer, legal, pool, scenario } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const onField = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name)!;
const manaAbility = (s: GameState, name: string) => legal(s, 'p1', 'activate').find((x) => x.isMana && x.object !== undefined && nameOf(s, x.object) === name);
/** Answer the decisions of the activation (which land to untap, which colour), recording the colour options offered. */
function play(s0: GameState, picks: string[] = [], seen: string[][] = []): GameState {
  let s = s0;
  const rest = [...picks];
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 40; guard++) {
    const d = s.pending as { kind: string; options?: string[] };
    if (d.kind === 'chooseColor') { seen.push([...(d.options ?? [])]); s = answer(s, { kind: 'chooseColor', color: (rest.shift() ?? d.options![0]!) as never }); }
    else s = settle(s);
  }
  return s;
}

const SCOUT = card('Test Tide Scout', 'Creature — Merfolk Scout', '{T}, Untap a tapped land an opponent controls: Add one mana of any type that land could produce.', ['1', '1'], '{1}{U}');
const TWIN = card('Test Twin Fen', 'Land', '{T}: Add {B} or {G}.');
const WASTE = card('Test Barren Waste', 'Land', '{T}: Add {C}.');
const OWN = card('Test Home Grove', 'Land', '{T}: Add {G}.');
const defs = [SCOUT, TWIN, WASTE, OWN];

describe('CR 701.26b, 605.3b, 106.7: "{T}, Untap a tapped land an opponent controls: Add one mana of any type that land could produce." (Benthic Explorers)', () => {
  it('is fully automated and a mana ability', () => {
    expect(full(SCOUT)).toBe(true);
    expect(JSON.stringify(SCOUT.faces[0]!.abilities)).toContain('"isMana":true');
    expect(JSON.stringify(SCOUT.faces[0]!.abilities)).toContain('"ref":"costUntapped"');
  });
  it('untaps the opponent\'s tapped land and adds one of the types that land could produce', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Tide Scout'] }, p2: { battlefield: [{ name: 'Test Twin Fen', tapped: true }] } });
    const fen = onField(s0, 'Test Twin Fen');
    expect(s0.objects[fen]!.tapped).toBe(true);
    const a = manaAbility(s0, 'Test Tide Scout');
    expect(a).toBeDefined();
    const seen: string[][] = [];
    const s = play(act(s0, a!.action), ['G'], seen);
    expect(seen).toEqual([['B', 'G']]);
    expect(pool(s, 'p1')).toBe('G');
    expect(s.objects[fen]!.tapped).toBe(false);
    expect(s.objects[onField(s, 'Test Tide Scout')]!.tapped).toBe(true);
    expect(s.zones.stack.length).toBe(0);
  });
  it('a land that makes only {C}: {C}', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Tide Scout'] }, p2: { battlefield: [{ name: 'Test Barren Waste', tapped: true }] } });
    const s = play(act(s0, manaAbility(s0, 'Test Tide Scout')!.action));
    expect(pool(s, 'p1')).toBe('C');
  });
  it('negative: with no tapped land an opponent controls the ability is not offered', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Tide Scout'] }, p2: { battlefield: ['Test Twin Fen'] } });
    expect(manaAbility(s0, 'Test Tide Scout')).toBeUndefined();
  });
  it('negative: a tapped land its own controller controls cannot pay the cost', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Tide Scout', { name: 'Test Home Grove', tapped: true }] } });
    expect(manaAbility(s0, 'Test Tide Scout')).toBeUndefined();
  });
  it('negative: a tapped Scout cannot pay its own {T}', () => {
    const s0 = scenario([], { defs, p1: { battlefield: [{ name: 'Test Tide Scout', tapped: true }] }, p2: { battlefield: [{ name: 'Test Twin Fen', tapped: true }] } });
    expect(manaAbility(s0, 'Test Tide Scout')).toBeUndefined();
  });
});
