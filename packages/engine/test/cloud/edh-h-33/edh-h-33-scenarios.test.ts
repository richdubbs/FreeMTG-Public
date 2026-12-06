/**
 * edh-h-33 (Commander group F, round edh-h-33): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test unless a test says otherwise. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited
 * from memory: unverified).
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { act, advanceTo, answer, find, pass, scenario } from '../../m3/scenario';
import { activatedAbilities } from '../../../src/index';
import { card, full } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { getChars } from '../../../src/rules/characteristics';
import { compileCard } from '../../../src/index';
import type { OracleCard } from '../../../src/index';
import { mpScenario } from '../../m12/rules/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
/**
 * Runs the game until the stack is empty and a player has priority. `on` answers a decision or returns undefined for the default: pass priority, pay automatically, keep the order
 * offered, say no, take the fewest objects or options (the first ones offered), the lowest number.
 */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const castBy = (s: GameState, name: string, player = 'p1'): GameState => act(s, { type: 'cast', player, card: find(s, name, 'hand', player) });
const targetPlayer = (id: string) => (p: Pending): DecisionAnswer | undefined => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id }] as TargetChoice[] } : undefined);
const optionNames = (s: GameState, p: Pending): string[] => ((p as unknown as { options: ObjectId[] }).options).map((id) => defOf(s, id));

describe('CR 609.7a, 615.7, 614.6, 120.3: "The next time a source of your choice would deal damage to you this turn, instead that source deals that much damage to you and ~ deals that much damage to that source\'s controller."', () => {
  const OATH = card('Test Mirror Oath', 'Instant', 'The next time a source of your choice would deal damage to you this turn, instead that source deals that much damage to you and Test Mirror Oath deals that much damage to that source\'s controller.');
  const PING = card('Test Pinger', 'Artifact', '{0}: Test Pinger deals 3 damage to target player.');
  const defs = [OATH, PING];
  // p2 holds the Oath (an instant, cast in p1's turn after p1 passes priority); p1 and p3 control Pingers; p1 is the active player and acts again once the Oath resolved
  const base = (): GameState => mpScenario({ defs, zones: { p1: { battlefield: ['Test Pinger', 'Test Pinger'] }, p2: { hand: ['Test Mirror Oath'] }, p3: { battlefield: ['Test Pinger'] } } });
  const ping = (s: GameState, owner: string, nth: number, target: string): GameState => {
    const ids = s.zones.battlefield.filter((id) => defOf(s, id) === 'Test Pinger' && s.objects[id]!.controller === owner);
    const src = ids[nth]!;
    const a = activatedAbilities(s, s.objects[src]!)[0]!;
    return drive(act(s, { type: 'activate', player: owner, source: src, ability: a.key }), targetPlayer(target));
  };
  /** p1 passes priority, p2 casts the Oath choosing the `nth` Pinger of `owner`; the Oath resolves and p1 has priority again. */
  const oath = (s0: GameState, owner: string, nth: number): GameState => {
    const chosen = s0.zones.battlefield.filter((id) => defOf(s0, id) === 'Test Pinger' && s0.objects[id]!.controller === owner)[nth]!;
    const cast = castBy(pass(s0), 'Test Mirror Oath', 'p2');
    const s = drive(cast, (p) => (p.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: [chosen] } : undefined));
    expect(s.pending?.player).toBe('p1');
    return s;
  };
  it('is full', () => expect(full(OATH)).toBe(true));
  it('the chosen source deals its 3 damage to p2 as usual and the Oath deals 3 to the source\'s controller (p1); the shield is then used up', () => {
    const s = oath(base(), 'p1', 0);
    const hit = ping(s, 'p1', 0, 'p2');
    expect(lifeOf(hit, 'p2')).toBe(17);
    expect(lifeOf(hit, 'p1')).toBe(17);
    // the same source hits again: "the next time" is one use, so only p2 is hurt (reviewer's played check: it used to reflect every hit)
    const again = ping(hit, 'p1', 0, 'p2');
    expect(lifeOf(again, 'p2')).toBe(14);
    expect(lifeOf(again, 'p1')).toBe(17);
  });
  it('negative: another source (p1\'s other Pinger) is not the chosen one: only p2 is hurt', () => {
    const s = oath(base(), 'p1', 0);
    const other = ping(s, 'p1', 1, 'p2');
    expect(lifeOf(other, 'p2')).toBe(17);
    expect(lifeOf(other, 'p1')).toBe(20);
  });
  it('negative: damage to another player from the chosen source is not covered', () => {
    const s = oath(base(), 'p1', 0);
    const hit = ping(s, 'p1', 0, 'p3');
    expect(lifeOf(hit, 'p3')).toBe(17);
    expect(lifeOf(hit, 'p1')).toBe(20);
  });
});

describe('CR 701.13a, 608.2b, 603.7, 400.7: "0: Exile ~ or up to one target creature. Return that card to the battlefield under its owner\'s control at the beginning of your next upkeep. You lose 2 life."', () => {
  const LADY = compileCard({ name: 'Test Ghost Lady', layout: 'normal', mana_cost: '{2}{W}{B}', type_line: 'Legendary Planeswalker — Kaya', oracle_text: '0: Exile Test Ghost Lady or up to one target creature. Return that card to the battlefield under its owner\'s control at the beginning of your next upkeep. You lose 2 life.', loyalty: '5', colors: ['W', 'B'] } as OracleCard);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const base = (): GameState => scenario([], { defs: [LADY, BEAR], p1: { battlefield: [{ name: 'Test Ghost Lady', counters: { loyalty: 5 } }] }, p2: { battlefield: ['Test Bear'] } });
  const useIt = (s0: GameState, target: ObjectId | null): GameState => {
    const lady = find(s0, 'Test Ghost Lady', 'battlefield', 'p1');
    const a = activatedAbilities(s0, s0.objects[lady]!)[0]!;
    return drive(act(s0, { type: 'activate', player: 'p1', source: lady, ability: a.key }), (p) => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: target === null ? [] : [{ kind: 'object', id: target }] as TargetChoice[] } : undefined));
  };
  const onField = (s: GameState, name: string, who?: string): boolean => s.zones.battlefield.some((id) => defOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who));
  it('is full', () => expect(full(LADY)).toBe(true));
  it('a target creature: it is exiled (Kaya stays) and returns under its owner\'s control at the beginning of your next upkeep; you lose 2 life', () => {
    const s0 = base();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const s1 = useIt(s0, bear);
    expect(onField(s1, 'Test Bear')).toBe(false);
    expect(onField(s1, 'Test Ghost Lady', 'p1')).toBe(true);
    expect(s1.zones.exile.map((id) => defOf(s1, id))).toEqual(['Test Bear']);
    expect(lifeOf(s1, 'p1')).toBe(18);
    const s2 = drive(advanceTo(s1, 2, 'upkeep'));
    expect(onField(s2, 'Test Bear')).toBe(false); // not the opponent's upkeep
    const s3 = drive(advanceTo(s2, 3, 'upkeep'));
    expect(onField(s3, 'Test Bear', 'p2')).toBe(true);
  });
  it('no target: Kaya herself is exiled and comes back at your next upkeep; the creature is untouched', () => {
    const s1 = useIt(base(), null);
    expect(onField(s1, 'Test Ghost Lady')).toBe(false);
    expect(onField(s1, 'Test Bear', 'p2')).toBe(true);
    expect(lifeOf(s1, 'p1')).toBe(18);
    const s3 = drive(advanceTo(drive(advanceTo(s1, 2, 'upkeep')), 3, 'upkeep'));
    expect(onField(s3, 'Test Ghost Lady', 'p1')).toBe(true);
  });
});

describe('CR 603.7, 509.1, 509.3, 118.12, 702.7a: "At the beginning of each combat, unless you pay {R}, whenever ~ blocks or becomes blocked by a creature this combat, that creature gains first strike until end of turn."', () => {
  const FLOT = card('Test Flotilla', 'Creature — Goblin', 'At the beginning of each combat, unless you pay {R}, whenever Test Flotilla blocks or becomes blocked by a creature this combat, that creature gains first strike until end of turn.', ['2', '2']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const OTHER = card('Test Other', 'Creature — Bear', '', ['2', '2']);
  const hasFS = (s: GameState, id: ObjectId): boolean => (getChars(s, id)!.abilities ?? []).some((a) => (a.def as { keyword?: string }).keyword === 'first strike');
  /** p1 attacks with the Flotilla; p2's Bear blocks it (or not). Returns the state after blockers are declared. */
  const attackBlock = (mountain: boolean, blocks: boolean, answerPay: boolean): { s: GameState; bear: ObjectId } => {
    const s0 = scenario(['Mountain'], { defs: [FLOT, BEAR, OTHER], p1: { battlefield: mountain ? ['Test Flotilla', 'Mountain'] : ['Test Flotilla'] }, p2: { battlefield: ['Test Bear', 'Test Other'] } });
    const flot = find(s0, 'Test Flotilla', 'battlefield', 'p1');
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    let s = passUntil(s0, (x) => x.turn.step === 'beginCombat' || x.pending?.kind === 'payCost' || x.pending?.kind === 'yesNo' || x.pending?.kind === 'declareAttackers', 'beginning of combat');
    s = drive(s, (p) => (p.kind === 'payCost' ? { kind: 'payCost', auto: answerPay } as DecisionAnswer : p.kind === 'yesNo' ? { kind: 'yesNo', yes: answerPay } : undefined));
    s = s.pending?.kind === 'declareAttackers' ? s : toDeclareAttackers(s);
    s = declareAttackers(s, [[flot]]);
    s = toDeclareBlockers(s);
    s = declareBlockers(s, blocks ? [[bear, flot]] : []);
    return { s, bear };
  };
  it('is full', () => expect(full(FLOT)).toBe(true));
  it('not paid: the creature that blocks the Flotilla gains first strike until end of turn; another creature does not', () => {
    const { s, bear } = attackBlock(false, true, false);
    expect(hasFS(drive(s), bear)).toBe(true);
    const other = find(s, 'Test Other', 'battlefield', 'p2');
    expect(hasFS(drive(s), other)).toBe(false);
  });
  it('negative: paid {R}: nobody gains first strike; and an unblocked Flotilla gives it to nobody', () => {
    const paid = attackBlock(true, true, true);
    expect(hasFS(drive(paid.s), paid.bear)).toBe(false);
    const unblocked = attackBlock(false, false, false);
    expect(hasFS(drive(unblocked.s), unblocked.bear)).toBe(false);
  });
});

describe('CR 508.1, 603.7, 510.2, 702.7a, 122.1: "Whenever you attack with exactly two creatures, those creatures gain first strike until end of turn, then draw a card. Whenever either of those creatures deals combat damage to a player this combat, put a +1/+1 counter on it."', () => {
  const LOVE = card('Test Duelists\' Pact', 'Enchantment', 'Whenever you attack with exactly two creatures, those creatures gain first strike until end of turn, then draw a card. Whenever either of those creatures deals combat damage to a player this combat, put a +1/+1 counter on it.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const WALL = card('Test Wall', 'Creature — Wall', '', ['0', '4']);
  const cnt = (s: GameState, id: ObjectId): number => s.objects[id]?.counters['+1/+1'] ?? 0;
  const hasFS = (s: GameState, id: ObjectId): boolean => (getChars(s, id)!.abilities ?? []).some((a) => (a.def as { keyword?: string }).keyword === 'first strike');
  const setup = (): GameState => scenario([], { defs: [LOVE, BEAR, WALL], p1: { battlefield: ['Test Duelists\' Pact', 'Test Bear', 'Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Wall'] } });
  const bears = (s: GameState): ObjectId[] => s.zones.battlefield.filter((id) => defOf(s, id) === 'Test Bear');
  it('is full', () => expect(full(LOVE)).toBe(true));
  it('two attackers: both gain first strike and you draw once; the unblocked one gets a counter when it hits the player, the blocked one does not; the third creature is untouched', () => {
    const s0 = setup();
    const [a, b, c] = bears(s0);
    const hand0 = s0.zones.hand['p1']!.length;
    let s = declareAttackers(toDeclareAttackers(s0), [[a!], [b!]]);
    s = drive(s);
    expect(s.zones.hand['p1']!.length - hand0).toBe(1);
    expect(hasFS(s, a!) && hasFS(s, b!)).toBe(true);
    expect(hasFS(s, c!)).toBe(false);
    s = toDeclareBlockers(s);
    s = declareBlockers(s, [[find(s, 'Test Wall', 'battlefield', 'p2'), b!]]);
    s = passUntil(drive(s), (x) => x.turn.step === 'endCombat' || x.turn.step === 'main2', 'end of combat');
    expect(cnt(s, a!)).toBe(1);
    expect(cnt(s, b!)).toBe(0);
    expect(cnt(s, c!)).toBe(0);
    expect(lifeOf(s, 'p2')).toBe(18);
  });
  it('negative: three attackers is not "exactly two": nothing triggers', () => {
    const s0 = setup();
    const [a, b, c] = bears(s0);
    const s = declareAttackers(toDeclareAttackers(s0), [[a!], [b!], [c!]]);
    expect(s.zones.stack.length).toBe(0);
    expect(hasFS(s, a!)).toBe(false);
  });
  it('both unblocked: each of the two gets its own counter (two damage events, two counters); the damage dealt is 2 + 2', () => {
    const s0 = setup();
    const [a, b] = bears(s0);
    let s = drive(declareAttackers(toDeclareAttackers(s0), [[a!], [b!]]));
    s = declareBlockers(toDeclareBlockers(s), []);
    for (let k = 0; k < 60 && !(s.turn.step === 'main2' && s.pending?.kind === 'priority'); k++) s = drive(s.pending?.kind === 'priority' && s.zones.stack.length === 0 ? pass(s) : s);
    expect(cnt(s, a!)).toBe(1);
    expect(cnt(s, b!)).toBe(1);
    expect(lifeOf(s, 'p2')).toBe(16);
  });
});

describe('CR 707.10, 111.1, 508.4, 603.7, 701.8: "Whenever ~ attacks, for each card you\'ve discarded this turn, create a token that\'s a copy of ~, except the token isn\'t legendary. The tokens enter tapped and attacking. Exile the tokens at the beginning of the next end step."', () => {
  const LASER = compileCard({ name: 'Test Lightning Twin', layout: 'normal', mana_cost: '{2}{R}', type_line: 'Legendary Creature — Elemental', oracle_text: 'Haste\nWhenever Test Lightning Twin attacks, for each card you\'ve discarded this turn, create a token that\'s a copy of Test Lightning Twin, except the token isn\'t legendary. The tokens enter tapped and attacking. Exile the tokens at the beginning of the next end step.', power: '2', toughness: '2', colors: ['R'] } as OracleCard);
  const RUMMAGE = card('Test Rummage', 'Instant', 'Discard two cards.');
  const JUNK = card('Test Junk', 'Instant', 'Draw a card.');
  const setup = (): GameState => scenario([], { defs: [LASER, RUMMAGE, JUNK], p1: { hand: ['Test Rummage', 'Test Junk', 'Test Junk'], battlefield: ['Test Lightning Twin'] } });
  const copies = (s: GameState): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token');
  it('is full', () => expect(full(LASER)).toBe(true));
  it('two cards discarded this turn: two tapped, attacking, nonlegendary copies (the original stays legendary and alive), exiled at the next end step', () => {
    const s0 = setup();
    const laser = find(s0, 'Test Lightning Twin', 'battlefield', 'p1');
    let s = drive(castBy(s0, 'Test Rummage'));
    expect(s.zones.graveyard['p1']!.length).toBe(3); // Rummage and the two discarded cards
    s = drive(declareAttackers(toDeclareAttackers(s), [[laser]]));
    const tokens = copies(s);
    expect(tokens.length).toBe(2);
    for (const t of tokens) { expect(s.objects[t]!.tapped).toBe(true); expect(s.combat?.attackers.some((a) => a.id === t)).toBe(true); expect(getChars(s, t)!.supertypes ?? []).not.toContain('Legendary'); }
    expect(s.zones.battlefield).toContain(laser);
    for (let k = 0; k < 80 && copies(s).length > 0; k++) s = drive(s.pending?.kind === 'priority' && s.zones.stack.length === 0 ? pass(s) : s);
    expect(copies(s).length).toBe(0);
    expect(s.zones.battlefield).toContain(laser);
  });
  it('negative: nothing discarded, no copies', () => {
    const s0 = setup();
    const laser = find(s0, 'Test Lightning Twin', 'battlefield', 'p1');
    const s = drive(declareAttackers(toDeclareAttackers(s0), [[laser]]));
    expect(copies(s).length).toBe(0);
  });
});
