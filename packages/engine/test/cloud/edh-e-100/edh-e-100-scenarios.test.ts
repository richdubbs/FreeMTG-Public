/**
 * Round edh-e-100 (Commander group E, game cards 1/4): the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by
 * the game's default compiler. Alice (p1) is the active player of turn 1. Each test is named after the rule it checks, with its negative case. CR cites from memory
 * unverified.
 *
 *   CR 509.1b, 506.2, 109.4       "~ can't be blocked as long as defending player controls the most creatures or is tied for the most."
 *   CR 509.1b, 205.3m             "~ can't be blocked unless defending player controls three or more creatures that share a creature type."
 *   CR 509.1a, 509.3, 604.1       "~ gets -2/-0 as long as two or more creatures are blocking it."
 *   CR 615.1a, 120.3, 201.2       "Prevent all damage that would be dealt to you and permanents you control by sources with the chosen name."
 *   CR 601.3b, 702.8a, 604.1      "As long as you control a green or blue permanent, you may cast this spell as though it had flash."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DeclareBlockersDecision, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, legal, pass, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers } from '../../m4/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}', colors: string[] = []): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const blockers = (s: GameState): DeclareBlockersDecision => s.pending as DeclareBlockersDecision;
const canBlock = (s: GameState, blocker: ObjectId, attacker: ObjectId): boolean => s.pending?.kind === 'declareBlockers' && blockers(s).candidates.some((c) => c.id === blocker && c.attackers.includes(attacker));
const attackWith = (s: GameState, ids: ObjectId[]): GameState =>
  passUntil(declareAttackers(toDeclareAttackers(s), ids.map((id) => [id] as [ObjectId])), (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'combatDamage' || x.turn.step === 'endCombat', 'blockers');
const power = (s: GameState, id: ObjectId): string => String(getChars(s, id)!.power);
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });

/** Answer what comes up until the stack is empty and priority is back: costs automatically, yes to "may", the given targets and answers in order. */
function settle(s0: GameState, o: { targets?: TargetChoice[][]; answers?: Parameters<typeof answer>[1][] } = {}): GameState {
  let s = s0;
  const targets = [...(o.targets ?? [])];
  const answers = [...(o.answers ?? [])];
  for (let guard = 0; guard < 60 && s.pending && (s.pending.kind !== 'priority' || s.zones.stack.length > 0); guard++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: targets.shift() ?? [] });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseName') s = answer(s, answers.shift() ?? { kind: 'chooseName', name: 'Nothing' });
    else if (d.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
}
const cast = (s: GameState, name: string, o: Parameters<typeof settle>[1] = {}): GameState => settle(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), o);

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}', ['G']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['3', '3']);
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', ['1', '1']);

// ---------------------------------------------------------------------------------------------------------------------------------
// "~ can't be blocked as long as defending player controls the most creatures or is tied for the most."
// ---------------------------------------------------------------------------------------------------------------------------------
const PHANTOM = card('Test Phantom', 'Creature — Horror', "This creature can't be blocked as long as defending player controls the most creatures or is tied for the most.", ['2', '2']);
describe('CR 509.1b, 109.4: "can\'t be blocked as long as defending player controls the most creatures or is tied for the most"', () => {
  it('is automated', () => expect(full(PHANTOM), JSON.stringify(PHANTOM.automation)).toBe(true));
  const board = (mine: number, theirs: number): GameState => scenario([], {
    p1: { battlefield: ['Test Phantom', ...Array.from({ length: mine }, () => 'Test Ogre')] },
    p2: { battlefield: ['Test Bear', ...Array.from({ length: theirs }, () => 'Test Golem')] }, defs: [PHANTOM, BEAR, OGRE, GOLEM],
  });
  it('the defending player with strictly fewer creatures than the other player: it can be blocked; tied or more: it cannot', () => {
    // creatures: p1 has 1 + mine, p2 has 1 + theirs
    for (const [mine, theirs, blockable] of [[2, 0, true], [1, 0, true], [0, 0, false], [0, 1, false], [2, 1, true], [3, 3, false]] as const) {
      const s0 = board(mine, theirs);
      const phantom = find(s0, 'Test Phantom', 'battlefield', 'p1');
      const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
      expect(canBlock(attackWith(s0, [phantom]), bear, phantom), `p1 ${1 + mine}, p2 ${1 + theirs}`).toBe(blockable);
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------------------------
// "~ can't be blocked unless defending player controls three or more creatures that share a creature type."
// ---------------------------------------------------------------------------------------------------------------------------------
const WURM = card('Test Wurm', 'Creature — Wurm', "This creature can't be blocked unless defending player controls three or more creatures that share a creature type.", ['3', '3']);
describe('CR 509.1b, 205.3m: "can\'t be blocked unless defending player controls three or more creatures that share a creature type"', () => {
  it('is automated', () => expect(full(WURM), JSON.stringify(WURM.automation)).toBe(true));
  it('three Bears of the defending player: it can be blocked; two Bears and an Ogre: it cannot; the attacking player\'s own Bears do not count', () => {
    const run = (theirs: string[], mine: string[]): boolean => {
      const s0 = scenario([], { p1: { battlefield: ['Test Wurm', ...mine] }, p2: { battlefield: theirs }, defs: [WURM, BEAR, OGRE] });
      const wurm = find(s0, 'Test Wurm', 'battlefield', 'p1');
      const first = s0.zones.battlefield.find((id) => s0.objects[id]!.controller === 'p2')!;
      return canBlock(attackWith(s0, [wurm]), first, wurm);
    };
    expect(run(['Test Bear', 'Test Bear', 'Test Bear'], [])).toBe(true);
    expect(run(['Test Bear', 'Test Bear', 'Test Ogre'], [])).toBe(false);
    expect(run(['Test Bear', 'Test Bear'], ['Test Bear', 'Test Bear', 'Test Bear'])).toBe(false);
    expect(run(['Test Bear', 'Test Bear', 'Test Bear', 'Test Ogre'], [])).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------------------------------------------
// "~ gets -2/-0 as long as two or more creatures are blocking it."
// ---------------------------------------------------------------------------------------------------------------------------------
const BRUTE = card('Test Brute', 'Creature — Cyclops', 'This creature gets -2/-0 as long as two or more creatures are blocking it.', ['4', '4']);
describe('CR 509.1a, 509.3, 604.1: "gets -2/-0 as long as two or more creatures are blocking it"', () => {
  it('is automated', () => expect(full(BRUTE), JSON.stringify(BRUTE.automation)).toBe(true));
  const fight = (n: number): { s: GameState; brute: ObjectId } => {
    const s0 = scenario([], { p1: { battlefield: ['Test Brute'] }, p2: { battlefield: Array.from({ length: n }, () => 'Test Bear') }, defs: [BRUTE, BEAR] });
    const brute = find(s0, 'Test Brute', 'battlefield', 'p1');
    const bears = s0.zones.battlefield.filter((id) => s0.objects[id]!.controller === 'p2');
    const s = declareBlockers(attackWith(s0, [brute]), bears.map((b) => [b, brute] as [ObjectId, ObjectId]));
    return { s, brute };
  };
  it('two blockers: power 2; one blocker: power 4; no blocker: power 4', () => {
    expect(power(fight(2).s, fight(2).brute)).toBe('2');
    expect(power(fight(3).s, fight(3).brute)).toBe('2');
    expect(power(fight(1).s, fight(1).brute)).toBe('4');
  });
  it('negative: before blockers are declared (and with no blockers) the power is the printed 4', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Brute'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] }, defs: [BRUTE, BEAR] });
    const brute = find(s0, 'Test Brute', 'battlefield', 'p1');
    expect(power(s0, brute)).toBe('4');
    expect(power(attackWith(s0, [brute]), brute)).toBe('4');
  });
});

// ---------------------------------------------------------------------------------------------------------------------------------
// "Prevent all damage that would be dealt to you and permanents you control by sources with the chosen name."
// ---------------------------------------------------------------------------------------------------------------------------------
const WARD = card('Test Ward Stone', 'Enchantment', "As this enchantment enters, choose a card name.\nPrevent all damage that would be dealt to you and permanents you control by sources with the chosen name.", undefined, '{0}');
const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 3 damage to target player.');
const ZIP = card('Test Zip', 'Instant', 'Test Zip deals 3 damage to target player.');
const ZAPBEAR = card('Test Zap Bear', 'Instant', 'Test Zap Bear deals 3 damage to target creature.');
describe('CR 615.1a, 120.3, 201.2: "Prevent all damage that would be dealt to you and permanents you control by sources with the chosen name"', () => {
  it('is automated', () => expect(full(WARD), JSON.stringify(WARD.automation)).toBe(true));
  const start = (): GameState => {
    const s0 = scenario([], { p1: { hand: ['Test Ward Stone', 'Test Zap', 'Test Zip'], battlefield: ['Test Ogre'] }, defs: [WARD, ZAP, ZIP, ZAPBEAR, OGRE] });
    return cast(s0, 'Test Ward Stone', { answers: [{ kind: 'chooseName', name: 'Test Zap' }] });
  };
  const life = (s: GameState): number => s.players.find((p) => p.id === 'p1')!.life;
  it('damage to you from a source with the chosen name is prevented; from a source with another name is not', () => {
    const s = start();
    const before = life(s);
    const zapped = cast(s, 'Test Zap', { targets: [[{ kind: 'player', id: 'p1' }]] });
    expect(life(zapped)).toBe(before);
    const zipped = cast(s, 'Test Zip', { targets: [[{ kind: 'player', id: 'p1' }]] });
    expect(life(zipped)).toBe(before - 3);
  });
  it('negative: the opponent is not protected', () => {
    const s = start();
    const p2before = s.players.find((p) => p.id === 'p2')!.life;
    const hit = cast(s, 'Test Zap', { targets: [[{ kind: 'player', id: 'p2' }]] });
    expect(hit.players.find((p) => p.id === 'p2')!.life).toBe(p2before - 3);
  });
});

describe('CR 615.1a, 120.3: the same prevention covers permanents you control', () => {
  it('a creature you control is not damaged by a source with the chosen name, and is damaged by another source', () => {
    const run = (chosen: string): string => {
      const s0 = scenario([], { p1: { hand: ['Test Ward Stone', 'Test Zap Bear'], battlefield: ['Test Ogre'] }, defs: [WARD, ZAP, ZIP, ZAPBEAR, OGRE] });
      const s1 = cast(s0, 'Test Ward Stone', { answers: [{ kind: 'chooseName', name: chosen }] });
      const ogre = find(s1, 'Test Ogre', 'battlefield', 'p1');
      const after = cast(s1, 'Test Zap Bear', { targets: [[obj(ogre)]] });
      return after.zones.battlefield.includes(ogre) ? `battlefield:${after.objects[ogre]!.damage}` : 'gone';
    };
    expect(run('Test Zap Bear')).toBe('battlefield:0');
    expect(run('Test Zip')).toBe('gone'); // 3 damage to a 3/3
  });
});

// ---------------------------------------------------------------------------------------------------------------------------------
// "As long as you control a green or blue permanent, you may cast this spell as though it had flash."
// ---------------------------------------------------------------------------------------------------------------------------------
const YETI = card('Test Yeti', 'Creature — Yeti', 'As long as you control a green or blue permanent, you may cast this spell as though it had flash.', ['3', '3'], '{0}');
const REDMAN = card('Test Red Man', 'Creature — Human', '', ['1', '1'], '{0}', ['R']);
describe('CR 601.3b, 702.8a, 604.1: "As long as you control a green or blue permanent, you may cast this spell as though it had flash"', () => {
  it('is automated', () => expect(full(YETI), JSON.stringify(YETI.automation)).toBe(true));
  const inCombat = (battlefield: string[]): GameState => {
    const s0 = scenario([], { p1: { hand: ['Test Yeti'], battlefield }, defs: [YETI, BEAR, REDMAN] });
    return passUntil(s0, (x) => x.turn.step === 'beginCombat' && x.pending?.kind === 'priority', 'beginning of combat');
  };
  const canCastYeti = (s: GameState): boolean => legal(s, 'p1', 'cast').some((a) => a.object !== undefined && s.defs[s.objects[a.object]!.defId]!.name === 'Test Yeti');
  it('with a green permanent it can be cast in the beginning of combat step; with only a red one it cannot', () => {
    expect(canCastYeti(inCombat(['Test Bear']))).toBe(true);
    expect(canCastYeti(inCombat(['Test Red Man']))).toBe(false);
    expect(canCastYeti(inCombat([]))).toBe(false);
  });
  it('negative: an opponent\'s green permanent does not count', () => {
    const s0 = scenario([], { p1: { hand: ['Test Yeti'] }, p2: { battlefield: ['Test Bear'] }, defs: [YETI, BEAR] });
    const s = passUntil(s0, (x) => x.turn.step === 'beginCombat' && x.pending?.kind === 'priority', 'beginning of combat');
    expect(canCastYeti(s)).toBe(false);
  });
});
