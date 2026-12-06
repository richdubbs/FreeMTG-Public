/**
 * Round edh-e-72 (group E, EDHREC 30,001-32,341): the behaviour it added, played through the engine with synthetic cards compiled by the game's default compiler (wordings invented,
 * design 6.10), each with its negative case.
 *
 *   CR 615.1, 120.3     "Prevent all damage that ~ would deal to red creatures." (sta.edhe72.prevent.dealtBySelf.toFilter)
 *   CR 508.1h, 118.3    "~ can't attack unless you sacrifice a Forest." / "... return an enchantment you control to its owner's hand." (sta.edhe72.self.cantAttack.unlessSacrifice, .unlessReturn)
 *   CR 106.12, 614.1a   "Until end of turn, if you tap a land you control for mana, it produces {G} instead of any other type." (eff.edhe72.untilEot.yourLand.tapped.onlyType)
 *   CR 702.33d, 608.2c  "Counter target spell if it was kicked." (wasCast.object of the target spell)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, getChars, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, advanceTo, answer, find, pool, scenario } from '../../m3/scenario';
import { attackWith, card, full, pt, resolveAll, settle } from '../cmd3/helpers';
import { declareAttackers, pass, toDeclareAttackers, tweak } from '../../m4/helpers';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, who?: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who))!;
const has = (s: GameState, name: string): boolean => s.zones.battlefield.some((id) => nameOf(s, id) === name);
const colored = (name: string, type: string, text: string, color: string, pt: [string, string] = ['2', '2'], cost = '{1}'): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [color], power: pt[0], toughness: pt[1] } as OracleCard);
const damageOf = (s: GameState, id: ObjectId): number => s.objects[id]?.damage ?? 0;
const activate = (s: GameState, name: string, who = 'p1', targets: ObjectId[] = []): GameState => {
  const src = on(s, name, who);
  let t = act(s, { type: 'activate', player: who, source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key } as never);
  t = settle(t, { targets: targets.map((id) => ({ kind: 'object' as const, id })) });
  return resolveAll(t);
};

const FOREST = card('Forest', 'Basic Land — Forest', '{T}: Add {G}.');
const PLAINS = card('Plains', 'Basic Land — Plains', '{T}: Add {W}.');
const ISLAND = card('Island', 'Basic Land — Island', '{T}: Add {U}.');

describe('CR 615.1, 120.3: "Prevent all damage that ~ would deal to red creatures." (Indentured Oaf)', () => {
  const BEAST = card('Test Gentle Beast', 'Creature — Beast', "Prevent all damage that Test Gentle Beast would deal to red creatures.\n{T}: Test Gentle Beast deals 3 damage to target creature.", ['3', '3']);
  const RED = colored('Test Red Imp', 'Creature — Imp', '', 'R', ['1', '2']);
  const GREEN = colored('Test Green Imp', 'Creature — Imp', '', 'G', ['1', '2']);
  const board = (): GameState => scenario([], { defs: [BEAST, RED, GREEN], p1: { battlefield: ['Test Gentle Beast'] }, p2: { battlefield: ['Test Red Imp', 'Test Green Imp'] } });
  it('is full', () => expect(full(BEAST), JSON.stringify(BEAST.automation)).toBe(true));
  it('damage the creature would deal to a red creature is prevented: the red creature is unharmed', () => {
    const s0 = board();
    const s = activate(s0, 'Test Gentle Beast', 'p1', [on(s0, 'Test Red Imp')]);
    expect(has(s, 'Test Red Imp')).toBe(true);
    expect(damageOf(s, on(s, 'Test Red Imp'))).toBe(0);
  });
  it('negative: damage to a creature that is not red is dealt (it dies)', () => {
    const s0 = board();
    const s = activate(s0, 'Test Gentle Beast', 'p1', [on(s0, 'Test Green Imp')]);
    expect(has(s, 'Test Green Imp')).toBe(false);
  });
});

describe('CR 508.1h, 118.3: "~ can\'t attack unless you sacrifice a Forest." / "... return an enchantment you control to its owner\'s hand."', () => {
  const DRAKE = card('Test Greedy Drake', 'Creature — Drake', "Flying\nTest Greedy Drake can't attack unless you sacrifice a Forest.", ['2', '2']);
  const SERPENT = card('Test Shy Serpent', 'Creature — Serpent', "Test Shy Serpent can't attack unless you return an enchantment you control to its owner's hand.", ['2', '2']);
  const ENCH = card('Test Charm', 'Enchantment', '');
  const D = [DRAKE, SERPENT, ENCH, FOREST];
  const forests = (s: GameState): number => s.zones.battlefield.filter((id) => nameOf(s, id) === 'Forest').length;
  it('both are full', () => { expect(full(DRAKE), JSON.stringify(DRAKE.automation)).toBe(true); expect(full(SERPENT), JSON.stringify(SERPENT.automation)).toBe(true); });
  const drake = (extra: string[] = ['Forest', 'Forest']): GameState => scenario([], { defs: D, p1: { battlefield: ['Test Greedy Drake', ...extra] } });
  it('Drake: attacking sacrifices one Forest and the Drake attacks', () => {
    let s = toDeclareAttackers(drake());
    s = settle(declareAttackers(s, [[on(s, 'Test Greedy Drake')]]));
    expect(forests(s)).toBe(1);
    expect(s.combat?.attackers.map((a) => a.id)).toContain(on(s, 'Test Greedy Drake'));
  });
  it('negative: without a Forest to sacrifice the declaration is refused (CR 118.3)', () => {
    const s = toDeclareAttackers(drake([]));
    expect(() => declareAttackers(s, [[on(s, 'Test Greedy Drake')]])).toThrow();
  });
  it('negative: the player may decline to pay: no Forest is sacrificed', () => {
    let s = toDeclareAttackers(drake());
    s = settle(declareAttackers(s, [[on(s, 'Test Greedy Drake')]]), { yes: false });
    expect(forests(s)).toBe(2);
    expect(s.combat?.attackers.map((a) => a.id) ?? []).not.toContain(on(s, 'Test Greedy Drake')); // declining pays nothing and does not attack
  });
  it('negative: a land that is not a Forest is no payment (only Forests were named)', () => {
    const s = toDeclareAttackers(scenario([], { defs: [...D, PLAINS], p1: { battlefield: ['Test Greedy Drake', 'Plains'] } }));
    expect(() => declareAttackers(s, [[on(s, 'Test Greedy Drake')]])).toThrow();
  });
  it('Serpent: attacking returns an enchantment you control to its owner\'s hand', () => {
    const s0 = scenario([], { defs: D, p1: { battlefield: ['Test Shy Serpent', 'Test Charm'] } });
    let s = toDeclareAttackers(s0);
    s = settle(declareAttackers(s, [[on(s, 'Test Shy Serpent')]]));
    expect(has(s, 'Test Charm')).toBe(false);
    expect(s.zones.hand.p1!.map((id) => nameOf(s, id))).toContain('Test Charm');
    expect(s.combat?.attackers.length).toBe(1);
  });
  it('negative: with no enchantment the Serpent can not attack', () => {
    const s = toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: ['Test Shy Serpent'] } }));
    expect(() => declareAttackers(s, [[on(s, 'Test Shy Serpent')]])).toThrow();
  });
  it('negative: an enchantment an opponent controls is no payment ("you control")', () => {
    const s = toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: ['Test Shy Serpent'] }, p2: { battlefield: ['Test Charm'] } }));
    expect(() => declareAttackers(s, [[on(s, 'Test Shy Serpent')]])).toThrow();
  });
});

describe('CR 106.12, 614.1a: "Until end of turn, if you tap a land you control for mana, it produces {G} instead of any other type." (Deep Water)', () => {
  const WATER = card('Test Murky Pool', 'Enchantment', '{U}: Until end of turn, if you tap a land you control for mana, it produces {G} instead of any other type.');
  const tap = (s: GameState, name: string, who: string): GameState => {
    const src = on(s, name, who);
    return settle(act(s, { type: 'activate', player: who, source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key } as never));
  };
  const board = (): GameState => scenario([], { defs: [WATER, ISLAND, PLAINS], p1: { battlefield: ['Test Murky Pool', 'Island', 'Plains'] }, p2: { battlefield: ['Plains'] } });
  it('is full', () => expect(full(WATER), JSON.stringify(WATER.automation)).toBe(true));
  it('before the ability a Plains produces {W}; after it, a Plains you control produces {G}', () => {
    const s0 = board();
    expect(pool(tap(s0, 'Plains', 'p1'), 'p1')).toBe('W');
    const s = activate(s0, 'Test Murky Pool', 'p1');
    expect(pool(tap(s, 'Plains', 'p1'), 'p1')).toBe('G');
  });
  it('negative: a land an opponent controls is not changed', () => {
    const s = pass(activate(board(), 'Test Murky Pool', 'p1')); // p1 passes: p2 has priority
    expect(s.pending!.player).toBe('p2');
    expect(pool(tap(s, 'Plains', 'p2'), 'p2')).toBe('W');
  });
});

describe('CR 702.33d, 608.2c: "Counter target creature spell if it was kicked." (Ertai\'s Trickery)', () => {
  const SNIP = card('Test Snip', 'Instant', 'Counter target creature spell if it was kicked.');
  const KICKER = card('Test Kicked Bear', 'Creature — Bear', 'Kicker {1}', ['2', '2'], '{0}');
  const D = [SNIP, KICKER];
  const play = (kicked: boolean): GameState => {
    const s0 = scenario([], { defs: [...D, FOREST], p1: { hand: ['Test Kicked Bear'], battlefield: ['Forest', 'Forest'] }, p2: { hand: ['Test Snip'] } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Kicked Bear', 'hand', 'p1') });
    for (let i = 0; i < 12 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: kicked });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [kicked ? (d as { options: { id: string }[] }).options.at(-1)!.id : (d as { options: { id: string }[] }).options[0]!.id] });
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    s = pass(s); // p1 passes priority; p2 may respond
    s = settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Snip', 'hand', 'p2') }), { targets: [{ kind: 'object', id: s.zones.stack[0]! }] });
    return resolveAll(s);
  };
  it('a kicked spell is countered', () => { expect(has(play(true), 'Test Kicked Bear')).toBe(false); });
  it('negative: a spell cast without the kicker is not countered', () => { expect(has(play(false), 'Test Kicked Bear')).toBe(true); });
});
