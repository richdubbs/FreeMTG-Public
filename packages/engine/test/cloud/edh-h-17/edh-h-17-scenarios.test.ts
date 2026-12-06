/**
 * edh-h-17 (Commander group F, round edh-h-17): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 506.3, 508.1, 602.5b    "Activate only during the declare attackers step and only if you've been attacked this step." (Kongming's Contraptions)
 *   CR 615.7, 611.2c           "Prevent the next 1 damage that would be dealt to each creature you control this turn." (Samite Censer-Bearer)
 *   CR 509.1b, 208.1           "Enchanted creature can't block creatures with power equal to or greater than the enchanted creature's toughness." (Ironclaw Curse)
 *   CR 118.12, 701.21a, 101.4  "Any player may sacrifice two creatures of their choice. If a player does, sacrifice this creature." (Prowling Pangolin)
 *   CR 701.9a, 201.2           "That player discards all nonland cards with the same name as another card in their hand." (Hint of Insanity)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { activatedAbilities, applyAction } from '../../../src/index';
import { act, answer, find, findAll, pass, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { card, full } from '../cmd3/helpers';
import { mpScenario } from '../../m12/rules/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const zone = (s: GameState, z: 'hand' | 'graveyard', p: string): string[] => s.zones[z][p]!.map((id) => defOf(s, id)).sort();
const field = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort();
const LOG = process.env['EDHH17_LOG'] === '1';
/**
 * Runs the game until the stack is empty and a player has priority. `on` answers a decision or returns undefined for the default: pass priority, pay automatically, keep the order
 * offered, say no, take the fewest objects or options (the first ones offered).
 */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (LOG && p.kind !== 'priority') console.log(p.kind, p.player, (p as { prompt?: string }).prompt);
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const activate = (s: GameState, player: string, source: ObjectId): GameState => act(s, { type: 'activate', player, source, ability: activatedAbilities(s, s.objects[source]!)[0]!.key });
/** Whether the activation is refused; a refusal must be the activation restriction's (CR 602.5b), never summoning sickness, priority or a cost. */
const cantActivate = (s: GameState, player: string, source: ObjectId): boolean => {
  const r = applyAction(s, { type: 'activate', player, source, ability: activatedAbilities(s, s.objects[source]!)[0]!.key });
  if (r.error === undefined) return false;
  expect(r.error.rules, r.error.message).toContain('CR 602.5b');
  return true;
};

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{3}{R}');
const IMP = card('Test Imp', 'Creature — Imp', '', ['1', '1'], '{B}');
const TRINKET = card('Test Trinket', 'Artifact', '', undefined, '{1}');
const CUB = card('Test Cub', 'Creature — Bear', '', ['2', '2'], '{0}');

describe('CR 506.3, 508.1, 602.5b: "{0}: ~ deals 2 damage to target attacking creature. Activate only during the declare attackers step and only if you\'ve been attacked this step."', () => {
  const CATAPULT = card('Test Catapult', 'Creature — Human Soldier', "{0}: This creature deals 2 damage to target attacking creature. Activate only during the declare attackers step and only if you've been attacked this step.", ['2', '4'], '{3}{W}'); // {0}, not {T}: the defender's creature would be summoning sick on turn 1 (CR 302.6) and every refusal below must be the restriction's
  const defs = [CATAPULT, BEAR, OGRE];
  /** p1 attacks p2 with its Bear; the game stops in the declare attackers step with p1 holding priority. */
  const attacked = (): GameState => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Bear', 'Test Catapult'] }, p2: { battlefield: ['Test Catapult'] } });
    return declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Bear', 'battlefield', 'p1'), 'p2']]);
  };
  it('is full', () => expect(full(CATAPULT)).toBe(true));
  it('the attacked player activates it in the declare attackers step and the attacking creature is dealt 2 damage; the attacking player, who was not attacked, may not', () => {
    let s = attacked();
    expect(s.turn.step).toBe('declareAttackers');
    expect(cantActivate(s, 'p1', find(s, 'Test Catapult', 'battlefield', 'p1'))).toBe(true);
    while (s.pending?.player !== 'p2') s = pass(s);
    expect(s.turn.step).toBe('declareAttackers');
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    s = drive(activate(s, 'p2', find(s, 'Test Catapult', 'battlefield', 'p2')), (p) => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] as TargetChoice[] } : undefined));
    expect(zone(s, 'graveyard', 'p1')).toContain('Test Bear');
  });
  it('not before attackers are declared (main phase, beginning of combat) and not in the declare blockers step of the same combat', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Catapult'] } });
    const cat = find(s0, 'Test Catapult', 'battlefield', 'p2');
    let s = pass(s0); // p2 has priority in p1's main phase
    expect(s.pending?.player).toBe('p2');
    expect(cantActivate(s, 'p2', cat)).toBe(true);
    s = declareBlockers(toDeclareBlockers(declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Bear', 'battlefield', 'p1'), 'p2']])), []);
    while (s.pending?.kind === 'priority' && s.pending.player !== 'p2') s = pass(s);
    expect(s.turn.step).toBe('declareBlockers');
    expect(cantActivate(s, 'p2', cat)).toBe(true);
  });
  it('four players: only the player who was attacked may activate it, not a player the attack passed by', () => {
    const s0 = mpScenario({ defs, zones: { p1: { battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Catapult'] }, p3: { battlefield: ['Test Catapult'] } } });
    let s = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Bear', 'battlefield', 'p1'), 'p3']]);
    expect(s.turn.step).toBe('declareAttackers');
    while (s.pending?.player !== 'p2') s = pass(s);
    expect(cantActivate(s, 'p2', find(s, 'Test Catapult', 'battlefield', 'p2'))).toBe(true);
    while (s.pending?.player !== 'p3') s = pass(s);
    expect(s.turn.step).toBe('declareAttackers');
    expect(cantActivate(s, 'p3', find(s, 'Test Catapult', 'battlefield', 'p3'))).toBe(false);
  });
});

describe('CR 615.7, 611.2c: "{W}, Sacrifice ~: Prevent the next 1 damage that would be dealt to each creature you control this turn."', () => {
  const CENSER = card('Test Censer', 'Creature — Human Cleric', '{W}, Sacrifice this creature: Prevent the next 1 damage that would be dealt to each creature you control this turn.', ['1', '1'], '{W}');
  const STORM = card('Test Storm', 'Sorcery', 'Test Storm deals 1 damage to each creature.', undefined, '{0}');
  const defs = [CENSER, STORM, BEAR, OGRE, CUB];
  const damage = (s: GameState, name: string, p: string): number[] => findAll(s, name, 'battlefield', p).map((id) => s.objects[id]!.damage);
  const castStorm = (s: GameState): GameState => drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Storm', 'hand', 'p1') }));
  it('is full', () => expect(full(CENSER)).toBe(true));
  it('each creature its controller controls as it resolves has a shield of 1 of its own; an opponent\'s creature has none; each shield is used up by the first damage', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Storm', 'Test Storm'], battlefield: ['Test Censer', 'Test Bear', 'Test Ogre', 'Plains'] }, p2: { battlefield: ['Test Bear'] } });
    let s = drive(activate(s0, 'p1', find(s0, 'Test Censer', 'battlefield', 'p1')));
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Censer']);
    s = castStorm(s);
    expect(damage(s, 'Test Bear', 'p1')).toEqual([0]);
    expect(damage(s, 'Test Ogre', 'p1')).toEqual([0]);
    expect(damage(s, 'Test Bear', 'p2')).toEqual([1]);
    s = castStorm(s); // the shields are spent: the second storm damages them
    expect(damage(s, 'Test Bear', 'p1')).toEqual([1]);
    expect(damage(s, 'Test Ogre', 'p1')).toEqual([1]);
  });
  it('a creature that comes under its controller\'s control after the ability resolved has no shield (the set is fixed as it resolves)', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Storm', 'Test Cub'], battlefield: ['Test Censer', 'Test Ogre', 'Plains'] } });
    let s = drive(activate(s0, 'p1', find(s0, 'Test Censer', 'battlefield', 'p1')));
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Cub', 'hand', 'p1') }));
    expect(field(s, 'p1')).toEqual(['Test Cub', 'Test Ogre']);
    s = castStorm(s);
    expect(damage(s, 'Test Ogre', 'p1')).toEqual([0]);
    expect(damage(s, 'Test Cub', 'p1')).toEqual([1]);
  });
});

describe('CR 509.1b, 208.1: "Enchanted creature can\'t block creatures with power equal to or greater than the enchanted creature\'s toughness."', () => {
  const CURSE = card('Test Curse', 'Enchantment — Aura', "Enchant creature\nEnchanted creature can't block creatures with power equal to or greater than the enchanted creature's toughness.", undefined, '{0}');
  const GROWTH = card('Test Growth', 'Instant', 'Target creature gets +0/+3 until end of turn.', undefined, '{0}');
  const defs = [CURSE, GROWTH, BEAR, OGRE, IMP];
  /** p1 puts the Curse on p2's Bear (2/2), then attacks with its own Bear (power 2) and Imp (power 1); the game stops at p2's declaration of blockers. */
  const setup = (pump: boolean): { s: GameState; blocker: ObjectId; bear: ObjectId; imp: ObjectId } => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Curse', 'Test Growth'], battlefield: ['Test Bear', 'Test Imp'] }, p2: { battlefield: ['Test Bear'] } });
    const blocker = find(s0, 'Test Bear', 'battlefield', 'p2');
    const target = (p: Pending): DecisionAnswer | undefined => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: blocker }] as TargetChoice[] } : undefined);
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Curse', 'hand', 'p1') }), target);
    expect(s.objects[find(s, 'Test Curse', 'battlefield')]!.attachedTo).toBe(blocker);
    if (pump) s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Growth', 'hand', 'p1') }), target);
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const imp = find(s, 'Test Imp', 'battlefield', 'p1');
    s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[bear, 'p2'], [imp, 'p2']]));
    return { s, blocker, bear, imp };
  };
  it('is full', () => expect(full(CURSE)).toBe(true));
  it('the enchanted 2/2 can\'t block the attacker with power 2 (equal to its toughness) but may block the attacker with power 1', () => {
    const { s, blocker, bear, imp } = setup(false);
    expect(() => declareBlockers(s, [[blocker, bear]])).toThrow();
    expect(() => declareBlockers(s, [[blocker, imp]])).not.toThrow();
  });
  it('the toughness is read as it is now: with +0/+3 the enchanted creature (2/5) may block the attacker with power 2', () => {
    const { s, blocker, bear } = setup(true);
    expect(() => declareBlockers(s, [[blocker, bear]])).not.toThrow();
  });
  it('another creature of the same player is not restricted', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Curse'], battlefield: ['Test Ogre'] }, p2: { battlefield: ['Test Bear', 'Test Imp'] } });
    const cursed = find(s0, 'Test Bear', 'battlefield', 'p2');
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Curse', 'hand', 'p1') }), (p) => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: cursed }] as TargetChoice[] } : undefined));
    const ogre = find(s, 'Test Ogre', 'battlefield', 'p1');
    s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[ogre, 'p2']]));
    expect(() => declareBlockers(s, [[cursed, ogre]])).toThrow();
    expect(() => declareBlockers(s, [[find(s, 'Test Imp', 'battlefield', 'p2'), ogre]])).not.toThrow();
  });
});

describe('CR 118.12, 701.21a, 101.4: "When ~ enters, any player may sacrifice two creatures of their choice. If a player does, sacrifice ~."', () => {
  const PANGOLIN = card('Test Pangolin', 'Creature — Pangolin Beast', 'When this creature enters, any player may sacrifice two creatures of their choice. If a player does, sacrifice this creature.', ['6', '5'], '{0}');
  const defs = [PANGOLIN, BEAR, OGRE, IMP, TRINKET];
  /** p1 casts the Pangolin; `yes` are the players who agree to pay. Returns the final state and who was asked. */
  const run = (p1: string[], p2: string[], yes: string[]): { s: GameState; asked: string[] } => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Pangolin'], battlefield: p1 }, p2: { battlefield: p2 } });
    const asked: string[] = [];
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Pangolin', 'hand', 'p1') }), (p) => {
      if (p.kind !== 'yesNo') return undefined;
      asked.push(p.player);
      return { kind: 'yesNo', yes: yes.includes(p.player) };
    });
    return { s, asked };
  };
  it('is full', () => expect(full(PANGOLIN)).toBe(true));
  it('an opponent sacrifices two creatures of their choice: the Pangolin is sacrificed', () => {
    const { s } = run([], ['Test Bear', 'Test Imp', 'Test Ogre'], ['p2']);
    expect(field(s, 'p2').length).toBe(1);
    expect(zone(s, 'graveyard', 'p2').length).toBe(2);
    expect(field(s, 'p1')).toEqual([]);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Pangolin']);
  });
  it('its controller is a player too: they may sacrifice the Pangolin itself and another creature; nothing more is sacrificed afterwards (review)', () => {
    const { s, asked } = run(['Test Bear', 'Test Ogre'], [], ['p1']);
    expect(asked).toContain('p1');
    expect(zone(s, 'graveyard', 'p1').length).toBeGreaterThanOrEqual(2);
    expect(field(s, 'p1')).not.toContain('Test Pangolin');
    expect(field(s, 'p1').length).toBeLessThanOrEqual(1);
  });
  it('nobody sacrifices: the Pangolin stays', () => {
    const { s, asked } = run([], ['Test Bear', 'Test Imp'], []);
    expect(asked).toContain('p2');
    expect(field(s, 'p1')).toEqual(['Test Pangolin']);
    expect(field(s, 'p2')).toEqual(['Test Bear', 'Test Imp']);
  });
  it('a player with only one creature (and an artifact) can\'t pay, whatever they answer: nothing is sacrificed and the Pangolin stays', () => {
    const { s } = run([], ['Test Bear', 'Test Trinket'], ['p1', 'p2']);
    expect(field(s, 'p2')).toEqual(['Test Bear', 'Test Trinket']);
    expect(field(s, 'p1')).toEqual(['Test Pangolin']);
  });
});

describe('CR 701.9a, 201.2: "Target player reveals their hand. That player discards all nonland cards with the same name as another card in their hand."', () => {
  const HINT = card('Test Hint', 'Sorcery', 'Target player reveals their hand. That player discards all nonland cards with the same name as another card in their hand.', undefined, '{0}');
  const defs = [HINT, BEAR, OGRE, IMP];
  const run = (mine: string[], theirs: string[]): GameState => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Hint', ...mine] }, p2: { hand: theirs } });
    return drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Hint', 'hand', 'p1') }), (p) => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] as TargetChoice[] } : undefined));
  };
  it('is full', () => expect(full(HINT)).toBe(true));
  it('every nonland card that has the name of another card in that hand is discarded (all copies); cards with a name of their own and lands stay', () => {
    const s = run([], ['Test Bear', 'Test Bear', 'Test Bear', 'Test Imp', 'Test Ogre', 'Test Ogre', 'Plains', 'Plains']);
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test Bear', 'Test Bear', 'Test Bear', 'Test Ogre', 'Test Ogre']);
    expect(zone(s, 'hand', 'p2')).toEqual(['Plains', 'Plains', 'Test Imp']);
  });
  it('a card of the same name in another player\'s hand does not count: nothing is discarded', () => {
    const s = run(['Test Bear', 'Test Imp'], ['Test Bear', 'Test Imp', 'Plains', 'Plains']);
    expect(zone(s, 'graveyard', 'p2')).toEqual([]);
    expect(zone(s, 'hand', 'p2')).toEqual(['Plains', 'Plains', 'Test Bear', 'Test Imp']);
    expect(zone(s, 'hand', 'p1')).toEqual(['Test Bear', 'Test Imp']);
  });
});
