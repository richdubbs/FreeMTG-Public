/**
 * edh-j-673: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings), in four-player Free-for-All games. Each test is named after the rule it
 * checks, with its negative case. CR cites are from memory (unverified).
 *
 *   CR 608.2d, 110.2, 613.1b, 701.15a   "When this creature enters, reveal cards from the top of your library until you reveal X creature cards, where X is the number of opponents you have. Put those
 *   creature cards onto the battlefield, then shuffle. They're goaded for the rest of the game. For each of those permanents, choose a different opponent. Each opponent gains control of the permanent
 *   for which they were chosen." (Dack Fayden, Helping Hand)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type OracleCard, type PlayerId } from '../../../src/index';
import { controllerOf } from '../../../src/rules/characteristics';
import { act, answer, find, mpScenario, resolveStack } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const TEXT = "When Test Dack enters, reveal cards from the top of your library until you reveal X creature cards, where X is the number of opponents you have. Put those creature cards onto the battlefield, then shuffle. They're goaded for the rest of the game. For each of those permanents, choose a different opponent. Each opponent gains control of the permanent for which they were chosen.";
const DACK = card('Test Dack', 'Creature — Human', TEXT, ['2', '2']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const RING = card('Test Ring', 'Artifact', '');
const DEFS = [DACK, BEAR, RING];

interface Run { s: GameState; asked: { player: string; options: string[] }[] }

/** p1 casts Test Dack; every opponent choice is answered by `pick` (the offered ids, the number of the question); the permanents are put by the first-listed library cards. */
function play(players: number, library: string[], pick: (options: string[], n: number) => string): Run {
  const s0 = mpScenario({ players, defs: DEFS, zones: { p1: { hand: ['Test Dack'], library } } });
  let t = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Dack', 'hand', 'p1') });
  const asked: Run['asked'] = [];
  for (let i = 0; i < 200 && (t.zones.stack.length > 0 || (t.pending && t.pending.kind !== 'priority')); i++) {
    const p = t.pending!;
    if (p.kind === 'priority') { t = act(t, { type: 'pass', player: p.player }); continue; }
    if (p.kind === 'payCost') { t = answer(t, { kind: 'payCost', auto: true }); continue; }
    if (p.kind === 'order') { t = answer(t, { kind: 'order', ids: p.items.map((x) => x.id) }); continue; }
    if (p.kind !== 'chooseOption') throw new Error(`unexpected decision ${JSON.stringify(p).slice(0, 300)}`);
    const options = p.options.map((o) => o.id);
    asked.push({ player: p.player, options });
    t = answer(t, { kind: 'chooseOption', ids: [pick(options, asked.length)] } as DecisionAnswer);
  }
  return { s: resolveStack(t), asked };
}
const bears = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Bear');
const controllers = (s: GameState): string[] => bears(s).map((id) => controllerOf(s, id)).sort();
const controllerOfBears = (s: GameState): string[] => bears(s).map((id) => controllerOf(s, id));

const LIB = ['Test Bear', 'Test Ring', 'Test Bear', 'Test Ring', 'Test Bear', 'Test Bear'];

/** Pass priority until the next declare-attackers decision (the next player's turn). */
function toAttackers(s0: GameState): GameState {
  let s = s0;
  for (let i = 0; i < 300 && s.pending?.kind !== 'declareAttackers'; i++) {
    if (s.pending?.kind !== 'priority') throw new Error(`unexpected decision ${JSON.stringify(s.pending).slice(0, 200)}`);
    s = act(s, { type: 'pass', player: s.pending.player });
  }
  return s;
}

describe('CR 608.2d, 110.2, 613.1b, 701.15a (Dack Fayden, Helping Hand)', () => {
  it('is full', () => expect(DACK.automation.level).toBe('full'));
  it('X is the number of opponents: three creature cards are put onto the battlefield, the noncreature cards revealed on the way are not (negative case)', () => {
    const r = play(4, LIB, (o) => o[0]!);
    expect(bears(r.s).length).toBe(3);
    expect(r.s.zones.battlefield.filter((id) => r.s.defs[r.s.objects[id]!.defId]!.name === 'Test Ring')).toEqual([]);
  });
  it('each opponent gains control of exactly one of the permanents, never the same opponent twice, and the controller keeps none', () => {
    const r = play(4, LIB, (o) => o[0]!);
    expect(controllers(r.s)).toEqual(['p2', 'p3', 'p4']);
    // the second question no longer offers the opponent who got the first permanent, the third has one candidate left and is not asked
    expect(r.asked.length).toBe(2);
    expect(r.asked[0]!.options.length).toBe(3);
    expect(r.asked[1]!.options.length).toBe(2);
    expect(r.asked[1]!.options).not.toContain(r.asked[0]!.options[0]);
  });
  it('the controller decides who gets which: choosing the last candidate each time hands the permanents out in another order', () => {
    const first = play(4, LIB, (o) => o[0]!);
    const last = play(4, LIB, (o) => o[o.length - 1]!);
    expect(controllers(last.s)).toEqual(['p2', 'p3', 'p4']);
    expect(controllerOfBears(first.s)).not.toEqual(controllerOfBears(last.s));
  });
  it('two opponents: two creature cards are put and each opponent gets one, the question is asked once and the last candidate is settled by itself (negative case: nothing stays with the controller)', () => {
    const r = play(3, LIB, (o) => o[0]!);
    expect(controllers(r.s)).toEqual(['p2', 'p3']);
    expect(r.asked.length).toBe(1);
  });
  it('the permanents are goaded for the rest of the game: the opponent whose turn comes first must attack with the one they got (CR 701.15a-b)', () => {
    const r = play(4, LIB, (o) => o[0]!);
    const s = toAttackers(r.s);
    expect(s.pending!.player).toBe('p2');
    expect(() => answer(s, { kind: 'declareAttackers', attacks: [] })).toThrow();
  });
  it('a library with fewer creature cards than X: only those are put and handed over, each to a different opponent', () => {
    const r = play(4, ['Test Ring', 'Test Bear', 'Test Ring', 'Test Ring'], (o) => o[0]!);
    expect(controllers(r.s).length).toBe(1);
    expect(['p2', 'p3', 'p4']).toContain(controllers(r.s)[0]);
  });
  it('the creature itself stays with its controller (negative case)', () => {
    const r = play(4, LIB, (o) => o[0]!);
    const dack = r.s.zones.battlefield.find((id) => r.s.defs[r.s.objects[id]!.defId]!.name === 'Test Dack')!;
    expect(controllerOf(r.s, dack)).toBe('p1');
  });
});
