/**
 * edh-h-12 (Commander group F, third wave): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 611.2c, 613.4b            "When ~ enters, each other creature has base power and toughness 1/1 until end of turn." (Graven Dominator)
 *   CR 613.1d, 613.1f, 613.7     "{1}: Until end of turn, ~ becomes a 3/2 Construct artifact creature and loses flying." (Chimeric Sphere)
 *   CR 119.3, 608.2c, 608.2n     "Target player gains 4 life, then gains 4 life for each card named ~ in each graveyard." (Life Burst)
 *   CR 608.2c, 603.7, 701.21a    "Reveal the top card of your library. If it isn't a creature card, put it into your graveyard. Otherwise, put that card onto the battlefield.
 *                                 That creature gains haste. Sacrifice it at the beginning of the next end step." (Impromptu Raid)
 *   CR 602.5b, 509.1g, 506.4     "Activate only during the declare blockers step, only if at least one creature is blocking ~, and only once each turn." (Grizzled Wolverine)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { activatedAbilities } from '../../../src/index';
import { getChars, hasKeyword } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, life, pass, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { card, full, pt } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
/** Runs the game until the stack is empty and a player has priority; `on` answers a decision, the default pays automatically and keeps the order offered. */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const castIt = (s: GameState, name: string, on?: (p: Pending, s: GameState) => DecisionAnswer | undefined): GameState => drive(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), on);
const activate = (s: GameState, source: ObjectId, index: number): GameState => act(s, { type: 'activate', player: 'p1', source, ability: activatedAbilities(s, s.objects[source]!)[index]!.key });
const canActivate = (s: GameState, source: ObjectId, index: number): boolean => { try { activate(s, source, index); return true; } catch { return false; } };

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{0}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{0}');
const IMP = card('Test Imp', 'Creature — Imp', '', ['3', '1'], '{0}');

describe('CR 611.2c, 613.4b: "When ~ enters, each other creature has base power and toughness 1/1 until end of turn."', () => {
  const DOM = card('Test Dominator', 'Creature — Gargoyle', 'When this creature enters, each other creature has base power and toughness 1/1 until end of turn.', ['4', '4'], '{0}');
  it('is full', () => expect(full(DOM)).toBe(true));
  it('every other creature of every player is 1/1; the creature itself keeps its size; a creature that enters later is not affected (CR 611.2c); it ends at end of turn', () => {
    const s0 = scenario([], { defs: [DOM, BEAR, OGRE, IMP], p1: { hand: ['Test Dominator', 'Test Imp'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Ogre'] } });
    const s = castIt(s0, 'Test Dominator');
    expect(pt(s, find(s, 'Test Bear', 'battlefield'))).toBe('1/1');
    expect(pt(s, find(s, 'Test Ogre', 'battlefield'))).toBe('1/1');
    expect(pt(s, find(s, 'Test Dominator', 'battlefield'))).toBe('4/4');
    const later = castIt(s, 'Test Imp');
    expect(pt(later, find(later, 'Test Imp', 'battlefield'))).toBe('3/1');
    expect(pt(later, find(later, 'Test Bear', 'battlefield'))).toBe('1/1');
    const next = advanceTo(later, 2, 'upkeep');
    expect(pt(next, find(next, 'Test Bear', 'battlefield'))).toBe('2/2');
    expect(pt(next, find(next, 'Test Ogre', 'battlefield'))).toBe('4/4');
  });
});

describe('CR 613.1d, 613.1f, 613.4b, 613.7: "{1}: Until end of turn, ~ becomes a 3/2 Construct artifact creature and loses flying."', () => {
  const SPHERE = card('Test Sphere', 'Artifact', '{1}: Until end of turn, this artifact becomes a 2/1 Construct artifact creature with flying.\n{1}: Until end of turn, this artifact becomes a 3/2 Construct artifact creature and loses flying.');
  const start = (): GameState => scenario([], { defs: [SPHERE], p1: { battlefield: ['Test Sphere', 'Plains', 'Plains', 'Plains'] } });
  const look = (s: GameState): string => { const c = getChars(s, find(s, 'Test Sphere', 'battlefield'))!; return `${[...c.types].sort().join(' ')} ${[...c.subtypes].join(' ')} ${c.power}/${c.toughness} ${hasKeyword(c, 'flying') ? 'flying' : 'no flying'}`; };
  it('is full', () => expect(full(SPHERE)).toBe(true));
  it('the second ability alone: a 3/2 Construct artifact creature without flying; at the next turn it is an artifact again', () => {
    const s0 = start();
    const s = drive(activate(s0, find(s0, 'Test Sphere', 'battlefield'), 1));
    expect(look(s)).toBe('Artifact Creature Construct 3/2 no flying');
    const next = advanceTo(s, 2, 'upkeep');
    expect([...getChars(next, find(next, 'Test Sphere', 'battlefield'))!.types]).toEqual(['Artifact']);
  });
  it('after the first ability, the second takes the flying away and sets 3/2 (the later timestamp wins in each layer, CR 613.7)', () => {
    const s0 = start();
    const id = find(s0, 'Test Sphere', 'battlefield');
    const flying = drive(activate(s0, id, 0));
    expect(look(flying)).toBe('Artifact Creature Construct 2/1 flying');
    expect(look(drive(activate(flying, id, 1)))).toBe('Artifact Creature Construct 3/2 no flying');
  });
  it('the other order: the first ability after the second gives flying back and sets 2/1', () => {
    const s0 = start();
    const id = find(s0, 'Test Sphere', 'battlefield');
    expect(look(drive(activate(drive(activate(s0, id, 1)), id, 0)))).toBe('Artifact Creature Construct 2/1 flying');
  });
});

describe('CR 119.3, 608.2c, 608.2n: "Target player gains 4 life, then gains 4 life for each card named ~ in each graveyard."', () => {
  const BURST = card('Test Burst', 'Instant', 'Target player gains 4 life, then gains 4 life for each card named Test Burst in each graveyard.');
  const cast = (zones: { mine?: string[]; theirs?: string[] }, target: string): GameState => {
    const s0 = scenario([], { defs: [BURST, BEAR], p1: { hand: ['Test Burst'], graveyard: zones.mine ?? [] }, p2: { graveyard: zones.theirs ?? [] } });
    return castIt(s0, 'Test Burst', (p) => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: target }] as TargetChoice[] } : undefined));
  };
  it('is full', () => expect(full(BURST)).toBe(true));
  it('no card of that name in a graveyard: 4 life only (the spell itself is still on the stack, CR 608.2n)', () => {
    const s = cast({ mine: ['Test Bear'] }, 'p1');
    expect(life(s, 'p1')).toBe(24);
    expect(life(s, 'p2')).toBe(20);
  });
  it('the cards of that name in EVERY graveyard count: one in yours and two in an opponent\'s give 4 + 12', () => {
    expect(life(cast({ mine: ['Test Burst', 'Test Bear'], theirs: ['Test Burst', 'Test Burst'] }, 'p1'), 'p1')).toBe(36);
  });
  it('the target player gains both amounts, not you', () => {
    const s = cast({ mine: ['Test Burst'] }, 'p2');
    expect(life(s, 'p2')).toBe(28);
    expect(life(s, 'p1')).toBe(20);
  });
});

describe('CR 602.5b, 509.1g, 506.4: "Activate only during the declare blockers step, only if at least one creature is blocking ~, and only once each turn."', () => {
  const WOLF = card('Test Wolverine', 'Creature — Wolverine', '{1}: This creature gets +2/+0 until end of turn. Activate only during the declare blockers step, only if at least one creature is blocking this creature, and only once each turn.', ['2', '2'], '{0}');
  const start = (): GameState => scenario([], { defs: [WOLF, BEAR, OGRE], p1: { battlefield: ['Test Wolverine', 'Test Bear', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Test Ogre'] } });
  /** Alice attacks with the Wolverine and the Bear; Bob's Ogre blocks `blocked` (or nothing); the game stops when Alice has priority in the declare blockers step. */
  const toBlocks = (blocked: string | null): GameState => {
    const s0 = start();
    const attackers = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Wolverine', 'battlefield')], [find(s0, 'Test Bear', 'battlefield')]]);
    const asked = toDeclareBlockers(attackers);
    const s = declareBlockers(asked, blocked === null ? [] : [[find(asked, 'Test Ogre', 'battlefield'), find(asked, blocked, 'battlefield')]]);
    expect(s.turn.step).toBe('declareBlockers');
    expect(s.pending?.kind).toBe('priority');
    expect(s.pending?.player).toBe('p1');
    return s;
  };
  it('is full', () => expect(full(WOLF)).toBe(true));
  it('blocked, in the declare blockers step: it may be activated once (+2/+0), and not a second time that turn', () => {
    const s = toBlocks('Test Wolverine');
    const id = find(s, 'Test Wolverine', 'battlefield');
    const once = drive(activate(s, id, 0));
    expect(once.turn.step).toBe('declareBlockers');
    expect(pt(once, id)).toBe('4/2');
    expect(canActivate(once, id, 0)).toBe(false);
  });
  it('not in the main phase, and not while it attacks before blockers are declared', () => {
    const s0 = start();
    expect(canActivate(s0, find(s0, 'Test Wolverine', 'battlefield'), 0)).toBe(false);
    const attacking = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Wolverine', 'battlefield')]]);
    expect(attacking.turn.step).toBe('declareAttackers');
    expect(canActivate(attacking, find(attacking, 'Test Wolverine', 'battlefield'), 0)).toBe(false);
  });
  it('in the declare blockers step with no creature blocking it (unblocked, or the blocker blocks another attacker): not allowed', () => {
    const unblocked = toBlocks(null);
    expect(canActivate(unblocked, find(unblocked, 'Test Wolverine', 'battlefield'), 0)).toBe(false);
    const other = toBlocks('Test Bear');
    expect(canActivate(other, find(other, 'Test Wolverine', 'battlefield'), 0)).toBe(false);
  });
  it('blocked, but after the declare blockers step (the combat damage step): not allowed', () => {
    const WALL = card('Test Wall', 'Creature — Wall', '', ['0', '9'], '{0}');
    const s0 = scenario([], { defs: [WOLF, WALL], p1: { battlefield: ['Test Wolverine', 'Plains'] }, p2: { battlefield: ['Test Wall'] } });
    const asked = toDeclareBlockers(declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Wolverine', 'battlefield')]]));
    let s = declareBlockers(asked, [[find(asked, 'Test Wall', 'battlefield'), find(asked, 'Test Wolverine', 'battlefield')]]);
    expect(canActivate(s, find(s, 'Test Wolverine', 'battlefield'), 0)).toBe(true);
    for (let i = 0; i < 20 && s.turn.step === 'declareBlockers'; i++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s);
    for (let i = 0; i < 20 && s.pending?.kind !== 'priority'; i++) s = drive(s);
    expect(s.turn.step).not.toBe('declareBlockers');
    expect(s.zones.battlefield.some((x) => s.objects[x]!.defId === 'Test Wolverine')).toBe(true);
    expect(canActivate(s, find(s, 'Test Wolverine', 'battlefield'), 0)).toBe(false);
  });
});

describe('CR 608.2c, 603.7, 701.21a: "Reveal the top card of your library. If it isn\'t a creature card, put it into your graveyard. Otherwise, put that card onto the battlefield. That creature gains haste. Sacrifice it at the beginning of the next end step."', () => {
  const RAID = card('Test Raid', 'Enchantment', "{1}: Reveal the top card of your library. If it isn't a creature card, put it into your graveyard. Otherwise, put that card onto the battlefield. That creature gains haste. Sacrifice it at the beginning of the next end step.");
  const TRINKET = card('Test Trinket', 'Artifact', '', undefined, '{0}');
  const start = (top: string): GameState => scenario([], { defs: [RAID, BEAR, TRINKET], p1: { battlefield: ['Test Raid', 'Plains', 'Plains'], library: [top] } });
  const raid = (s: GameState): GameState => drive(activate(s, find(s, 'Test Raid', 'battlefield'), 0));
  const names = (s: GameState, ids: readonly ObjectId[]): string[] => ids.map((id) => s.objects[id]!.defId);
  it('is full', () => expect(full(RAID)).toBe(true));
  it('a creature card: it is put onto the battlefield with haste, and sacrificed at the beginning of the next end step', () => {
    const s0 = start('Test Bear');
    expect(names(s0, s0.zones.library['p1']!)[0]).toBe('Test Bear');
    const s = raid(s0);
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    expect(hasKeyword(getChars(s, bear)!, 'haste')).toBe(true);
    expect(names(s, s.zones.graveyard['p1']!)).toEqual([]);
    const end = drive(advanceTo(s, 1, 'end'));
    expect(names(end, end.zones.graveyard['p1']!)).toEqual(['Test Bear']);
    expect(end.zones.battlefield.some((id) => end.objects[id]!.defId === 'Test Bear')).toBe(false);
  });
  it('not a creature card: it is put into your graveyard; nothing enters, nothing is sacrificed later', () => {
    const s = raid(start('Test Trinket'));
    expect(names(s, s.zones.graveyard['p1']!)).toEqual(['Test Trinket']);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Trinket')).toBe(false);
    const end = drive(advanceTo(s, 1, 'end'));
    expect(names(end, end.zones.graveyard['p1']!)).toEqual(['Test Trinket']);
    expect(names(end, end.zones.battlefield.filter((id) => end.objects[id]!.controller === 'p1')).sort()).toEqual(['Plains', 'Plains', 'Test Raid']);
  });
  it('activated twice in one turn with two creature cards on top: both enter, both are sacrificed at the end step', () => {
    const s0 = scenario([], { defs: [RAID, BEAR, OGRE], p1: { battlefield: ['Test Raid', 'Plains', 'Plains'], library: ['Test Bear', 'Test Ogre'] } });
    const s = raid(raid(s0));
    expect(names(s, s.zones.battlefield).filter((n) => n === 'Test Bear' || n === 'Test Ogre').sort()).toEqual(['Test Bear', 'Test Ogre']);
    const end = drive(advanceTo(s, 1, 'end'));
    expect(names(end, end.zones.graveyard['p1']!).sort()).toEqual(['Test Bear', 'Test Ogre']);
  });
});
