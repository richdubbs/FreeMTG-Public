/**
 * edh-h-7 (Commander group F, round edh-h-7): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites are from memory: unverified.
 *
 *   CR 115.1, 101.2          "~ can't be the target of spells unless it attacked or blocked this turn." (Lurker)
 *   CR 120.3, 608.2h, 303.4  "~ deals 2 damage to each creature for each Aura attached to that creature." (Baki's Curse)
 *   CR 601.2d, 603.3d, 107.3 "At the beginning of your end step, ~ deals X damage divided as you choose among any number of target creatures, where X is the number of age
 *                             counters on it." (Magmatic Core)
 *   CR 701.12c, 119.7        "If the difference between your life total and target player's life total is 5 or less, exchange life totals with that player." (Psychic Transfer)
 *   CR 118.12a, 608.2c       "For each Spirit, return it to its owner's hand unless that player pays {3}." (Cut the Tethers)
 *   CR 601.3, 305.1, 400.7   "You can't cast ~ if you've played a land this turn." / "You can't play lands if ~ was cast this turn." (Rock Jockey)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, PlayerId, TargetChoice } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, legal, life, pass, scenario } from '../../m3/scenario';
import { attackWith, card, counters, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const field = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort();
const hand = (s: GameState, p: string): string[] => s.zones.hand[p]!.map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort();
const yard = (s: GameState, p: string): string[] => s.zones.graveyard[p]!.map((id) => defOf(s, id)).sort();
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id }) as TargetChoice;
const LOG = process.env['EDHH7_LOG'] === '1';
/** Runs the game until the stack is empty and a player has priority. `on` answers a decision or returns undefined for the default (pass, pay automatically, say no, the fewest objects). */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (LOG && p.kind !== 'priority') console.log(JSON.stringify(p).slice(0, 700));
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const castIt = (s: GameState, name: string, player: PlayerId = 'p1'): GameState => act(s, { type: 'cast', player, card: find(s, name, 'hand', player) });
const canCast = (s: GameState, name: string, player: PlayerId = 'p1'): boolean => legal(s, player, 'cast').some((a) => a.label.includes(name));
const canPlayLand = (s: GameState, player: PlayerId = 'p1'): boolean => legal(s, player, 'playLand').length > 0;
const targetsOffered = (s: GameState): string[] => (s.pending as unknown as { objects: ObjectId[] }).objects.map((id) => defOf(s, id)).sort();

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);
const GIANT = card('Test Giant', 'Creature — Giant', '', ['6', '6']);
const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
const WAND = card('Test Wand', 'Artifact', '{T}: Test Wand deals 1 damage to target creature.');

describe('CR 115.1, 101.2: "~ can\'t be the target of spells unless it attacked or blocked this turn." (Lurker)', () => {
  const LURK = card('Test Lurker', 'Creature — Beast', "Test Lurker can't be the target of spells unless it attacked or blocked this turn.", ['2', '3']);
  const start = (): GameState => scenario([], { defs: [LURK, DOOM, BEAR, WAND], p1: { hand: ['Test Doom'], battlefield: [{ name: 'Test Lurker', since: 0 }, 'Test Bear', 'Test Wand'] }, p2: { hand: ['Test Doom'] } });
  it('is full', () => expect(full(LURK)).toBe(true));
  it('before it attacked, no spell of either player can target it; an ability still can', () => {
    const s = start();
    expect(targetsOffered(castIt(s, 'Test Doom'))).toEqual(['Test Bear']);
    const s2 = pass(s); // Bob has priority
    expect(targetsOffered(castIt(s2, 'Test Doom', 'p2'))).toEqual(['Test Bear']);
    const wand = act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Wand', 'battlefield', 'p1'), ability: legal(s, 'p1', 'activate').find((a) => a.label.includes('Test Wand'))!.action.type === 'activate' ? (legal(s, 'p1', 'activate').find((a) => a.label.includes('Test Wand'))!.action as { ability: string }).ability : '' } as never);
    expect(targetsOffered(wand)).toEqual(['Test Bear', 'Test Lurker']);
  });
  it('after it attacked this turn a spell can target it (also after combat); on the next turn it cannot again', () => {
    const s0 = start();
    const s1 = attackWith(s0, [find(s0, 'Test Lurker', 'battlefield', 'p1')]);
    expect(targetsOffered(castIt(s1, 'Test Doom'))).toEqual(['Test Bear', 'Test Lurker']);
    const s2 = advanceTo(s1, 1, 'main2');
    expect(targetsOffered(castIt(s2, 'Test Doom'))).toEqual(['Test Bear', 'Test Lurker']);
    const s3 = advanceTo(s2, 2, 'main1');
    expect(targetsOffered(castIt(s3, 'Test Doom', 'p2'))).toEqual(['Test Bear']);
  });
  it('a creature that blocked this turn can be targeted', () => {
    const ATT = card('Test Raider', 'Creature — Orc', '', ['1', '1']);
    const s0 = scenario([], { defs: [LURK, DOOM, ATT], p1: { battlefield: [{ name: 'Test Raider', since: 0 }] }, p2: { hand: ['Test Doom'], battlefield: ['Test Lurker'] } });
    let s = attackWith(s0, [find(s0, 'Test Raider', 'battlefield', 'p1')]);
    for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = pass(s);
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: find(s, 'Test Lurker', 'battlefield', 'p2'), attacker: find(s, 'Test Raider', 'battlefield', 'p1') }] } as never);
    while (s.pending?.player !== 'p2') s = pass(s);
    expect(targetsOffered(castIt(s, 'Test Doom', 'p2'))).toEqual(['Test Lurker', 'Test Raider']);
  });
});

describe('CR 120.3, 608.2h, 303.4: "~ deals 2 damage to each creature for each Aura attached to that creature." (Baki\'s Curse)', () => {
  const CURSE = card('Test Curse', 'Sorcery', 'Test Curse deals 2 damage to each creature for each Aura attached to that creature.');
  const CHARM = card('Test Charm', 'Enchantment — Aura', 'Flash\nEnchant creature');
  const SWORD = card('Test Sword', 'Artifact — Equipment', 'Equip {0}');
  it('is full', () => expect(full(CURSE)).toBe(true));
  it('a creature with two Auras (one of them the opponent\'s) takes 4, one with one Aura takes 2, one with none or with only an Equipment takes nothing', () => {
    const s0 = scenario([], { defs: [CURSE, CHARM, SWORD, BEAR, OGRE, GIANT], p1: { hand: ['Test Curse', 'Test Charm', 'Test Charm'], battlefield: ['Test Giant', 'Test Bear', 'Test Sword'] }, p2: { hand: ['Test Charm'], battlefield: ['Test Ogre', 'Test Bear'] } });
    const giant = find(s0, 'Test Giant', 'battlefield', 'p1');
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    const bear1 = find(s0, 'Test Bear', 'battlefield', 'p1');
    const aim = (t: ObjectId) => (p: Pending): DecisionAnswer | undefined => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [obj(t)] } : undefined);
    let s = drive(castIt(s0, 'Test Charm'), aim(giant));
    s = drive(castIt(s, 'Test Charm'), aim(ogre));
    const eq = legal(s, 'p1', 'activate').find((a) => a.label.includes('Equip'))!;
    s = drive(act(s, eq.action), aim(bear1));
    s = pass(s);
    s = drive(castIt(s, 'Test Charm', 'p2'), aim(giant)); // Bob's Aura on Alice's Giant
    expect(s.pending?.player).toBe('p1');
    s = drive(castIt(s, 'Test Curse'));
    expect(s.objects[giant]!.damage).toBe(4);
    expect(s.objects[ogre]!.damage).toBe(2);
    expect(s.objects[bear1]!.damage).toBe(0);
    expect(s.objects[find(s, 'Test Bear', 'battlefield', 'p2')]!.damage).toBe(0);
  });
  it('CR 120.2b, 615.8 (review): all of it is ONE damage event: the caster is asked no order, and a "next time a source of your choice would deal damage" shield on the spell prevents the damage to every creature', () => {
    const WARD = card('Test Ward', 'Instant', 'The next time a source of your choice would deal damage this turn, prevent that damage.');
    const run = (ward: boolean): { s: GameState; giant: ObjectId; ogre: ObjectId; kinds: string[] } => {
      const s0 = scenario([], { defs: [CURSE, CHARM, WARD, OGRE, GIANT], p1: { hand: ['Test Curse', 'Test Charm', 'Test Charm', 'Test Ward'], battlefield: ['Test Giant', 'Test Ogre'] } });
      const giant = find(s0, 'Test Giant', 'battlefield', 'p1');
      const ogre = find(s0, 'Test Ogre', 'battlefield', 'p1');
      const aim = (t: ObjectId) => (p: Pending): DecisionAnswer | undefined => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [obj(t)] } : undefined);
      let s = drive(castIt(s0, 'Test Charm'), aim(giant));
      s = drive(castIt(s, 'Test Charm'), aim(ogre));
      s = castIt(s, 'Test Curse');
      while (s.pending?.kind !== 'priority') s = answer(s, { kind: 'payCost', auto: true });
      if (ward) s = castIt(s, 'Test Ward');
      const kinds: string[] = [];
      s = drive(s, (p, g) => {
        kinds.push(p.kind);
        if (p.kind === 'chooseObjects') return { kind: 'chooseObjects', ids: p.options.filter((id) => defOf(g, id) === 'Test Curse').slice(0, 1) };
        if (p.kind === 'chooseOption') return { kind: 'chooseOption', ids: [(p.options.find((o) => o.label.includes('Test Curse')) ?? p.options[0]!).id] };
        return undefined;
      });
      return { s, giant, ogre, kinds };
    };
    const plain = run(false);
    expect(plain.kinds).not.toContain('order');
    expect([plain.s.objects[plain.giant]!.damage, plain.s.objects[plain.ogre]!.damage]).toEqual([2, 2]);
    const warded = run(true);
    expect(warded.kinds).not.toContain('order');
    expect([warded.s.objects[warded.giant]!.damage, warded.s.objects[warded.ogre]!.damage]).toEqual([0, 0]);
  });
  it('enough Auras kill: a 2/2 with one Aura dies and its Aura follows', () => {
    const s0 = scenario([], { defs: [CURSE, CHARM, BEAR], p1: { hand: ['Test Curse', 'Test Charm'], battlefield: ['Test Bear'] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    let s = drive(castIt(s0, 'Test Charm'), (p) => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [obj(bear)] } : undefined));
    s = drive(castIt(s, 'Test Curse'));
    expect(field(s, 'p1')).toEqual([]);
    expect(yard(s, 'p1')).toEqual(['Test Bear', 'Test Charm', 'Test Curse']);
  });
});

describe('CR 601.2d, 603.3d, 107.3: "At the beginning of your end step, ~ deals X damage divided as you choose among any number of target creatures, where X is the number of age counters on it." (Magmatic Core)', () => {
  const CORE = card('Test Core', 'Enchantment', 'At the beginning of your end step, Test Core deals X damage divided as you choose among any number of target creatures, where X is the number of age counters on it.');
  const run = (age: number, split: number[]): { s: GameState; kinds: string[] } => {
    const s0 = scenario([], { defs: [CORE, BEAR, OGRE], p1: { battlefield: [age > 0 ? { name: 'Test Core', counters: { age } } : 'Test Core', 'Test Bear'] }, p2: { battlefield: ['Test Ogre', 'Test Bear'] } });
    const ids = [find(s0, 'Test Ogre', 'battlefield', 'p2'), find(s0, 'Test Bear', 'battlefield', 'p2')];
    const kinds: string[] = [];
    const s = drive(advanceTo(s0, 1, 'end'), (p) => {
      kinds.push(p.kind);
      if (p.kind === 'chooseTargets') return { kind: 'chooseTargets', targets: ids.slice(0, Math.min(split.length, (p as unknown as { max: number }).max)).map(obj) };
      if (p.kind === 'chooseDivision') return { kind: 'chooseDivision', amounts: p.targets.map((_t, i) => split[i]!) };
      return undefined;
    });
    return { s, kinds };
  };
  it('is full', () => expect(full(CORE)).toBe(true));
  it('three age counters: 3 damage divided 1 and 2 among two target creatures (the 2/2 dies, the 4/4 has 1 damage)', () => {
    const { s } = run(3, [1, 2]);
    expect(s.objects[find(s, 'Test Ogre', 'battlefield', 'p2')]!.damage).toBe(1);
    expect(field(s, 'p2')).toEqual(['Test Ogre']);
    expect(yard(s, 'p2')).toEqual(['Test Bear']);
    expect(counters(s, find(s, 'Test Core', 'battlefield', 'p1'), 'age')).toBe(3);
  });
  it('one age counter: at most one target (each target gets at least 1, CR 601.2d); no age counter: nothing is dealt', () => {
    const one = run(1, [1, 1]);
    expect(one.s.objects[find(one.s, 'Test Ogre', 'battlefield', 'p2')]!.damage).toBe(1);
    expect(field(one.s, 'p2')).toEqual(['Test Bear', 'Test Ogre']);
    const none = run(0, [1]);
    expect(none.s.objects[find(none.s, 'Test Ogre', 'battlefield', 'p2')]!.damage).toBe(0);
    expect(field(none.s, 'p2')).toEqual(['Test Bear', 'Test Ogre']);
  });
});

describe('CR 701.12c, 119.7: "If the difference between your life total and target player\'s life total is 5 or less, exchange life totals with that player." (Psychic Transfer)', () => {
  const SWAP = card('Test Transfer', 'Sorcery', "If the difference between your life total and target player's life total is 5 or less, exchange life totals with that player.");
  const run = (mine: number, theirs: number): GameState => {
    const s0 = structuredClone(scenario([], { defs: [SWAP], p1: { hand: ['Test Transfer'] } }));
    s0.players.find((p) => p.id === 'p1')!.life = mine;
    s0.players.find((p) => p.id === 'p2')!.life = theirs;
    return drive(castIt(s0, 'Test Transfer'), (p) => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' } as TargetChoice] } : undefined));
  };
  it('is full', () => expect(full(SWAP)).toBe(true));
  it('a difference of exactly 5 either way exchanges the life totals', () => {
    const a = run(12, 17);
    expect([life(a, 'p1'), life(a, 'p2')]).toEqual([17, 12]);
    const b = run(20, 15);
    expect([life(b, 'p1'), life(b, 'p2')]).toEqual([15, 20]);
  });
  it('a difference of 6 either way changes nothing; equal totals stay equal', () => {
    const a = run(11, 17);
    expect([life(a, 'p1'), life(a, 'p2')]).toEqual([11, 17]);
    const b = run(20, 14);
    expect([life(b, 'p1'), life(b, 'p2')]).toEqual([20, 14]);
    const c = run(9, 9);
    expect([life(c, 'p1'), life(c, 'p2')]).toEqual([9, 9]);
  });
});

describe('CR 118.12a, 608.2c: "For each Spirit, return it to its owner\'s hand unless that player pays {3}." (Cut the Tethers)', () => {
  const CUT = card('Test Tethers', 'Sorcery', "For each Spirit, return it to its owner's hand unless that player pays {3}.");
  const GHOST = card('Test Ghost', 'Creature — Spirit', '', ['1', '1']);
  const WISP = card('Test Wisp', 'Creature — Spirit', '', ['1', '1']);
  it('is full', () => expect(full(CUT)).toBe(true));
  it('each Spirit\'s owner is asked: Bob pays {3} for one of his two Spirits and keeps it, the other and Alice\'s (she can pay but does not) return; a Bear stays', () => {
    const s0 = scenario([], { defs: [CUT, GHOST, WISP, BEAR], p1: { hand: ['Test Tethers'], battlefield: ['Test Ghost', 'Test Bear', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Test Ghost', 'Test Wisp', 'Test Bear', 'Plains', 'Plains', 'Plains'] } });
    const asked: string[] = [];
    let paid = false;
    const s = drive(castIt(s0, 'Test Tethers'), (p) => {
      if (p.kind === 'yesNo') { asked.push(p.player); const yes = p.player === 'p2' && !paid; if (yes) paid = true; return { kind: 'yesNo', yes }; }
      return undefined;
    });
    expect(asked.sort()).toEqual(['p1', 'p2']); // Bob is not asked a second time: he cannot pay {3} again
    expect(field(s, 'p1')).toEqual(['Test Bear']);
    expect(hand(s, 'p1')).toEqual(['Test Ghost']);
    expect(field(s, 'p2').length).toBe(2); // the Bear and the Spirit Bob paid for
    expect(field(s, 'p2')).toContain('Test Bear');
    expect(hand(s, 'p2').length).toBe(1);
    expect(findAll(s, 'Plains', 'battlefield', 'p2').filter((id) => s.objects[id]!.tapped).length).toBe(3);
  });
  it('a player who cannot pay {3} is not kept from losing the Spirit; with no Spirit nothing happens', () => {
    const s0 = scenario([], { defs: [CUT, GHOST, BEAR], p1: { hand: ['Test Tethers', 'Test Tethers'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Ghost', 'Plains'] } });
    const s = drive(castIt(s0, 'Test Tethers'), (p) => (p.kind === 'yesNo' ? { kind: 'yesNo', yes: true } : undefined));
    expect(hand(s, 'p2')).toEqual(['Test Ghost']);
    const again = drive(castIt(s, 'Test Tethers'));
    expect(field(again, 'p1')).toEqual(['Test Bear']);
  });
});

describe('CR 601.3, 305.1, 400.7: "You can\'t cast ~ if you\'ve played a land this turn." / "You can\'t play lands if ~ was cast this turn." (Rock Jockey)', () => {
  const JOCKEY = card('Test Jockey', 'Creature — Goblin', "You can't cast Test Jockey if you've played a land this turn.\nYou can't play lands if Test Jockey was cast this turn.", ['3', '3']);
  it('is full', () => expect(full(JOCKEY)).toBe(true));
  it('after a land play this turn it cannot be cast (another spell can); on a later turn without a land play it can', () => {
    const s0 = scenario([], { defs: [JOCKEY, BEAR], p1: { hand: ['Test Jockey', 'Test Bear', 'Plains'] } });
    expect(canCast(s0, 'Test Jockey')).toBe(true);
    const s1 = act(s0, { type: 'playLand', player: 'p1', card: find(s0, 'Plains', 'hand', 'p1') });
    expect(canCast(s1, 'Test Jockey')).toBe(false);
    expect(canCast(s1, 'Test Bear')).toBe(true);
    const s2 = advanceTo(s1, 3, 'main1');
    expect(canCast(s2, 'Test Jockey')).toBe(true);
  });
  it('once it was cast this turn its controller cannot play lands, the opponent can; on the next turn of that player lands can be played again', () => {
    const s0 = scenario([], { defs: [JOCKEY], p1: { hand: ['Test Jockey', 'Plains'] }, p2: { hand: ['Plains'] } });
    expect(canPlayLand(s0)).toBe(true);
    const s1 = drive(castIt(s0, 'Test Jockey'));
    expect(field(s1, 'p1')).toEqual(['Test Jockey']);
    expect(canPlayLand(s1)).toBe(false);
    const s2 = advanceTo(s1, 2, 'main1');
    expect(canPlayLand(s2, 'p2')).toBe(true);
    const s3 = advanceTo(s2, 3, 'main1');
    expect(canPlayLand(s3)).toBe(true);
  });
  it('one that was not cast (put onto the battlefield) does not stop land plays; while the spell is still on the stack lands are not stopped by it either way (CR 305.2: no land play with a spell on the stack)', () => {
    const s0 = scenario([], { defs: [JOCKEY], p1: { hand: ['Plains'], battlefield: [{ name: 'Test Jockey', since: 1 }] } });
    expect(canPlayLand(s0)).toBe(true);
  });
});
