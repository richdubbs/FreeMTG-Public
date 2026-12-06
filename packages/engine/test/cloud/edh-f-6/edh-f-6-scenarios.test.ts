/**
 * edh-f-6 (Commander group F, round edh-f-6): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25
 * (cited from memory: unverified).
 *
 *   CR 118.12, 101.4, 608.2c            "Any player may pay {1}. If no one does, <effects>." (Rhystic Circle)
 *   CR 118.12, 608.2d, 406.1            "You may exile a Human you control and an artifact you control. If you do, ..." (Fugitive of the Judoon)
 *   CR 608.2d, 107.1, 202.3, 701.9a     "Choose a number. Destroy all ... with mana value equal to that number. Then target player reveals their hand and discards all nonland
 *                                        cards with mana value equal to the number." (Void)
 *   CR 118.12, 701.21a, 701.20e, 401.4   "look at the top two cards of your library. You may sacrifice ~ and pay {1}. If you do, put one of those cards into your hand. If you don't,
 *                                        put one of those cards on the bottom of your library." (Preferred Selection)
 *   CR 601.3, 102.1, 120.3, 615.1       "Cast this spell only during an opponent's turn. Tap target creature that player controls. That creature deals damage equal to its power to
 *                                        the player. Prevent all combat damage that would be dealt to and dealt by the creature this turn." (Delirium)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId, TargetChoice } from '../../../src/index';
import { activatedAbilities, legalActions } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full, pt, settle, type Picks } from '../cmd3/helpers';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const names = (s: GameState, ids: readonly ObjectId[]): string[] => ids.map((id) => s.objects[id]!.defId);
const onField = (s: GameState, name: string, p?: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && (p === undefined || s.objects[id]!.controller === p));
const exiled = (s: GameState, owner: string): string[] => names(s, s.zones.exile.filter((id) => s.objects[id]!.owner === owner));

interface Drive extends Picks { numbers?: number[]; yesBy?: Record<string, boolean>; pay?: Record<string, boolean> }
/** Answer decisions and pass priority until the stack is empty and a player has priority. `yesBy` answers a yes/no by player. */
function run(s0: GameState, d: Drive = {}): GameState {
  let s = s0;
  const numbers = [...(d.numbers ?? [])];
  for (let i = 0; i < 120; i++) {
    const p = s.pending;
    if (!p) break;
    if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
    if (p.kind === 'chooseNumber') { s = answer(s, { kind: 'chooseNumber', n: numbers.shift() ?? 0 } as never); continue; }
    if (p.kind === 'yesNo' && d.yesBy !== undefined && d.yesBy[p.player] !== undefined) { s = answer(s, { kind: 'yesNo', yes: d.yesBy[p.player]! }); continue; }
    const before = s;
    s = settle(s, d);
    if (s === before) throw new Error(`unanswered decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const activate = (s: GameState, src: ObjectId, n = 0): GameState => act(s, { type: 'activate', player: s.objects[src]!.controller, source: src, ability: activatedAbilities(s, s.objects[src]!)[n]!.key });
const castCard = (s: GameState, name: string, player = 'p1'): GameState => act(s, { type: 'cast', player, card: find(s, name, 'hand', player) });
const until = (s0: GameState, done: (s: GameState) => boolean): GameState => {
  let s = s0;
  for (let i = 0; i < 600 && !done(s); i++) {
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (s.pending?.kind === 'priority') s = pass(s);
    else s = settle(s);
  }
  return s;
};

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '5'], '{2}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '6'], '{4}');
const HILL = card('Test Hill', 'Land', '{T}: Add {C}.');

describe('CR 118.12, 101.4, 608.2c: "{0}: Any player may pay {1}. If no one does, you gain 3 life."', () => {
  const CIRCLE = card('Test Circle', 'Enchantment', '{0}: Any player may pay {1}. If no one does, you gain 3 life.');
  const game = (p2Lands: string[], p1Lands: string[] = []): GameState => scenario([], { defs: [CIRCLE, HILL], p1: { battlefield: ['Test Circle', ...p1Lands] }, p2: { battlefield: p2Lands } });
  it('is full', () => expect(full(CIRCLE)).toBe(true));
  it('nobody pays (nobody can): the effect happens', () => {
    const s0 = game([]);
    const s = run(activate(s0, find(s0, 'Test Circle', 'battlefield', 'p1')), { yes: false });
    expect(life(s, 'p1')).toBe(23);
  });
  it('an opponent who can pay and does stops the effect, and their mana is spent', () => {
    const s0 = game(['Test Hill']);
    const s = run(activate(s0, find(s0, 'Test Circle', 'battlefield', 'p1')), { yesBy: { p1: false, p2: true } });
    expect(life(s, 'p1')).toBe(20);
    expect(s.objects[find(s, 'Test Hill', 'battlefield', 'p2')]!.tapped).toBe(true);
  });
  it('an opponent who can pay but declines: the effect happens and nothing is spent', () => {
    const s0 = game(['Test Hill']);
    const s = run(activate(s0, find(s0, 'Test Circle', 'battlefield', 'p1')), { yesBy: { p1: false, p2: false } });
    expect(life(s, 'p1')).toBe(23);
    expect(s.objects[find(s, 'Test Hill', 'battlefield', 'p2')]!.tapped).toBe(false);
  });
  it('you are a player too: paying yourself stops your own effect', () => {
    const s0 = game([], ['Test Hill']);
    const s = run(activate(s0, find(s0, 'Test Circle', 'battlefield', 'p1')), { yesBy: { p1: true, p2: false } });
    expect(life(s, 'p1')).toBe(20);
  });
});

describe('CR 118.12, 608.2d, 406.1: "When ~ enters, you may exile a Human you control and an artifact you control. If you do, you gain 5 life."', () => {
  const FUGITIVE = card('Test Fugitive', 'Enchantment', 'When ~ enters, you may exile a Human you control and an artifact you control. If you do, you gain 5 life.');
  const HUMAN = card('Test Human', 'Creature — Human', '', ['1', '1']);
  const RELIC = card('Test Relic', 'Artifact', '');
  const ROBOT = card('Test Robot', 'Artifact Creature — Human', '', ['1', '1']);
  const game = (bf: string[]): GameState => scenario([], { defs: [FUGITIVE, HUMAN, RELIC, ROBOT, BEAR], p1: { hand: ['Test Fugitive'], battlefield: bf } });
  it('is full', () => expect(full(FUGITIVE)).toBe(true));
  it('with a Human and an artifact: both are exiled and the effect happens', () => {
    const s = run(castCard(game(['Test Human', 'Test Relic', 'Test Bear']), 'Test Fugitive'), { yes: true });
    expect(exiled(s, 'p1').sort()).toEqual(['Test Human', 'Test Relic']);
    expect(onField(s, 'Test Bear', 'p1').length).toBe(1);
    expect(life(s, 'p1')).toBe(25);
  });
  it('declining exiles nothing and nothing happens', () => {
    const s = run(castCard(game(['Test Human', 'Test Relic']), 'Test Fugitive'), { yes: false });
    expect(exiled(s, 'p1')).toEqual([]);
    expect(life(s, 'p1')).toBe(20);
  });
  it('with only a Human (no artifact) nothing can be exiled: the Human stays and nothing happens', () => {
    const s = run(castCard(game(['Test Human']), 'Test Fugitive'), { yes: true });
    expect(exiled(s, 'p1')).toEqual([]);
    expect(onField(s, 'Test Human', 'p1').length).toBe(1);
    expect(life(s, 'p1')).toBe(20);
  });
  it('one permanent that is both a Human and an artifact does not pay for both', () => {
    const s = run(castCard(game(['Test Robot']), 'Test Fugitive'), { yes: true });
    expect(exiled(s, 'p1')).toEqual([]);
    expect(onField(s, 'Test Robot', 'p1').length).toBe(1);
    expect(life(s, 'p1')).toBe(20);
  });
});

describe('CR 608.2d, 107.1, 202.3, 701.9a: "Choose a number. Destroy all artifacts and creatures with mana value equal to that number. Then target player reveals their hand and discards all nonland cards with mana value equal to the number."', () => {
  const VOIDS = card('Test Null', 'Sorcery', 'Choose a number. Destroy all artifacts and creatures with mana value equal to that number. Then target player reveals their hand and discards all nonland cards with mana value equal to the number.');
  const RELIC2 = card('Test Relic Two', 'Artifact', '', undefined, '{2}');
  const CHARM2 = card('Test Charm Two', 'Sorcery', 'Draw a card.', undefined, '{2}');
  const CHARM4 = card('Test Charm Four', 'Sorcery', 'Draw a card.', undefined, '{4}');
  const LAND = card('Test Dale', 'Land', '{T}: Add {C}.');
  const game = (): GameState => scenario([], { defs: [VOIDS, BEAR, OGRE, RELIC2, CHARM2, CHARM4, LAND], p1: { hand: ['Test Null'], battlefield: ['Test Bear', 'Test Ogre'] }, p2: { battlefield: ['Test Bear', 'Test Relic Two', 'Test Ogre'], hand: ['Test Charm Two', 'Test Charm Four', 'Test Bear', 'Test Dale'] } });
  const cast = (n: number, who = 'p2'): GameState => run(castCard(game(), 'Test Null'), { numbers: [n], targets: [{ kind: 'player', id: who } as TargetChoice] });
  it('is full', () => expect(full(VOIDS)).toBe(true));
  it('number 2: every artifact and creature with mana value 2 is destroyed (both players\'), others stay; the target player discards the nonland cards with mana value 2 only', () => {
    const s = cast(2);
    expect(onField(s, 'Test Bear')).toEqual([]);
    expect(onField(s, 'Test Relic Two')).toEqual([]);
    expect(onField(s, 'Test Ogre').length).toBe(2);
    expect(names(s, s.zones.hand['p2']!).sort()).toEqual(['Test Charm Four', 'Test Dale']);
    expect(names(s, s.zones.graveyard['p2']!).sort()).toEqual(['Test Bear', 'Test Bear', 'Test Charm Two', 'Test Relic Two']);
  });
  it('number 4: the Ogres die, the Bears stay; only the mana value 4 card is discarded', () => {
    const s = cast(4);
    expect(onField(s, 'Test Ogre')).toEqual([]);
    expect(onField(s, 'Test Bear').length).toBe(2);
    expect(names(s, s.zones.hand['p2']!).sort()).toEqual(['Test Bear', 'Test Charm Two', 'Test Dale']);
  });
  it('number 0: no artifact or creature has mana value 0 here; a land card (mana value 0) is never discarded', () => {
    const s = cast(0);
    expect(onField(s, 'Test Ogre').length).toBe(2);
    expect(onField(s, 'Test Bear').length).toBe(2);
    expect(names(s, s.zones.hand['p2']!).length).toBe(4);
  });
  it('the target player may be you', () => {
    const s = cast(7, 'p1');
    expect(names(s, s.zones.hand['p2']!).length).toBe(4);
    expect(onField(s, 'Test Ogre').length).toBe(2);
  });
});

describe('CR 601.3, 102.1, 120.3, 615.1: "Cast ~ only during an opponent\'s turn. / Tap target creature that player controls. That creature deals damage equal to its power to the player. Prevent all combat damage that would be dealt to and dealt by the creature this turn."', () => {
  const DELIRIUM = card('Test Daze', 'Instant', 'Cast ~ only during an opponent\'s turn.\nTap target creature that player controls. That creature deals damage equal to its power to the player. Prevent all combat damage that would be dealt to and dealt by the creature this turn.');
  const game = (): GameState => scenario([], { defs: [DELIRIUM, BEAR, OGRE], p1: { hand: ['Test Daze'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Ogre'] } });
  const canCast = (s: GameState): boolean => legalActions(s, 'p1').some((a) => a.kind === 'cast' && JSON.stringify(a).includes(find(s, 'Test Daze', 'hand', 'p1')));
  it('is full', () => expect(full(DELIRIUM)).toBe(true));
  it('it cannot be cast during your own turn', () => {
    expect(canCast(game())).toBe(false);
  });
  it('during the opponent\'s turn: only a creature that player controls is a legal target; it becomes tapped and deals damage equal to its power to its controller', () => {
    let s = until(game(), (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'main1' && x.pending?.kind === 'priority' && x.pending.player === 'p1');
    expect(canCast(s)).toBe(true);
    const ogre = find(s, 'Test Ogre', 'battlefield', 'p2');
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    s = castCard(s, 'Test Daze');
    expect(s.pending?.kind).toBe('chooseTargets');
    const options = JSON.stringify(s.pending);
    expect(options).toContain(`"${ogre}"`);
    expect(options).not.toContain(`"${bear}"`);
    s = run(answer(s, { kind: 'chooseTargets', targets: [obj(ogre)] }));
    expect(s.objects[ogre]!.tapped).toBe(true);
    expect(life(s, 'p2')).toBe(16);
    expect(life(s, 'p1')).toBe(20);
    expect(pt(s, ogre)).toBe('4/6');
  });
});

describe('CR 118.12, 701.21a, 701.20e, 401.4: "At the beginning of your upkeep, look at the top two cards of your library. You may sacrifice ~ and pay {1}. If you do, put one of those cards into your hand. If you don\'t, put one of those cards on the bottom of your library."', () => {
  const PICK = card('Test Selection', 'Enchantment', 'At the beginning of your upkeep, look at the top two cards of your library. You may sacrifice ~ and pay {1}. If you do, put one of those cards into your hand. If you don\'t, put one of those cards on the bottom of your library.');
  const game = (lands: string[]): GameState => scenario([], { defs: [PICK, BEAR, OGRE, HILL], p1: { battlefield: ['Test Selection', ...lands], library: ['Test Bear', 'Test Ogre'] } });
  /** To Alice's next upkeep with the trigger on the stack, then resolve it with these answers; the chosen card is `pick`. */
  const upkeep = (s0: GameState, yes: boolean, pick: string): GameState => {
    let s = until(s0, (x) => x.turn.activePlayer === 'p1' && x.turn.number > 1 && x.turn.step === 'upkeep' && x.zones.stack.length > 0);
    for (let i = 0; i < 60 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [(p as unknown as { options: ObjectId[] }).options.find((id) => s.objects[id]!.defId === pick)!] });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true }); // (one answer at a time: `settle` would also answer the card choice)
      else s = settle(s);
    }
    return s;
  };
  const top = (s: GameState): string => s.objects[s.zones.library['p1']![0]!]!.defId;
  const bottom = (s: GameState): string => { const l = s.zones.library['p1']!; return s.objects[l[l.length - 1]!]!.defId; };
  it('is full', () => expect(full(PICK)).toBe(true));
  it('paying: the enchantment is sacrificed, the mana is spent, the chosen card goes to your hand and the other stays on top', () => {
    const s = upkeep(game(['Test Hill']), true, 'Test Ogre');
    expect(onField(s, 'Test Selection')).toEqual([]);
    expect(names(s, s.zones.graveyard['p1']!)).toEqual(['Test Selection']);
    expect(names(s, s.zones.hand['p1']!)).toEqual(['Test Ogre']);
    expect(top(s)).toBe('Test Bear');
  });
  it('declining: the enchantment stays, the chosen card goes to the bottom of your library and the other stays on top', () => {
    const s = upkeep(game(['Test Hill']), false, 'Test Bear');
    expect(onField(s, 'Test Selection').length).toBe(1);
    expect(names(s, s.zones.hand['p1']!)).toEqual([]);
    expect(top(s)).toBe('Test Ogre');
    expect(bottom(s)).toBe('Test Bear');
  });
  it('without the mana the payment cannot be made: nothing is sacrificed and a card goes to the bottom', () => {
    const s = upkeep(game([]), true, 'Test Bear');
    expect(onField(s, 'Test Selection').length).toBe(1);
    expect(names(s, s.zones.hand['p1']!)).toEqual([]);
    expect(bottom(s)).toBe('Test Bear');
  });
});
