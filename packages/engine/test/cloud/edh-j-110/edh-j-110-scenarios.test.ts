/**
 * edh-j-110 (Commander group B/D, part 110): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the
 * cards' wordings, design 6.10), in four-player games. CR cites are from memory unless marked: listed as unverified in the record.
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities } from '../../../src/rules/abilities';
import { getChars, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer, mpScenario, pass } from '../../m12/rules/helpers';
import { full } from '../r3-cost/support';
import { castWith, synthetic } from '../../m6/costs/support';
import { applyAction } from '../../../src/index';
import { act as act2, activations, answer as answer2, card as card2, resolveAll as resolveAll2, scenario as scenario2 } from '../r3-cost/support';

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;
const idOf = (s: GameState, name: string, controller: PlayerId): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && s.objects[id]!.controller === controller)!;
const activate = (s: GameState, source: ObjectId, index = 0, player: PlayerId = 'p1'): GameState => act(s, { type: 'activate', player, source, ability: activatedAbilities(s, s.objects[source]!)[index]!.key } as never);
const dmg = (s: GameState, id: ObjectId): number => s.objects[id]!.damage;
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;

interface Script { number?: number; discard?: ObjectId; targets?: ObjectId[][]; players?: PlayerId[][]; divisions?: number[][]; totals?: number[] }
/** Plays on (passing priority until the stack is empty) answering the decisions from the script. */
function play(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  for (let i = 0; i < 300; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    const d = p as unknown as { min?: number; prompt: string; options?: ObjectId[]; total?: number; targets?: unknown[] };
    if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
    if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    if (p.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes: true }); continue; }
    if (p.kind === 'chooseNumber') { s = answer(s, { kind: 'chooseNumber', n: sc.number ?? d.min ?? 0 } as DecisionAnswer); continue; }
    if (p.kind === 'chooseObjects') { s = answer(s, { kind: 'chooseObjects', ids: sc.discard !== undefined && (d.options ?? []).includes(sc.discard) ? [sc.discard] : (d.options ?? []).slice(0, d.min ?? 0) }); continue; }
    if (p.kind === 'chooseTargets') {
      const pl = sc.players?.shift();
      const ids = pl === undefined ? (sc.targets?.shift() ?? []) : [];
      s = answer(s, { kind: 'chooseTargets', targets: (pl !== undefined ? pl.map((id) => ({ kind: 'player', id })) : ids.map((id) => ({ kind: 'object', id }))) as never } as DecisionAnswer); continue;
    }
    if (p.kind === 'chooseDivision') { sc.totals?.push(d.total ?? 0); s = answer(s, { kind: 'chooseDivision', amounts: sc.divisions?.shift() ?? (d.targets ?? []).map((_t, i) => (i === 0 ? (d.total ?? 0) - ((d.targets ?? []).length - 1) : 1)) }); continue; }
    throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
  }
  return s;
}

// ---- Avacyn's Judgment -----------------------------------------------------------------------------------------------------------------------------------------------
// Scryfall rulings (2016-04-08): the division is announced as part of casting and each chosen target must receive at least 1 damage; if some targets are illegal on resolution the original division applies. CR 702.35a-b (madness), 107.3a-b (X is 0 when not cast for an X cost), 601.2b-d, 614.15, 120.3.
const TEXT = "Madness {X}{R}\nTest Judgment deals 2 damage divided as you choose among any number of targets. If this spell's madness cost was paid, it deals X damage divided as you choose among those permanents and/or players instead.";
const JUDGE = synthetic('Test Judgment', 'Sorcery', '{1}{R}', TEXT);
const OUT = synthetic('Test Outlet', 'Artifact', '{0}', '{0}, Discard a card: Draw a card.');
const PEAK = synthetic('Test Peak', 'Land', '', '{T}: Add {R}.');
const OX = synthetic('Test Ox', 'Creature — Ox', '{3}', '', { power: '2', toughness: '12' });
const BIRD = synthetic('Test Bird', 'Creature — Bird', '{1}', '', { power: '1', toughness: '12' });
const WALL = synthetic('Test Wall', 'Creature — Wall', '{1}', '', { power: '0', toughness: '20' });

describe('CR 702.35a, 601.2d, 614.15: "~ deals 2 damage divided as you choose among any number of targets. If ~\'s madness cost was paid, it deals X damage divided as you choose among those permanents and/or players instead." (Avacyn\'s Judgment)', () => {
  const board = (): GameState => mpScenario({ players: 4, defs: [JUDGE, OUT, PEAK, OX, BIRD, WALL], zones: { p1: { hand: ['Test Judgment'], battlefield: ['Test Outlet', 'Test Peak', 'Test Peak', 'Test Peak', 'Test Peak', 'Test Peak', 'Test Peak'] }, p2: { battlefield: ['Test Ox', 'Test Bird'] }, p3: { battlefield: ['Test Wall'] } } });
  const madness = (x: number, script: Script): GameState => {
    const s0 = board();
    const card = s0.zones.hand.p1!.find((id) => nameOf(s0, id) === 'Test Judgment')!;
    return play(activate(s0, idOf(s0, 'Test Outlet', 'p1')), { number: x, discard: card, ...script });
  };
  it('is automated', () => expect(full(JUDGE), JSON.stringify(JUDGE.automation)).toBe(true));
  it('cast for its mana cost: 2 damage divided as announced (1 and 1) among two targets; X is not used', () => {
    const s0 = board();
    const [ox, bird, wall] = [idOf(s0, 'Test Ox', 'p2'), idOf(s0, 'Test Bird', 'p2'), idOf(s0, 'Test Wall', 'p3')];
    const s = play(castWith(s0, 'Test Judgment'), { targets: [[ox, bird]], divisions: [[1, 1]] });
    expect([dmg(s, ox), dmg(s, bird), dmg(s, wall)]).toEqual([1, 1, 0]);
  });
  it('cast for its mana cost: the whole 2 on one creature, a player can be the target too', () => {
    const s0 = board();
    const s = play(castWith(s0, 'Test Judgment'), { players: [['p3']], divisions: [[2]] });
    expect(life(s, 'p3')).toBe(18);
  });
  it('cast for its madness cost with X = 5: 5 damage divided as announced (3 and 2) among two targets, not 2', () => {
    const s0 = board();
    const [ox, wall] = [idOf(s0, 'Test Ox', 'p2'), idOf(s0, 'Test Wall', 'p3')];
    const s = madness(5, { targets: [[ox, wall]], divisions: [[3, 2]] });
    expect(dmg(s, ox)).toBe(3);
    expect(dmg(s, wall)).toBe(2);
  });
  it('cast for its madness cost with X = 3: the division asked for totals 3 (not 2), two creatures take 2 and 1', () => {
    const s0 = board();
    const [ox, bird] = [idOf(s0, 'Test Ox', 'p2'), idOf(s0, 'Test Bird', 'p2')];
    const totals: number[] = [];
    const s = madness(3, { targets: [[ox, bird]], divisions: [[2, 1]], totals });
    expect(totals).toEqual([3]);
    expect([dmg(s, ox), dmg(s, bird)]).toEqual([2, 1]);
  });
  it('cast for its madness cost with X = 0: no target can be chosen (each needs at least 1 damage), nothing is dealt', () => {
    const s0 = board();
    const ox = idOf(s0, 'Test Ox', 'p2');
    const s = madness(0, { targets: [[ox]] });
    expect(dmg(s, ox)).toBe(0);
  });
  it('negative: cast for its madness cost with X = 1 two targets are refused (at most one, ruling 2016-04-08)', () => {
    const s0 = board();
    const [ox, bird] = [idOf(s0, 'Test Ox', 'p2'), idOf(s0, 'Test Bird', 'p2')];
    const card = s0.zones.hand.p1!.find((id) => nameOf(s0, id) === 'Test Judgment')!;
    let s = play(activate(s0, idOf(s0, 'Test Outlet', 'p1')), { number: 1, discard: card, targets: [[ox]] });
    expect(dmg(s, ox)).toBe(1);
    s = s0;
    expect(() => madness(1, { targets: [[ox, bird]], divisions: [[1, 1]] })).toThrow();
  });
  it('negative: cast for its mana cost the total divided is 2 whatever X would be (not the madness X)', () => {
    const s0 = board();
    const [ox, bird] = [idOf(s0, 'Test Ox', 'p2'), idOf(s0, 'Test Bird', 'p2')];
    const totals: number[] = [];
    const s = play(castWith(s0, 'Test Judgment'), { targets: [[ox, bird]], divisions: [[1, 1]], totals });
    expect(totals).toEqual([2]);
    expect([dmg(s, ox), dmg(s, bird)]).toEqual([1, 1]);
  });
});

// ---- Illuminated Folio -----------------------------------------------------------------------------------------------------------------------------------------------
// Scryfall rulings (from memory, unverified): "You choose which two cards to reveal as you activate the ability. They don't leave your hand." CR 118.3, 701.20a, 105.1 (a color shared), 202.2.
const FOLIO = card2('Test Folio', 'Artifact', '{1}, {T}, Reveal two cards from your hand that share a color: Draw a card.', '{0}');
const RED1 = card2('Test Red Imp', 'Creature — Imp', '', '{R}', ['1', '1'], ['R']);
const RED2 = card2('Test Red Elf', 'Creature — Elf', '', '{R}', ['1', '1'], ['R']);
const BLUE1 = card2('Test Blue Fish', 'Creature — Fish', '', '{U}', ['1', '1'], ['U']);
const GOLD = card2('Test Gold Drake', 'Creature — Drake', '', '{U}{R}', ['2', '2'], ['U', 'R']);
const GREY = card2('Test Grey Golem', 'Artifact Creature — Golem', '', '{2}', ['1', '1']);
const FOLIO_DEFS = [FOLIO, RED1, RED2, BLUE1, GOLD, GREY];
const folioBoard = (hand: string[]): GameState =>
  scenario2(['Forest'], { defs: FOLIO_DEFS, p1: { battlefield: ['Test Folio', 'Forest'], hand, library: ['Test Red Imp', 'Test Blue Fish', 'Test Grey Golem'] } });
/** Answers the mana payment (automatically) until the next decision is not one. */
const payUntilPicking = (s0: GameState): GameState => { let s = s0; for (let i = 0; i < 5 && s.pending?.kind === 'payCost'; i++) s = answer2(s, { kind: 'payCost', auto: true }); return s; };
const handOf = (s: GameState): string[] => (s.zones.hand['p1'] ?? []).map((id) => s.objects[id]!.defId);

describe('CR 118.3, 701.20a, 105.1: "{1}, {T}, Reveal two cards from your hand that share a color: Draw a card." (Illuminated Folio)', () => {
  it('is automated', () => expect(full(FOLIO)).toBe(true));
  it('two red cards and a blue one: offered; revealing the two red cards draws a card and the revealed cards stay in the hand', () => {
    let s = folioBoard(['Test Red Imp', 'Test Red Elf', 'Test Blue Fish']);
    expect(activations(s, 'Test Folio')).toHaveLength(1);
    s = payUntilPicking(act2(s, activations(s, 'Test Folio')[0]!.action));
    expect(s.pending?.kind).toBe('priority'); // the only two cards that share a color are chosen without a question
    s = resolveAll2(s);
    expect(handOf(s).sort()).toEqual(['Test Blue Fish', 'Test Red Elf', 'Test Red Imp', 'Test Red Imp'].sort());
  });
  it('a multicolored card shares a color with a mono-colored one: a blue-red Drake and a blue Fish pay it', () => {
    expect(activations(folioBoard(['Test Gold Drake', 'Test Blue Fish']), 'Test Folio')).toHaveLength(1);
  });
  it('a choice of two cards that share no color is refused (red and blue)', () => {
    let s = folioBoard(['Test Red Imp', 'Test Red Elf', 'Test Blue Fish', 'Test Gold Drake']);
    s = payUntilPicking(act2(s, activations(s, 'Test Folio')[0]!.action));
    expect(s.pending?.kind).toBe('chooseObjects');
    const hand = s.zones.hand['p1'] ?? [];
    const red = hand.find((id) => s.objects[id]!.defId === 'Test Red Imp')!;
    const blue = hand.find((id) => s.objects[id]!.defId === 'Test Blue Fish')!;
    expect(applyAction(s, { type: 'answer', player: 'p1', answer: { kind: 'chooseObjects', ids: [red, blue] } } as never).error).toBeDefined();
  });
  it('negative: red and blue only, two colorless cards, or one card: no activation is offered', () => {
    expect(activations(folioBoard(['Test Red Imp', 'Test Blue Fish']), 'Test Folio')).toEqual([]);
    expect(activations(folioBoard(['Test Grey Golem', 'Test Grey Golem']), 'Test Folio')).toEqual([]);
    expect(activations(folioBoard(['Test Red Imp']), 'Test Folio')).toEqual([]);
  });
});
