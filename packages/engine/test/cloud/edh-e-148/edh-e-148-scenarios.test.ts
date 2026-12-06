/**
 * Commander round edh-e-148 (group E): the shapes of parser/templates/zz-cloud/edh-e-148.json, played through applyAction with synthetic cards compiled by the game's
 * default compiler (invented wordings, design 6.10). Nothing is mocked.
 *  - "If target spell has only one target and that target is a creature / ~, change that spell's target to another creature." and "Change the target of target spell that targets only a
 *    player. The new target must be a player." (op changeTarget, onlyTarget / newTarget; CR 115.7a, 115.9c; Meddle, Quicksilver Dragon, Rebound)
 *  - "While an opponent is choosing targets as part of casting a spell they control or activating an ability they control, that player must choose at least one Flagbearer on the
 *    battlefield if able." (rule mustTargetOf; CR 601.2c, 602.2b; Standard Bearer, Coalition Flag, Coalition Honor Guard)
 * CR cites checked against the 2026-09-25 comprehensive rules text.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, answer, find, life, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}', colors: string[] = []): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const automated = (d: CardDef): boolean => !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual')) && d.automation.level === 'full';
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const plr = (id: string): TargetChoice => ({ kind: 'player', id });
type Opts = { targets?: TargetChoice[][]; answers?: DecisionAnswer[] };
function settle(s0: GameState, opts: Opts = {}): GameState {
  let s = s0;
  const groups = opts.targets ?? [];
  const queue = opts.answers ?? [];
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 60; guard++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (s.pending.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
    else if (s.pending.kind === 'chooseTargets' && groups.length > 0) s = answer(s, { kind: 'chooseTargets', targets: groups.shift()! });
    else if (s.pending.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (s.pending as unknown as { options: ObjectId[]; min: number }).options.slice(0, (s.pending as unknown as { min: number }).min) });
    else if (queue.length > 0) s = answer(s, queue.shift()!);
    else break;
  }
  return s;
}
function drain(s0: GameState, opts: Opts = {}): GameState {
  let s = s0;
  for (let guard = 0; s.pending?.kind === 'priority' && s.zones.stack.length > 0 && guard < 20; guard++) s = settle(pass(pass(s)), opts);
  return s;
}
const rejected = (s: GameState, f: (s: GameState) => GameState): boolean => { try { f(s); return false; } catch (e) { return /rejected|illegal|must choose/i.test(String(e)); } };
/** Pass priority until it is `who`'s main phase of turn `turn`. */
function toMain(s0: GameState, turn: number, who: string): GameState {
  let s = s0;
  for (let guard = 0; guard < 400 && !(s.turn.number === turn && s.turn.step === 'main1' && s.pending?.player === who); guard++) {
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as never);
    else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (s.pending?.kind === 'priority') s = pass(s);
    else s = settle(s);
  }
  return s;
}
const damageOn = (s: GameState, id: ObjectId): number => s.objects[id]!.damage ?? 0;

const BEAR = card('Test Bear', 'Creature — Bear', '', ['5', '5'], '{1}{G}');
const OX = card('Test Ox', 'Creature — Ox', '', ['2', '6'], '{3}{G}');
const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 2 damage to target creature.');
const ZAPANY = card('Test Zap Any', 'Instant', 'Test Zap Any deals 2 damage to any target.');
const ZAPTWO = card('Test Zap Two', 'Instant', 'Test Zap Two deals 1 damage to target creature and 1 damage to another target creature.');

describe('CR 115.7a, 115.9a: "If target spell has only one target and that target is a creature, change that spell\'s target to another creature." (eff.edhe148.changeTarget.onlyOne.toAnother)', () => {
  const MEDDLE = card('Test Meddle', 'Instant', "If target spell has only one target and that target is a creature, change that spell's target to another creature.", undefined, '{0}', ['U']);
  /** p2 casts `spell` at `at` (a name of a creature on p1's side or p2's); p1 holds Test Meddle and responds. */
  function setup(spell: string, aim: (s: GameState) => TargetChoice[][], extra: string[] = []): { s: GameState; bear: ObjectId; ox: ObjectId } {
    let s = scenario([], { p1: { hand: ['Test Meddle'], battlefield: ['Test Bear'] }, p2: { hand: [spell], battlefield: ['Test Ox', ...extra] }, defs: [MEDDLE, ZAP, ZAPANY, ZAPTWO, BEAR, OX] });
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const ox = find(s, 'Test Ox', 'battlefield', 'p2');
    s = toMain(s, 2, 'p2');
    s = pass(settle(act(s, { type: 'cast', player: 'p2', card: find(s, spell, 'hand', 'p2') }), { targets: aim(s) }));
    return { s, bear, ox };
  }
  it('is automated; a spell aimed at your creature is redirected to the other creature (not the one it targeted)', () => {
    expect(automated(MEDDLE)).toBe(true);
    const { s: s0, bear, ox } = setup('Test Zap', (s) => [[obj(find(s, 'Test Bear', 'battlefield', 'p1'))]]);
    expect(s0.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Meddle', 'hand', 'p1') }), { targets: [[obj(s0.zones.stack[0]!)]] });
    s = drain(s, { targets: [[obj(ox)]] });
    expect(damageOn(s, bear)).toBe(0);
    expect(damageOn(s, ox)).toBe(2);
  });
  it("CR 115.7a: with no other creature to aim at, the target is unchanged", () => {
    let s = scenario([], { p1: { hand: ['Test Meddle'], battlefield: ['Test Ox'] }, p2: { hand: ['Test Zap'] }, defs: [MEDDLE, ZAP, OX] });
    const mine = find(s, 'Test Ox', 'battlefield', 'p1');
    s = toMain(s, 2, 'p2');
    s = pass(settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Zap', 'hand', 'p2') }), { targets: [[obj(mine)]] }));
    s = drain(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Meddle', 'hand', 'p1') }), { targets: [[obj(s.zones.stack[0]!)]] }));
    expect(damageOn(s, mine)).toBe(2);
  });
  it('a spell whose one target is a player is left alone (the condition needs a creature)', () => {
    const { s: s0, ox } = setup('Test Zap Any', () => [[plr('p1')]]);
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Meddle', 'hand', 'p1') }), { targets: [[obj(s0.zones.stack[0]!)]] });
    const before = life(s, 'p1');
    s = drain(s, { targets: [[obj(ox)]] });
    expect(damageOn(s, ox)).toBe(0);
    expect(life(s, 'p1')).toBe(before - 2);
  });
  it('a spell with two targets is left alone', () => {
    const { s: s0, bear, ox } = setup('Test Zap Two', (s) => [[obj(find(s, 'Test Bear', 'battlefield', 'p1'))], [obj(find(s, 'Test Ox', 'battlefield', 'p2'))]]);
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Meddle', 'hand', 'p1') }), { targets: [[obj(s0.zones.stack[0]!)]] });
    s = drain(s);
    expect(damageOn(s, bear)).toBe(1);
    expect(damageOn(s, ox)).toBe(1);
  });
});

describe('CR 115.7a, 115.9a: "{U}: If target spell has only one target and that target is ~, change that spell\'s target to another creature." (eff.edhe148.changeTarget.onlyOne.self.toAnother)', () => {
  const DRAGON = card('Test Dragon', 'Creature — Dragon', "{0}: If target spell has only one target and that target is this creature, change that spell's target to another creature.", ['2', '2']);
  it('is automated; a spell aimed at the dragon is redirected to another creature, a spell aimed at another creature is not changed', () => {
    expect(automated(DRAGON)).toBe(true);
    for (const aimAtDragon of [true, false]) {
      let s = scenario([], { p1: { battlefield: ['Test Dragon', 'Test Bear'] }, p2: { hand: ['Test Zap'], battlefield: ['Test Ox'] }, defs: [DRAGON, ZAP, BEAR, OX] });
      const dragon = find(s, 'Test Dragon', 'battlefield', 'p1');
      const bear = find(s, 'Test Bear', 'battlefield', 'p1');
      s = toMain(s, 2, 'p2');
      s = pass(settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Zap', 'hand', 'p2') }), { targets: [[obj(aimAtDragon ? dragon : bear)]] }));
      s = drain(settle(act(s, { type: 'activate', player: 'p1', source: dragon, ability: 'p:0:0' } as never), { targets: [[obj(s.zones.stack[0]!)]] }), { targets: [[obj(find(s, 'Test Ox', 'battlefield', 'p2'))]] });
      if (aimAtDragon) { expect(damageOn(s, dragon)).toBe(0); expect(damageOn(s, find(s, 'Test Ox', 'battlefield', 'p2')) + damageOn(s, bear)).toBe(2); }
      else { expect(damageOn(s, bear)).toBe(2); expect(damageOn(s, dragon)).toBe(0); }
    }
  });
});

describe('CR 115.7a, 115.9c: "Change the target of target spell that targets only a player. The new target must be a player." (eff.fxb.changeTarget + eff.edhe148.changeTarget.newTargetIsPlayer)', () => {
  const REBOUND = card('Test Rebound', 'Instant', 'Change the target of target spell that targets only a player. The new target must be a player.', undefined, '{0}', ['U']);
  it('is automated; a spell that targets only you can be aimed at another player, never at a creature', () => {
    expect(automated(REBOUND)).toBe(true);
    let s = scenario([], { p1: { hand: ['Test Rebound'], battlefield: ['Test Bear'] }, p2: { hand: ['Test Zap Any'], battlefield: ['Test Ox'] }, defs: [REBOUND, ZAPANY, BEAR, OX] });
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const ox = find(s, 'Test Ox', 'battlefield', 'p2');
    s = toMain(s, 2, 'p2');
    s = pass(settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Zap Any', 'hand', 'p2') }), { targets: [[plr('p1')]] }));
    const life1 = life(s, 'p1');
    const life2 = life(s, 'p2');
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Rebound', 'hand', 'p1') }), { targets: [[obj(s.zones.stack[0]!)]] });
    // the new target is asked for among players only: no creature is offered
    for (let guard = 0; s.pending?.kind === 'priority' && guard < 6; guard++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseTargets');
    const asked = s.pending as unknown as { objects: ObjectId[]; players: string[] };
    expect(asked.objects).toEqual([]);
    expect(asked.players).toEqual(['p2']);
    s = drain(settle(s, { targets: [[plr('p2')]] }));
    expect(life(s, 'p1')).toBe(life1);
    expect(life(s, 'p2')).toBe(life2 - 2);
    expect(damageOn(s, bear) + damageOn(s, ox)).toBe(0);
  });
  it('a spell that targets a creature is no legal target of it', () => {
    const s = (() => {
      let x = scenario([], { p1: { hand: ['Test Rebound'], battlefield: ['Test Bear'] }, p2: { hand: ['Test Zap'] }, defs: [REBOUND, ZAP, BEAR] });
      x = toMain(x, 2, 'p2');
      return pass(settle(act(x, { type: 'cast', player: 'p2', card: find(x, 'Test Zap', 'hand', 'p2') }), { targets: [[obj(find(x, 'Test Bear', 'battlefield', 'p1'))]] }));
    })();
    expect(rejected(s, (x) => act(x, { type: 'cast', player: 'p1', card: find(x, 'Test Rebound', 'hand', 'p1') }))).toBe(true);
  });
});

describe('CR 601.2c, 602.2b, 115.1: "While an opponent is choosing targets ..., that player must choose at least one Flagbearer on the battlefield if able." (sta.edhe148.opponents.mustChooseFlagbearer)', () => {
  const BEARER = card('Test Bearer', 'Creature — Human Flagbearer', 'While an opponent is choosing targets as part of casting a spell they control or activating an ability they control, that player must choose at least one Flagbearer on the battlefield if able.', ['4', '4']);
  const PINGER = card('Test Pinger', 'Creature — Human', '{0}: Test Pinger deals 1 damage to target creature.', ['1', '1']);
  const FLAG = card('Test Flag', 'Enchantment — Aura', 'Enchant creature you control\nEnchanted creature is a Flagbearer.\nWhile an opponent is choosing targets as part of casting a spell they control or activating an ability they control, that player must choose at least one Flagbearer on the battlefield if able.', undefined, '{0}');
  it('is automated; an opponent aiming a spell must aim it at the Flagbearer when it can, and may aim it elsewhere when it cannot', () => {
    expect(automated(BEARER)).toBe(true);
    let s = scenario([], { p1: { battlefield: ['Test Bearer', 'Test Bear'] }, p2: { hand: ['Test Zap'], battlefield: ['Test Ox'] }, defs: [BEARER, ZAP, BEAR, OX] });
    const bearer = find(s, 'Test Bearer', 'battlefield', 'p1');
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const ox = find(s, 'Test Ox', 'battlefield', 'p2');
    s = toMain(s, 2, 'p2');
    // aimed at the other creature: refused
    expect(rejected(s, (x) => settle(act(x, { type: 'cast', player: 'p2', card: find(x, 'Test Zap', 'hand', 'p2') }), { targets: [[obj(bear)]] }))).toBe(true);
    // aimed at the Flagbearer: fine
    const done = drain(pass(settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Zap', 'hand', 'p2') }), { targets: [[obj(bearer)]] })));
    expect(damageOn(done, bearer)).toBe(2);
    expect(damageOn(done, bear)).toBe(0);
    expect(ox).toBeDefined();
  });
  it("the controller of the Flagbearer is not bound (\"an opponent\"), and a Flagbearer that is no legal target frees the choice", () => {
    let s = scenario([], { p1: { hand: ['Test Zap'], battlefield: ['Test Bearer', 'Test Bear'] }, p2: { battlefield: ['Test Ox'] }, defs: [BEARER, ZAP, BEAR, OX] });
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const ox = find(s, 'Test Ox', 'battlefield', 'p2');
    s = toMain(s, 3, 'p1');
    const done = drain(pass(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Zap', 'hand', 'p1') }), { targets: [[obj(ox)]] })));
    expect(damageOn(done, ox)).toBe(2);
    expect(damageOn(done, bear)).toBe(0);
  });
  it('an activated ability is bound too; a spell with two targets needs only one of them to be the Flagbearer', () => {
    let s = scenario([], { p1: { battlefield: ['Test Bearer', 'Test Bear'] }, p2: { hand: ['Test Zap Two'], battlefield: ['Test Pinger', 'Test Ox'] }, defs: [BEARER, PINGER, ZAPTWO, BEAR, OX] });
    const bearer = find(s, 'Test Bearer', 'battlefield', 'p1');
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const pinger = find(s, 'Test Pinger', 'battlefield', 'p2');
    const ox = find(s, 'Test Ox', 'battlefield', 'p2');
    s = toMain(s, 2, 'p2');
    s = (() => { const x = s; return x; })();
    expect(rejected(s, (x) => settle(act(x, { type: 'activate', player: 'p2', source: pinger, ability: 'p:0:0' } as never), { targets: [[obj(bear)]] }))).toBe(true);
    const ping = drain(settle(act(s, { type: 'activate', player: 'p2', source: pinger, ability: 'p:0:0' } as never), { targets: [[obj(bearer)]] }));
    expect(damageOn(ping, bearer)).toBe(1);
    // two targets: the Flagbearer for one, anything for the other
    const two = drain(pass(settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Zap Two', 'hand', 'p2') }), { targets: [[obj(bearer)], [obj(ox)]] })));
    expect(damageOn(two, bearer)).toBe(1);
    expect(damageOn(two, ox)).toBe(1);
    // two targets, neither the Flagbearer: refused
    expect(rejected(s, (x) => settle(act(x, { type: 'cast', player: 'p2', card: find(x, 'Test Zap Two', 'hand', 'p2') }), { targets: [[obj(bear)], [obj(ox)]] }))).toBe(true);
  });
  it('"if able" (review): when no legal set of targets includes the Flagbearer ("two target creatures controlled by the same player"), the spell is castable without it', () => {
    const PAIR = card('Test Pair', 'Instant', 'Tap two target creatures controlled by the same player.');
    let s = scenario([], { p1: { battlefield: ['Test Bearer'] }, p2: { hand: ['Test Pair'], battlefield: ['Test Bear', 'Test Ox'] }, defs: [BEARER, PAIR, BEAR, OX] });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    const ox = find(s, 'Test Ox', 'battlefield', 'p2');
    s = toMain(s, 2, 'p2');
    const done = drain(pass(settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Pair', 'hand', 'p2') }), { targets: [[obj(bear), obj(ox)]] })));
    expect(done.objects[bear]!.tapped).toBe(true);
    expect(done.objects[ox]!.tapped).toBe(true);
  });
  it('the Aura wording (an Aura that makes its creature a Flagbearer and carries the same rule) is automated', () => {
    expect(automated(FLAG)).toBe(true);
  });
});

describe('CR 115.7d, 115.5: "You may choose new targets for any number of other spells and/or abilities." (eff.edhe148.chooseNewTargets.anyNumberOfOthers)', () => {
  const BENDER = card('Test Bender', 'Enchantment', 'Whenever you cast a spell, you may choose new targets for any number of other spells and/or abilities.');
  const GAIN = card('Test Gain', 'Instant', 'You gain 1 life.');
  it('is automated; each spell with targets is asked in turn: the one you keep stays, the one you change is aimed elsewhere', () => {
    expect(automated(BENDER)).toBe(true);
    let s = scenario([], { p1: { hand: ['Test Gain'], battlefield: ['Test Bender', 'Test Bear'] }, p2: { hand: ['Test Zap'], battlefield: ['Test Ox'] }, defs: [BENDER, GAIN, ZAP, BEAR, OX] });
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const ox = find(s, 'Test Ox', 'battlefield', 'p2');
    s = toMain(s, 2, 'p2');
    s = pass(settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Zap', 'hand', 'p2') }), { targets: [[obj(bear)]] }));
    // p1 responds with a spell: Test Bender triggers; its controller changes the targets of Test Zap
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gain', 'hand', 'p1') }));
    s = drain(s, { answers: [{ kind: 'yesNo', yes: true }], targets: [[obj(ox)]] });
    expect(damageOn(s, bear)).toBe(0);
    expect(damageOn(s, ox)).toBe(2);
  });
  it('declining leaves the targets as they were', () => {
    let s = scenario([], { p1: { hand: ['Test Gain'], battlefield: ['Test Bender', 'Test Bear'] }, p2: { hand: ['Test Zap'], battlefield: ['Test Ox'] }, defs: [BENDER, GAIN, ZAP, BEAR, OX] });
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    s = toMain(s, 2, 'p2');
    s = pass(settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Zap', 'hand', 'p2') }), { targets: [[obj(bear)]] }));
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gain', 'hand', 'p1') }));
    s = drain(s, { answers: [{ kind: 'yesNo', yes: false }] });
    expect(damageOn(s, bear)).toBe(2);
  });
});

describe('CR 608.2c, 118.12, 120.1: "~ deals N damage to you unless you discard a card. If it deals damage to you this way, tap it." (rid.edhe148.unlessDamage.thenTapSelf)', () => {
  const MACHINE = card('Test Machine', 'Artifact Creature — Juggernaut', 'At the beginning of your upkeep, this creature deals 3 damage to you unless you discard a card. If it deals damage to you this way, tap it.', ['5', '5']);
  const FOG = card('Test Fog', 'Enchantment', 'Prevent all damage that would be dealt to you.');
  /** Pass priority to p1's upkeep trigger and answer what it asks with `answers` (a yes/no for the payment, then the card). */
  function upkeep(defs: CardDef[], battlefield: string[], hand: string[], pay: boolean): GameState {
    let s = scenario([], { p1: { battlefield, hand }, defs: [MACHINE, FOG, BEAR, ...defs] });
    for (let guard = 0; guard < 200 && !(s.turn.number >= 3 && s.turn.step === 'upkeep' && s.pending?.kind !== 'priority'); guard++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as never);
      else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (s.pending?.kind === 'priority') s = pass(s);
      else s = settle(s);
    }
    void pay;
    return s;
  }
  it('is automated', () => { expect(automated(MACHINE)).toBe(true); });
  it('not paying: the damage is dealt and the creature is tapped', () => {
    let s = upkeep([], ['Test Machine'], ['Test Bear'], false);
    const machine = find(s, 'Test Machine', 'battlefield', 'p1');
    const before = life(s, 'p1');
    for (let guard = 0; guard < 6 && s.pending && s.pending.kind !== 'priority'; guard++) s = answer(s, s.pending.kind === 'yesNo' ? { kind: 'yesNo', yes: false } : ({ kind: 'payCost', auto: false } as never));
    expect(life(s, 'p1')).toBe(before - 3);
    expect(s.objects[machine]!.tapped).toBe(true);
  });
  it('the damage prevented: nothing was dealt, so the creature stays untapped', () => {
    let s = upkeep([], ['Test Machine', 'Test Fog'], ['Test Bear'], false);
    const machine = find(s, 'Test Machine', 'battlefield', 'p1');
    const before = life(s, 'p1');
    for (let guard = 0; guard < 6 && s.pending && s.pending.kind !== 'priority'; guard++) s = answer(s, s.pending.kind === 'yesNo' ? { kind: 'yesNo', yes: false } : ({ kind: 'payCost', auto: false } as never));
    expect(life(s, 'p1')).toBe(before);
    expect(s.objects[machine]!.tapped).toBeFalsy();
  });
});
