/**
 * Commander replacement worker, round edh-j-327: the round's cards played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Alice (p1) is the active player of turn 1; Bob (p2), Carol (p3) and Dan (p4) are the others. CR cites are from memory, unverified.
 *
 *   CR 608.2d, 611.2a, 611.2c, 613.4c   Starlight Spectacular: "At the beginning of combat on your turn, choose creatures you control one at a time until each creature you control has been
 *                                        chosen. Each of those creatures gets +1/+1 until end of turn for each creature chosen before it." (Scryfall rulings of 2026-01-16 not fetched in this session)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { legal } from '../../m3/scenario';
import { card, full } from '../r3-cost/support';
import { act, answer, find, mpScenario, nameOf, passUntil, resolveStack } from '../../m12/rules/helpers';

const PLAN = card('Test Starlight', 'Sorcery', 'Choose creatures you control one at a time until each creature you control has been chosen. Each of those creatures gets +1/+1 until end of turn for each creature chosen before it.');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const WALL = card('Test Wall', 'Creature — Wall', 'Defender', '{0}', ['0', '4']);

const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id); return `${c.power}/${c.toughness}`; };
const onField = (s: GameState, name: string, p: string): ObjectId[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name && s.objects[id]!.controller === p);
/** Alice casts the sorcery in her first main phase and resolves it; `pick` orders the creatures when she is asked (undefined: the answer is refused as not asked). */
function play(defs: ReturnType<typeof card>[], zones: Parameters<typeof mpScenario>[0] extends infer O ? O extends { zones?: infer Z } ? Z : never : never, pick: (ids: string[], s: GameState) => string[]): { s: GameState; asked: number } {
  let s = mpScenario({ defs, zones });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Starlight', 'hand', 'p1') });
  let asked = 0;
  for (let i = 0; i < 50 && s.zones.stack.length > 0; i++) {
    if (s.pending?.kind === 'order') { asked += 1; s = answer(s, { kind: 'order', ids: pick(s.pending.items.map((x: { id: string }) => x.id), s) }); continue; }
    if (s.pending?.kind === 'priority') { s = act(s, { type: 'pass', player: s.pending.player }); continue; }
    s = resolveStack(s);
  }
  return { s, asked };
}

describe('CR 608.2d, 611.2c: "Choose creatures you control one at a time ... Each of those creatures gets +1/+1 until end of turn for each creature chosen before it." (Starlight Spectacular)', () => {
  const defs = [PLAN, BEAR, WALL];
  it('is full', () => expect(full(PLAN)).toBe(true));
  it('the first creature chosen gets nothing, the second +1/+1, the third +2/+2, in the order Alice picks', () => {
    const zones = { p1: { hand: ['Test Starlight'], battlefield: ['Test Bear', 'Test Bear', 'Test Wall'] } };
    const { s, asked } = play(defs, zones, (ids, st) => { const wall = ids.find((i) => nameOf(st, i) === 'Test Wall')!; return [...ids.filter((i) => i !== wall), wall]; });
    expect(asked).toBe(1);
    const [b1, b2] = onField(s, 'Test Bear', 'p1');
    const [w] = onField(s, 'Test Wall', 'p1');
    // the wall is chosen last: +2/+2; the two bears were chosen first and second: +0/+0 and +1/+1
    expect(pt(s, w!)).toBe('2/6');
    expect([pt(s, b1!), pt(s, b2!)].sort()).toEqual(['2/2', '3/3']);
  });
  it('the chosen order decides: the reverse order gives the other creatures the bonus', () => {
    const zones = { p1: { hand: ['Test Starlight'], battlefield: ['Test Bear', 'Test Bear', 'Test Wall'] } };
    const { s } = play(defs, zones, (ids, st) => { const wall = ids.find((i) => nameOf(st, i) === 'Test Wall')!; return [wall, ...ids.filter((i) => i !== wall)]; });
    const [w] = onField(s, 'Test Wall', 'p1');
    expect(pt(s, w!)).toBe('0/4');
    expect(onField(s, 'Test Bear', 'p1').map((id) => pt(s, id)).sort()).toEqual(['3/3', '4/4']);
  });
  it("creatures Bob controls are not chosen and get nothing; one creature of Alice's is not asked about and gets nothing", () => {
    const zones = { p1: { hand: ['Test Starlight'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Wall'] } };
    const { s, asked } = play(defs, zones, (ids) => ids);
    expect(asked).toBe(0);
    expect(pt(s, onField(s, 'Test Bear', 'p1')[0]!)).toBe('2/2');
    expect(pt(s, onField(s, 'Test Bear', 'p2')[0]!)).toBe('2/2');
    expect(pt(s, onField(s, 'Test Wall', 'p2')[0]!)).toBe('0/4');
  });
  it('with Alice having no creatures the spell does nothing (no order is asked)', () => {
    const zones = { p1: { hand: ['Test Starlight'] }, p2: { battlefield: ['Test Bear'] } };
    const { s, asked } = play(defs, zones, (ids) => ids);
    expect(asked).toBe(0);
    expect(pt(s, onField(s, 'Test Bear', 'p2')[0]!)).toBe('2/2');
  });
  it('the bonus lasts until end of turn only', () => {
    const zones = { p1: { hand: ['Test Starlight'], battlefield: ['Test Bear', 'Test Wall'] } };
    const { s } = play(defs, zones, (ids, st) => { const wall = ids.find((i) => nameOf(st, i) === 'Test Wall')!; return [...ids.filter((i) => i !== wall), wall]; });
    expect(pt(s, onField(s, 'Test Wall', 'p1')[0]!)).toBe('1/5');
    const next = passUntil(s, (t) => t.turn.number >= 2, 'the next turn');
    expect(pt(next, onField(next, 'Test Wall', 'p1')[0]!)).toBe('0/4');
  });
});

// ---- Helm of Kaldra ------------------------------------------------------------------------------------------------------------------------------------------------
const NAMED = 'If you control Equipment named Test Helm, Test Sword, and Test Shield, create Test Hero, a legendary 4/4 colorless Avatar creature token. Attach those Equipment to it.';
const HELM = card('Test Helm', 'Legendary Artifact — Equipment', `Equipped creature has first strike.\n{1}: ${NAMED}\nEquip {2}`);
const SWORD = card('Test Sword', 'Legendary Artifact — Equipment', 'Equipped creature gets +5/+5.\nEquip {4}');
const SHIELD = card('Test Shield', 'Legendary Artifact — Equipment', 'Equipped creature has indestructible.\nEquip {4}');

describe('CR 608.2c, 701.3a, 111.4: "If you control Equipment named A, B, and C, create D, a legendary 4/4 ... token. Attach those Equipment to it." (Helm of Kaldra)', () => {
  const defs = [HELM, SWORD, SHIELD, BEAR];
  const activateHelm = (s: GameState): GameState => {
    const a = legal(s, 'p1', 'activate').find((x) => x.label.startsWith('Test Helm:'))!;
    return resolveStack(act(s, a.action));
  };
  const run = (zones: Parameters<typeof mpScenario>[0] extends infer O ? O extends { zones?: infer Z } ? Z : never : never) => activateHelm(mpScenario({ defs, zones }));
  const attachedTo = (s: GameState, name: string, p = 'p1'): string | undefined => onField(s, name, p).map((id) => s.objects[id]!.attachedTo)[0];
  it('is full', () => expect(full(HELM)).toBe(true));
  it('with all three Equipment, it creates the 4/4 legendary token and attaches all three to it (the Sword +5/+5 shows)', () => {
    const s = run({ p1: { battlefield: ['Plains', 'Test Helm', 'Test Sword', 'Test Shield', 'Test Bear'] } });
    const hero = onField(s, 'Test Hero', 'p1');
    expect(hero.length).toBe(1);
    expect(pt(s, hero[0]!)).toBe('9/9'); // 4/4 and the Sword's +5/+5
    for (const n of ['Test Helm', 'Test Sword', 'Test Shield']) expect(attachedTo(s, n), n).toBe(hero[0]);
  });
  it('without the Sword, or without the Shield, nothing happens: no token, nothing moves', () => {
    for (const missing of ['Test Sword', 'Test Shield']) {
      const s = run({ p1: { battlefield: ['Plains', 'Test Helm', 'Test Bear', ...['Test Sword', 'Test Shield'].filter((n) => n !== missing)] } });
      expect(onField(s, 'Test Hero', 'p1'), missing).toEqual([]);
      expect(attachedTo(s, 'Test Helm'), missing).toBeUndefined();
    }
  });
  it("an Equipment of those names that an opponent controls does not count", () => {
    const s = run({ p1: { battlefield: ['Plains', 'Test Helm', 'Test Sword'] }, p2: { battlefield: ['Test Shield'] } });
    expect(onField(s, 'Test Hero', 'p1')).toEqual([]);
  });
});
