/**
 * Group E, round edh-e-116: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler, in
 * 4-player games. Each group has its negative cases. CR cites are from the Comprehensive Rules text of 2026-09-25.
 *
 *   CR 701.13a, 406.3, 607.2a, 101.4   "Each player exiles the top card of their library face down." / "Each player turns face up all cards they own exiled with ~, then puts all permanent cards among them onto the battlefield."
 *   CR 102.3, 115.1, 601.2c, 608.2c, 121.1   "For each opponent, exile up to one target permanent that player controls with mana value 3 or greater. For each permanent exiled this way, its controller draws a card."
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { act, answer, find, mpScenario } from '../../m12/rules/helpers';
import { pass, put } from '../../m3/scenario';
import { card, full, named } from '../cmd3/helpers';

type Dec = { kind: string; options?: ObjectId[] | { id: string }[]; min?: number };
type Pick = (d: Dec) => Parameters<typeof answer>[1] | undefined;
/** Pass priority until the stack is empty, answering every decision with `pick` (undefined: the first legal answer). */
function drive(s0: GameState, pick: Pick = () => undefined): GameState {
  let s = s0;
  for (let g = 0; g < 80; g++) {
    const d = s.pending as unknown as Dec | undefined;
    if (d === undefined) break;
    if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
    const a = pick(d);
    if (a !== undefined) { s = answer(s, a); continue; }
    if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d.options as ObjectId[]).slice(0, d.min ?? 0) });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d.options as { id: string }[])[0]!.id] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    else break;
  }
  return s;
}


const obj = (id: ObjectId) => ({ kind: 'object' as const, id });
const exiledDefs = (s: GameState): string[] => s.zones.exile.map((id) => s.objects[id]!.defId).sort();
const handSize = (s: GameState, p: string): number => (s.zones.hand[p] ?? []).length;
/** Put one more card on TOP of a library (index 0 is the top, effects/refs.ts#topCards). */
const onTop = (s: GameState, p: string, name: string): void => { put(s, p, 'library', name); const lib = s.zones.library[p]!; lib.unshift(lib.pop()!); };

describe('CR 701.13a, 406.3, 607.2a: "Each player exiles the top card of their library face down." and "Each player turns face up all cards they own exiled with ~, then puts all permanent cards among them onto the battlefield."', () => {
  const BOX = card('Test Pandora Box', 'Artifact', '{0}: Each player exiles the top card of their library face down.\n{0}: Each player turns face up all cards they own exiled with ~, then puts all permanent cards among them onto the battlefield.');
  const BEAST = card('Test Boxed Beast', 'Creature — Beast', '', ['4', '4']);
  const RELIC = card('Test Boxed Relic', 'Artifact', '');
  const BOLT = card('Test Boxed Bolt', 'Instant', 'Draw a card.');
  const defs = [BOX, BEAST, RELIC, BOLT];
  const start = (): GameState => mpScenario({ defs, zones: { p1: { battlefield: ['Test Pandora Box'] } }, setup: (s) => { onTop(s, 'p1', 'Test Boxed Relic'); onTop(s, 'p1', 'Test Boxed Relic'); onTop(s, 'p2', 'Test Boxed Beast'); onTop(s, 'p3', 'Test Boxed Bolt'); onTop(s, 'p4', 'Test Boxed Beast'); } });
  const useBox = (s0: GameState, ability: string): GameState => drive(act(s0, { type: 'activate', player: 'p1', source: named(s0, 'Test Pandora Box')[0]!, ability }));
  it('is automated', () => expect(full(BOX)).toBe(true));
  it('every player exiles their own top card face down (four cards, one from each library)', () => {
    const s = useBox(start(), 'p:0:0');
    expect(exiledDefs(s)).toEqual(['Test Boxed Beast', 'Test Boxed Beast', 'Test Boxed Bolt', 'Test Boxed Relic']);
    expect(s.zones.exile.every((id) => s.objects[id]!.faceDown)).toBe(true);
    for (const p of ['p1', 'p2', 'p3', 'p4']) expect(s.zones.library[p]!.length).toBe(20);
  });
  it('turning them up puts the permanent cards onto the battlefield under their OWNERS\' control and leaves the instant exiled face up', () => {
    let s = useBox(start(), 'p:0:0');
    s = useBox(s, 'p:0:1');
    const beasts = named(s, 'Test Boxed Beast');
    expect(beasts.map((id) => s.objects[id]!.controller).sort()).toEqual(['p2', 'p4']);
    expect(named(s, 'Test Boxed Relic').map((id) => s.objects[id]!.controller)).toEqual(['p1']);
    expect(exiledDefs(s)).toEqual(['Test Boxed Bolt']); // negative: a nonpermanent card stays in exile
    expect(s.objects[s.zones.exile[0]!]!.faceDown).toBe(false); // ... turned face up
  });
  it('the real cost shape: the box is sacrificed as part of the cost and its second ability still finds the cards exiled with it (CR 607.2a, 608.2h)', () => {
    const REAL = card('Test Pandora Real', 'Artifact', '{0}: Each player exiles the top card of their library face down.\n{0}, Sacrifice this artifact: Each player turns face up all cards they own exiled with this artifact, then puts all permanent cards among them onto the battlefield.');
    const s0 = mpScenario({ defs: [...defs, REAL], zones: { p1: { battlefield: ['Test Pandora Real'] } }, setup: (s) => { onTop(s, 'p1', 'Test Boxed Relic'); onTop(s, 'p1', 'Test Boxed Relic'); onTop(s, 'p2', 'Test Boxed Beast'); onTop(s, 'p3', 'Test Boxed Bolt'); onTop(s, 'p4', 'Test Boxed Beast'); } });
    const box = (s: GameState): ObjectId => named(s, 'Test Pandora Real')[0]!;
    let s = drive(act(s0, { type: 'activate', player: 'p1', source: box(s0), ability: 'p:0:0' }));
    s = drive(act(s, { type: 'activate', player: 'p1', source: box(s), ability: 'p:0:1' }));
    expect(named(s, 'Test Pandora Real').length).toBe(0);
    expect(named(s, 'Test Boxed Beast').map((id) => s.objects[id]!.controller).sort()).toEqual(['p2', 'p4']);
    expect(exiledDefs(s)).toEqual(['Test Boxed Bolt']);
  });
  it('negative: a card already exiled by another source stays exiled when the box turns its own cards up', () => {
    const s0 = start();
    put(s0, 'p2', 'exile', 'Test Boxed Beast');
    const s = useBox(s0, 'p:0:1');
    expect(named(s, 'Test Boxed Beast').length).toBe(0);
    expect(exiledDefs(s)).toEqual(['Test Boxed Beast']);
  });
  it('negative: turning up before anything was exiled does nothing, and cards exiled by another source are untouched', () => {
    const s0 = start();
    const s = useBox(s0, 'p:0:1');
    expect(s.zones.exile.length).toBe(0);
    expect(named(s, 'Test Boxed Beast').length).toBe(0);
  });
});

describe('CR 102.3, 115.1, 601.2c, 608.2c, 121.1: "For each opponent, exile up to one target permanent that player controls with mana value 3 or greater. For each permanent exiled this way, its controller draws a card."', () => {
  const SPELL = card('Test Frog Spell', 'Sorcery', 'For each opponent, exile up to one target permanent that player controls with mana value 3 or greater. For each permanent exiled this way, its controller draws a card.');
  const BIG = card('Test Big Thing', 'Creature — Beast', '', ['3', '3'], '{3}');
  const SMALL = card('Test Small Thing', 'Creature — Bear', '', ['1', '1'], '{1}');
  const MINE = card('Test My Thing', 'Creature — Beast', '', ['3', '3'], '{3}');
  const defs = [SPELL, BIG, SMALL, MINE];
  const start = (): GameState => mpScenario({ defs, zones: { p1: { hand: ['Test Frog Spell'], battlefield: ['Test My Thing'] }, p2: { battlefield: ['Test Big Thing', 'Test Small Thing'] }, p3: { battlefield: ['Test Big Thing'] }, p4: { battlefield: ['Test Small Thing'] } } });
  const on = (s: GameState, p: string, name: string): ObjectId => find(s, name, 'battlefield', p);
  const cast = (s0: GameState, ids: ObjectId[]): GameState => drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Frog Spell', 'hand', 'p1') }), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: ids.map(obj) } as never : undefined));
  it('is automated', () => expect(full(SPELL)).toBe(true));
  it('exiles one permanent of mana value 3+ for each opponent and each of those players (not the caster) draws a card', () => {
    const s0 = start();
    const h = [2, 3, 4].map((i) => handSize(s0, `p${i}`));
    const s = cast(s0, [on(s0, 'p2', 'Test Big Thing'), on(s0, 'p3', 'Test Big Thing')]);
    expect(s.zones.exile.length).toBe(2);
    expect(named(s, 'Test Big Thing').length).toBe(0);
    expect([2, 3, 4].map((i) => handSize(s, `p${i}`))).toEqual([h[0]! + 1, h[1]! + 1, h[2]!]); // p4 had no target: no draw
    expect(handSize(s, 'p1')).toBe(handSize(s0, 'p1') - 1); // only the spell left the caster's hand
    expect(named(s, 'Test My Thing').length).toBe(1);
  });
  it('negative: a permanent of mana value 2 or less, or your own, is not a legal target; choosing no target draws nothing', () => {
    const s0 = start();
    const c = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Frog Spell', 'hand', 'p1') });
    const refused = (...ids: ObjectId[]): boolean => { try { answer(c, { kind: 'chooseTargets', targets: ids.map(obj) } as never); return false; } catch { return true; } };
    expect(refused(on(s0, 'p2', 'Test Small Thing'))).toBe(true);
    expect(refused(on(s0, 'p1', 'Test My Thing'))).toBe(true);
    expect(refused(on(s0, 'p2', 'Test Big Thing'), on(s0, 'p2', 'Test Small Thing'))).toBe(true); // one target for each opponent
    const s = cast(s0, []);
    expect(s.zones.exile.length).toBe(0);
    expect([2, 3, 4].map((i) => handSize(s, `p${i}`))).toEqual([2, 3, 4].map((i) => handSize(s0, `p${i}`)));
  });
});
