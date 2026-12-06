/**
 * Commander group F, third wave, round edh-h-49: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10), with their negative cases. CR cites from memory (unverified).
 *
 *   CR 615.1, 615.5, 615.12, 603.12   "If damage would be dealt to ~ while it has a +1/+1 counter on it, prevent that damage and remove that many +1/+1 counters from it. When one or
 *                                     more counters are removed from ~ this way, it deals that much damage to any target." (Magma Pummeler): the number of counters removed; one
 *                                     trigger for the damage of one simultaneous batch (body prevent.sumPerBatch); damage that can't be prevented still removes the counters.
 *   CR 611.2a, 118.9, 601.2f, 305.1   "Target player exiles the top card of their library. Until that player's next end step, they may play that card without paying its mana cost." (Casey & Raph, Hotheads).
 *   CR 603.12, 608.2c, 701.14a        "put a +1/+1 counter on ~. When this ability resolves for the third time this turn, ~ fights up to one target creature you don't control."
 *                                     (Gimli, Mournful Avenger): the third resolution of the ability this turn, whatever the counter did; the target is chosen then.
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, life, pass, reject, scenario, zoneNames } from '../../m3/scenario';
import { card, counters, full } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';

type Pick = (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | undefined;
/** Answer the decisions in front of us (by `pick`, else the least choice) until a player has priority. */
function settle(s0: GameState, pick: Pick = () => undefined): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && !s.result && guard < 40; guard++) {
    const d = s.pending;
    const mine = pick(d, s);
    if (mine !== undefined) s = answer(s, mine);
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as unknown as { options: ObjectId[]; min: number }).options.slice(0, (d as unknown as { min: number }).min) });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d as unknown as { options: { id: string }[] }).options[0]!.id] });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
    else break;
  }
  return s;
}
/** Everyone passes until the stack is empty, answering decisions by `pick`. */
function resolveAll(s0: GameState, pick: Pick = () => undefined): GameState {
  let s = settle(s0, pick);
  for (let guard = 0; s.zones.stack.length > 0 && !s.result && guard < 40; guard++) s = settle(pass(s), pick);
  return s;
}
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, player?: PlayerId): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && (!player || s.objects[id]!.controller === player))!;
const has = (s: GameState, name: string, player?: PlayerId): boolean => s.zones.battlefield.some((id) => nameOf(s, id) === name && (!player || s.objects[id]!.controller === player));
const activate = (s: GameState, name: string, player: PlayerId = 'p1', n = 0): GameState => { const id = on(s, name, player); return act(s, { type: 'activate', player, source: id, ability: activatedAbilities(s, s.objects[id]!)[n]!.key }); };
const castIt = (s: GameState, name: string, player: PlayerId = 'p1'): GameState => act(s, { type: 'cast', player, card: find(s, name, 'hand', player) });
const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };
const colored = (name: string, type: string, text: string, colors: string[], ptv?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, ...(ptv ? { power: ptv[0], toughness: ptv[1] } : {}) } as OracleCard);
const exiled = (s: GameState, name: string): number => s.zones.exile.filter((id) => nameOf(s, id) === name).length;

describe('CR 603.12, 608.2c, 701.14a: "put a +1/+1 counter on ~. When this ability resolves for the third time this turn, ~ fights up to one target creature you don\'t control." (Gimli, Mournful Avenger)', () => {
  const AVENGER = card('Test Grim Avenger', 'Legendary Creature — Dwarf Warrior', "Whenever another creature you control dies, put a +1/+1 counter on Test Grim Avenger. When this ability resolves for the third time this turn, Test Grim Avenger fights up to one target creature you don't control.", ['3', '2']);
  const PAWN = card('Test Pawn', 'Creature — Soldier', '', ['1', '1']);
  const BRUTE = card('Test Wall Brute', 'Creature — Giant', '', ['4', '4']);
  const SLAY = card('Test Slay', 'Sorcery', 'Destroy target creature.');
  const D = [AVENGER, PAWN, BRUTE, SLAY];
  it('is full', () => expect(full(AVENGER), JSON.stringify(AVENGER.automation)).toBe(true));
  /** p1 destroys `n` of its own Pawns one after another; the reflexive trigger, if any, targets the Brute. */
  const kill = (n: number): { s: GameState; asked: number } => {
    let s = scenario([], { defs: D, p1: { battlefield: ['Test Grim Avenger', ...Array(n).fill('Test Pawn')], hand: Array(n).fill('Test Slay') }, p2: { battlefield: ['Test Wall Brute'] } });
    let asked = 0;
    for (let k = 0; k < n; k++) {
      const pawn = on(s, 'Test Pawn');
      s = settle(castIt(s, 'Test Slay'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: pawn }] } : undefined));
      s = resolveAll(s, (d, g) => {
        if (d.kind !== 'chooseTargets') return undefined;
        asked++;
        return { kind: 'chooseTargets', targets: [{ kind: 'object', id: on(g, 'Test Wall Brute') }] };
      });
    }
    return { s, asked };
  };
  it('two creatures die: two counters, no fight, no target asked', () => {
    const { s, asked } = kill(2);
    expect(counters(s, on(s, 'Test Grim Avenger'), '+1/+1')).toBe(2);
    expect(asked).toBe(0);
    expect(has(s, 'Test Wall Brute')).toBe(true);
  });
  it('the third death this turn: a third counter, then it fights the target chosen then (6 damage kills the 4/4, 4 damage is dealt to it)', () => {
    const { s, asked } = kill(3);
    expect(asked).toBe(1);
    expect(counters(s, on(s, 'Test Grim Avenger'), '+1/+1')).toBe(3);
    expect(has(s, 'Test Wall Brute')).toBe(false);
    expect(s.objects[on(s, 'Test Grim Avenger')]!.damage).toBe(4);
  });
  it('negative: a replacement that adds counters (Hardened Scales) changes the counters, not the number of fights: still ONE fight on the third resolution', () => {
    const SCALES = card('Test Scales', 'Enchantment', 'If one or more +1/+1 counters would be put on a creature you control, that many plus one +1/+1 counters are put on it instead.');
    let s = scenario([], { defs: [...D, SCALES], p1: { battlefield: ['Test Grim Avenger', 'Test Scales', 'Test Pawn', 'Test Pawn', 'Test Pawn'], hand: ['Test Slay', 'Test Slay', 'Test Slay'] }, p2: { battlefield: ['Test Wall Brute'] } });
    let asked = 0;
    for (let k = 0; k < 3; k++) {
      const pawn = on(s, 'Test Pawn');
      s = settle(castIt(s, 'Test Slay'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: pawn }] } : undefined));
      s = resolveAll(s, (d, g) => {
        if (d.kind !== 'chooseTargets') return undefined;
        asked++;
        return { kind: 'chooseTargets', targets: [{ kind: 'object', id: on(g, 'Test Wall Brute') }] };
      });
    }
    expect(asked).toBe(1);
    expect(counters(s, on(s, 'Test Grim Avenger'), '+1/+1')).toBe(6);
  });
  it('negative: the fourth death this turn: a fourth counter, no second fight', () => {
    const { s, asked } = kill(4);
    expect(asked).toBe(1);
    expect(counters(s, on(s, 'Test Grim Avenger'), '+1/+1')).toBe(4);
  });
});

describe('CR 615.1, 615.5, 615.12, 603.12, 122.1: "prevent that damage and remove that many +1/+1 counters from it. When one or more counters are removed from ~ this way, it deals that much damage to any target." (Magma Pummeler)', () => {
  const BRUTE = card('Test Ember Brute', 'Creature — Elemental', 'If damage would be dealt to Test Ember Brute while it has a +1/+1 counter on it, prevent that damage and remove that many +1/+1 counters from it. When one or more counters are removed from Test Ember Brute this way, it deals that much damage to any target.', ['1', '1']);
  const ZAP2 = card('Test Small Zap', 'Instant', 'Test Small Zap deals 2 damage to target creature.');
  const ZAP5 = card('Test Big Zap', 'Instant', 'Test Big Zap deals 5 damage to target creature.');
  const SEAR = card('Test Sear', 'Instant', "Test Sear deals 3 damage to target creature. The damage can't be prevented.");
  const TWO = card('Test Two Guard', 'Creature — Soldier', '', ['2', '9']);
  const THREE = card('Test Three Guard', 'Creature — Soldier', '', ['3', '9']);
  const D = [BRUTE, ZAP2, ZAP5, SEAR, TWO, THREE];
  it('is full', () => expect(full(BRUTE), JSON.stringify(BRUTE.automation)).toBe(true));
  it('the played spell that cannot be prevented is full too (the test reads it)', () => expect(full(SEAR), JSON.stringify(SEAR.automation)).toBe(true));
  const run = (n: number, spell: string): { s: GameState; asked: number } => {
    const s0 = scenario([], { defs: D, p1: { battlefield: [n > 0 ? { name: 'Test Ember Brute', counters: { '+1/+1': n } } : 'Test Ember Brute'], hand: [spell] } });
    const brute = on(s0, 'Test Ember Brute');
    let asked = 0;
    const s = resolveAll(settle(castIt(s0, spell), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: brute }] } : undefined)), (d) => {
      if (d.kind !== 'chooseTargets') return undefined;
      asked++;
      return { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] };
    });
    return { s, asked };
  };
  it('2 damage with three counters: the damage is prevented, two counters are removed and it deals 2 damage to the chosen target', () => {
    const { s } = run(3, 'Test Small Zap');
    expect(counters(s, on(s, 'Test Ember Brute'), '+1/+1')).toBe(1);
    expect(s.objects[on(s, 'Test Ember Brute')]!.damage ?? 0).toBe(0);
    expect(life(s, 'p2')).toBe(18);
  });
  it('5 damage with three counters: all of it is prevented, only three counters can be removed, so it deals 3 damage (the number removed), not 5', () => {
    const { s } = run(3, 'Test Big Zap');
    expect(has(s, 'Test Ember Brute')).toBe(true);
    expect(counters(s, on(s, 'Test Ember Brute'), '+1/+1')).toBe(0);
    expect(life(s, 'p2')).toBe(17);
  });
  it('negative: no counter on it: the damage is dealt and nothing triggers', () => {
    const { s, asked } = run(0, 'Test Small Zap');
    expect(has(s, 'Test Ember Brute')).toBe(false);
    expect(asked).toBe(0);
    expect(life(s, 'p2')).toBe(20);
  });
  it('CR 615.12: damage that cannot be prevented is dealt, and the counters are still removed and the trigger still deals that much damage', () => {
    const { s, asked } = run(7, 'Test Sear');
    const brute = on(s, 'Test Ember Brute');
    expect(s.objects[brute]!.damage).toBe(3);
    expect(counters(s, brute, '+1/+1')).toBe(4);
    expect(asked).toBe(1);
    expect(life(s, 'p2')).toBe(17);
  });
  it('CR 510.2, 615.5, 603.12: two sources of ONE spell (2 and 3 power) aimed at it with two counters: all the damage is prevented, both counters are removed together, ONE trigger deals 2', () => {
    const PUSH = card('Test Gang Up', 'Instant', 'Each creature you control deals damage equal to its power to target creature.');
    const s0 = scenario([], { defs: [...D, PUSH], p1: { hand: ['Test Gang Up'], battlefield: ['Test Two Guard', 'Test Three Guard'] }, p2: { battlefield: [{ name: 'Test Ember Brute', counters: { '+1/+1': 2 } }] } });
    const brute = on(s0, 'Test Ember Brute');
    let asked = 0;
    const s = resolveAll(settle(castIt(s0, 'Test Gang Up'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: brute }] } : undefined)), (d) => {
      if (d.kind !== 'chooseTargets') return undefined;
      asked++;
      return { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] };
    });
    expect(has(s, 'Test Ember Brute')).toBe(true);
    expect(counters(s, brute, '+1/+1')).toBe(0);
    expect(asked).toBe(1);
    expect(life(s, 'p1')).toBe(18);
  });
  it('CR 510.2, 603.12: combat damage from two blockers at once: the counters are removed together and ONE trigger deals the total (5) to one target', () => {
    let s = toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: [{ name: 'Test Ember Brute', counters: { '+1/+1': 6 } }] }, p2: { battlefield: ['Test Two Guard', 'Test Three Guard'] } }));
    const brute = on(s, 'Test Ember Brute');
    s = toDeclareBlockers(declareAttackers(s, [[brute]]));
    s = declareBlockers(s, [[on(s, 'Test Two Guard'), brute], [on(s, 'Test Three Guard'), brute]]);
    let asked = 0;
    const pick = (d: NonNullable<GameState['pending']>, g: GameState) => {
      if (d.kind === 'chooseTargets') { asked++; return { kind: 'chooseTargets' as const, targets: [{ kind: 'player' as const, id: 'p2' }] }; }
      if (d.kind === 'assignDamage') { const a = d as unknown as { amount: number; recipients: { id: string }[] }; return { kind: 'assignDamage' as const, amounts: a.recipients.map((r, i) => ({ id: r.id, amount: i === 0 ? a.amount : 0 })) }; }
      void g;
      return undefined;
    };
    for (let guard = 0; guard < 30 && !s.result && s.turn.step !== 'main2' && s.turn.step !== 'end'; guard++) s = resolveAll(pass(resolveAll(s, pick)), pick);
    expect(counters(s, brute, '+1/+1')).toBe(1);
    expect(asked).toBe(1);
    expect(life(s, 'p2')).toBe(15);
  });
});

describe('CR 611.2a, 118.9, 601.2f: "Target player exiles the top card of their library. Until that player\'s next end step, they may play that card without paying its mana cost." (Casey & Raph, Hotheads)', () => {
  const DUO = card('Test Spark Duo', 'Creature — Turtle', 'When Test Spark Duo enters, target player exiles the top card of their library. Until that player\'s next end step, they may play that card without paying its mana cost.', ['2', '2']);
  const IDOL = card('Test Cheap Idol', 'Artifact', '', undefined, '{5}');
  const OTHER = card('Test Other Idol', 'Artifact', '', undefined, '{5}');
  const D = [DUO, IDOL, OTHER];
  const run = (target: 'p1' | 'p2'): GameState => {
    const pick: Pick = (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: target }] } : undefined);
    return resolveAll(settle(castIt(scenario([], { defs: D, p1: { hand: ['Test Spark Duo'], library: ['Test Other Idol'] }, p2: { library: ['Test Cheap Idol'] } }), 'Test Spark Duo'), pick), pick);
  };
  const casts = (s: GameState, who: PlayerId, name: string) => legalActions(s, who).filter((a) => a.kind === 'cast' && s.defs[s.objects[(a.action as { card: string }).card]!.defId]!.name === name);
  it('is full', () => expect(full(DUO), JSON.stringify(DUO.automation)).toBe(true));
  it('the targeted opponent exiles their top card and may cast it for no mana, the caster may not; another exiled card is not offered', () => {
    const s = run('p2');
    expect(s.zones.exile.map((id) => nameOf(s, id))).toEqual(['Test Cheap Idol']);
    const idol = find(s, 'Test Cheap Idol', 'exile');
    expect(reject(s, { type: 'cast', player: 'p1', card: idol }).rules.length).toBeGreaterThan(0);
    expect(casts(s, 'p1', 'Test Cheap Idol')).toHaveLength(0);
  });
  it('on that player\'s own turn, until their next end step: they cast it with no mana and it resolves; after that end step they can not', () => {
    let s = advanceTo(run('p2'), 2, 'main1');
    expect(casts(s, 'p2', 'Test Cheap Idol')).toHaveLength(1);
    expect(casts(s, 'p1', 'Test Cheap Idol')).toHaveLength(0);
    const idol = find(s, 'Test Cheap Idol', 'exile');
    s = act(s, casts(s, 'p2', 'Test Cheap Idol')[0]!.action); // the cast option that pays nothing
    void idol;
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = resolveAll(s);
    expect(has(s, 'Test Cheap Idol', 'p2')).toBe(true);
    const later = advanceTo(run('p2'), 3, 'main1');
    expect(casts(later, 'p2', 'Test Cheap Idol')).toHaveLength(0);
  });
  it('the caster targeting themselves: their own top card is exiled and they may cast it for no mana this turn (their next end step)', () => {
    const t = run('p1');
    expect(t.zones.exile.map((id) => nameOf(t, id))).toEqual(['Test Other Idol']);
    expect(casts(t, 'p1', 'Test Other Idol')).toHaveLength(1);
    expect(casts(t, 'p2', 'Test Other Idol')).toHaveLength(0);
  });
});
