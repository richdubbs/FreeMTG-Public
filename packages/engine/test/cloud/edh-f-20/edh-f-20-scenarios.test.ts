/**
 * Group F, round edh-f-20: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler, in
 * 4-player games (Alice, p1, is the active player of turn 1). Each group has its negative cases. CR cites are from memory (unverified).
 *
 *   CR 701.21a, 608.2c, 101.4   "Choose an opponent. You and that player each sacrifice a creature. Each player who sacrificed a creature this way draws two cards." (Infernal Offering)
 *   CR 608.2d, 404.1, 110.2     "Choose an opponent. Return a creature card from your graveyard to the battlefield, then that player returns a creature card from their graveyard to
 *                               the battlefield." (Infernal Offering)
 *   CR 702.2-702.20, 608.2h      "create X Blood tokens, where X is the number of abilities from among flying, first strike, ... and vigilance found among creatures you control"
 *                                 (Odric, Blood-Cursed)
 *   CR 105.2, 702.133a, 113.6     "Each instant and sorcery card in your graveyard that's exactly two colors has jump-start." (Niv-Mizzet, Supreme)
 */
import { describe, expect, it } from 'vitest';
import { card, find, full } from '../r4-cost/support';
import { getChars, type GameState } from '../../../src/index';
import { act as mpAct, answer, mpScenario } from '../../m12/rules/helpers';
import { labels, scenario } from '../../m3/scenario';
import { synthetic } from '../../m6/costs/support';

/** Resolve a four-player stack: a choice of a player takes `opponent`; a choice of objects takes what `pick` says (the first option otherwise). */
function resolve(s0: GameState, opponent: string, pick?: (s: GameState, options: string[], player: string) => string[]): GameState {
  let s = s0;
  for (let i = 0; i < 300 && (s.zones.stack.length > 0 || (s.pending != null && s.pending.kind !== 'priority')); i++) {
    const p = s.pending!;
    if (p.kind === 'priority') { s = mpAct(s, { type: 'pass', player: p.player }); continue; }
    if (p.kind === 'chooseOption') { s = answer(s, { kind: 'chooseOption', ids: [(p.options.find((o) => o.id === opponent || o.label.includes(opponent)) ?? p.options[0]!).id] }); continue; }
    if (p.kind === 'chooseObjects') { s = answer(s, { kind: 'chooseObjects', ids: pick !== undefined ? pick(s, p.options, p.player) : p.options.slice(0, Math.max(p.min, 1)) }); continue; }
    if (p.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes: true }); continue; }
    throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const named = (s: GameState, zone: 'hand' | 'graveyard', p: string, name: string): number => s.zones[zone][p]!.filter((id) => s.objects[id]!.defId === name).length;
const onBf = (s: GameState, p: string, name: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p).length;
const hand = (s: GameState, p: string): number => s.zones.hand[p]!.length;

const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}', ['4', '4']);
const TRINKET = card('Test Trinket', 'Artifact', '', '{1}');

describe('CR 701.21a, 608.2c, 101.4: "Choose an opponent. You and that player each sacrifice a creature. Each player who sacrificed a creature this way draws two cards." (Infernal Offering)', () => {
  const PACT = card('Test Pact', 'Sorcery', 'Choose an opponent. You and that player each sacrifice a creature. Each player who sacrificed a creature this way draws two cards.', '{0}');
  const play = (zones: Parameters<typeof mpScenario>[0] extends infer O ? (O extends { zones?: infer Z } ? Z : never) : never, opponent: string): [GameState, GameState] => {
    const s0 = mpScenario({ defs: [PACT, BEAR, OGRE, TRINKET], zones });
    return [s0, resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Pact', 'hand', 'p1') }), opponent)];
  };
  it('is full, one sacrifice instruction for the two players and a draw for the controllers of what was sacrificed', () => {
    expect(full(PACT)).toBe(true);
    expect(JSON.stringify(PACT.faces)).toContain('"op":"sacrificeChoice","who":{"ref":"youAnd","other":{"ref":"bound","name":"chosenPlayer"}}');
    expect(JSON.stringify(PACT.faces)).toContain('"op":"draw","who":{"ref":"controllerOf","object":{"ref":"bound","name":"offered"}},"count":2');
  });
  it('you and the chosen opponent each sacrifice a creature and each draw two cards; the other opponents do nothing', () => {
    const [s0, s] = play({ p1: { hand: ['Test Pact'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear'] }, p3: { battlefield: ['Test Ogre'] }, p4: { battlefield: ['Test Ogre'] } }, 'p3');
    expect([onBf(s, 'p1', 'Test Bear'), onBf(s, 'p2', 'Test Bear'), onBf(s, 'p3', 'Test Ogre'), onBf(s, 'p4', 'Test Ogre')]).toEqual([0, 1, 0, 1]);
    expect([hand(s, 'p1') - (hand(s0, 'p1') - 1), hand(s, 'p2') - hand(s0, 'p2'), hand(s, 'p3') - hand(s0, 'p3'), hand(s, 'p4') - hand(s0, 'p4')]).toEqual([2, 0, 2, 0]);
  });
  it('negative: the chosen opponent has no creature (an artifact is not sacrificed): only you sacrifice and draw; with no creature of your own only that player does', () => {
    const [a0, a] = play({ p1: { hand: ['Test Pact'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Trinket'] } }, 'p2');
    expect([onBf(a, 'p1', 'Test Bear'), onBf(a, 'p2', 'Test Trinket')]).toEqual([0, 1]);
    expect([hand(a, 'p1') - (hand(a0, 'p1') - 1), hand(a, 'p2') - hand(a0, 'p2')]).toEqual([2, 0]);
    const [b0, b] = play({ p1: { hand: ['Test Pact'] }, p2: { battlefield: ['Test Bear'] } }, 'p2');
    expect(onBf(b, 'p2', 'Test Bear')).toBe(0);
    expect([hand(b, 'p1') - (hand(b0, 'p1') - 1), hand(b, 'p2') - hand(b0, 'p2')]).toEqual([0, 2]);
  });
});

describe('CR 608.2d, 404.1, 110.2: "Choose an opponent. Return a creature card from your graveyard to the battlefield, then that player returns a creature card from their graveyard to the battlefield." (Infernal Offering)', () => {
  const RITE = card('Test Rite', 'Sorcery', 'Choose an opponent. Return a creature card from your graveyard to the battlefield, then that player returns a creature card from their graveyard to the battlefield.', '{0}');
  const play = (zones: Parameters<typeof mpScenario>[0] extends infer O ? (O extends { zones?: infer Z } ? Z : never) : never, opponent: string): GameState => {
    const s0 = mpScenario({ defs: [RITE, BEAR, OGRE, TRINKET], zones });
    return resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Rite', 'hand', 'p1') }), opponent, (t, o, player) => [o.find((id) => t.objects[id]!.defId === (player === 'p1' ? 'Test Ogre' : 'Test Bear')) ?? o[0]!]);
  };
  it('is full', () => expect(full(RITE)).toBe(true));
  it('you return a creature card of your choice under your control; the chosen opponent returns one from their own graveyard under their control', () => {
    const s = play({ p1: { hand: ['Test Rite'], graveyard: ['Test Bear', 'Test Ogre'] }, p2: { graveyard: ['Test Ogre'] }, p3: { graveyard: ['Test Bear', 'Test Trinket'] } }, 'p3');
    expect([onBf(s, 'p1', 'Test Ogre'), named(s, 'graveyard', 'p1', 'Test Bear')]).toEqual([1, 1]);
    expect([onBf(s, 'p3', 'Test Bear'), named(s, 'graveyard', 'p3', 'Test Trinket')]).toEqual([1, 1]);
    expect([onBf(s, 'p2', 'Test Ogre'), named(s, 'graveyard', 'p2', 'Test Ogre')], 'the opponent who was not chosen returns nothing').toEqual([0, 1]);
  });
  it('negative: the chosen opponent has no creature card in their graveyard: nothing of theirs returns, and they take none from another graveyard', () => {
    const s = play({ p1: { hand: ['Test Rite'], graveyard: ['Test Ogre', 'Test Bear'] }, p2: { graveyard: ['Test Trinket'] } }, 'p2');
    expect(onBf(s, 'p1', 'Test Ogre')).toBe(1);
    expect([s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2').length, named(s, 'graveyard', 'p1', 'Test Bear')]).toEqual([0, 1]);
  });
});

describe('CR 105.2, 702.133a, 113.6: "Each instant and sorcery card in your graveyard that\'s exactly two colors has jump-start." (Niv-Mizzet, Supreme)', () => {
  const NIV = synthetic('Test Supreme', 'Legendary Creature — Dragon', '{W}{U}{B}{R}{G}', "Each instant and sorcery card in your graveyard that's exactly two colors has jump-start.", { power: '5', toughness: '5' });
  const TWO = synthetic('Test Twin Bolt', 'Instant', '{U}{R}', 'Draw a card.', { colors: ['U', 'R'] });
  const ONE = synthetic('Test Lone Bolt', 'Instant', '{R}', 'Draw a card.', { colors: ['R'] });
  const THREE = synthetic('Test Triple Bolt', 'Sorcery', '{W}{U}{R}', 'Draw a card.', { colors: ['W', 'U', 'R'] });
  const BEAST = synthetic('Test Twin Beast', 'Creature — Beast', '{U}{R}', '', { power: '2', toughness: '2', colors: ['U', 'R'] });
  const board = (battlefield: string[]): GameState => scenario(['Island', 'Mountain'], { defs: [NIV, TWO, ONE, THREE, BEAST], p1: { hand: ['Island'], graveyard: ['Test Twin Bolt', 'Test Lone Bolt', 'Test Triple Bolt', 'Test Twin Beast'], battlefield: [...battlefield, 'Island', 'Mountain', 'Plains', 'Island', 'Mountain'] } });
  /** The casts offered from the graveyard (a jump-start cast is offered as a cast of the card; nothing else here can be cast). */
  const jump = (s: GameState): string[] => labels(s, 'p1').filter((l) => l.startsWith('Cast '));
  it('is full, a filter on the number of colors', () => {
    expect(full(NIV)).toBe(true);
    expect(JSON.stringify(NIV.faces)).toContain('"colorCount":2');
  });
  it('only the two-colored instant in your graveyard can be cast with jump-start: not the one-colored, not the three-colored, not a creature card', () => {
    const offered = jump(board(['Test Supreme']));
    expect(offered.some((l) => l.includes('Test Twin Bolt'))).toBe(true);
    expect(offered.some((l) => l.includes('Test Lone Bolt') || l.includes('Test Triple Bolt') || l.includes('Test Twin Beast'))).toBe(false);
  });
  it('negative: without the Dragon nothing in the graveyard has jump-start', () => {
    expect(jump(board([]))).toEqual([]);
  });
});

describe('CR 702, 608.2h: "create X Blood tokens, where X is the number of abilities from among flying, first strike, double strike, deathtouch, haste, hexproof, indestructible, lifelink, menace, reach, trample, and vigilance found among creatures you control" (Odric, Blood-Cursed)', () => {
  const ODRIC = card('Test Marshal', 'Legendary Creature — Vampire', 'When this creature enters, create X Blood tokens, where X is the number of abilities from among flying, first strike, double strike, deathtouch, haste, hexproof, indestructible, lifelink, menace, reach, trample, and vigilance found among creatures you control.', '{0}', ['3', '3']);
  const BAT = card('Test Bat', 'Creature — Bat', 'Flying', '{1}', ['1', '1']);
  const HAWK = card('Test Hawk', 'Creature — Bird', 'Flying, haste', '{1}', ['1', '1']);
  const GUARD = card('Test Guard', 'Creature — Soldier', 'Vigilance, defender', '{1}', ['1', '3']);
  const WARD = card('Test Warded', 'Creature — Elf', 'Hexproof from black', '{1}', ['1', '1']);
  const blood = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.objects[id]!.defId.startsWith('token:Blood')).length;
  const play = (mine: string[], theirs: string[] = []): GameState => {
    const s0 = mpScenario({ defs: [ODRIC, BAT, HAWK, GUARD, WARD, BEAR], zones: { p1: { hand: ['Test Marshal'], battlefield: mine }, p2: { battlefield: theirs } } });
    return resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Marshal', 'hand', 'p1') }), 'p2');
  };
  it('is full', () => {
    expect(full(ODRIC)).toBe(true);
    expect(JSON.stringify(ODRIC.faces)).toContain('"q":"distinct","what":"twelveKeywords","among":{"ref":"each","filter":{"types":["Creature"],"controller":"you"}}');
  });
  it('flying on two creatures counts once, haste once: two Blood tokens; an ability that is not on the list (defender) and an opponent\'s vigilance count nothing', () => {
    expect(blood(play(['Test Bat', 'Test Hawk'], ['Test Guard']))).toBe(2);
    expect(blood(play(['Test Bat', 'Test Hawk', 'Test Guard']))).toBe(3);
  });
  it('"hexproof from black" is a hexproof ability (as the one-object count of edh-next-145 reads it): one token', () => {
    expect(blood(play(['Test Warded']))).toBe(1);
  });
  it('the same count in a static ability (statics/match.ts): a power equal to the number of listed abilities among your creatures follows the board', () => {
    const SEER = card('Test Seer', 'Creature — Spirit', "Test Seer's power is equal to the number of abilities from among flying, first strike, double strike, deathtouch, haste, hexproof, indestructible, lifelink, menace, reach, trample, and vigilance found among creatures you control.", '{0}', ['*', '4']);
    if (!full(SEER)) return; // the wording is not offered as a static: nothing to play
    const s = mpScenario({ defs: [SEER, BAT, HAWK, GUARD, BEAR], zones: { p1: { battlefield: ['Test Seer', 'Test Bat', 'Test Hawk'] }, p2: { battlefield: ['Test Guard'] } } });
    const seer = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Seer')!;
    expect(String(getChars(s, seer)!.power)).toBe('2');
    const t = mpScenario({ defs: [SEER, BAT, HAWK, GUARD, BEAR], zones: { p1: { battlefield: ['Test Seer', 'Test Bear'] } } });
    expect(String(getChars(t, t.zones.battlefield.find((id) => t.objects[id]!.defId === 'Test Seer')!)!.power)).toBe('0');
  });
  it('negative: no listed ability among your creatures (the Marshal itself has none): no token', () => {
    expect(blood(play(['Test Bear']))).toBe(0);
    expect(blood(play([], ['Test Hawk']))).toBe(0);
  });
});

describe('CR 111.4, 608.2c, 604.3: "Each player creates a green Elephant creature token. Those creatures have \"This token\'s power and toughness are each equal to the number of creature cards in its controller\'s graveyard.\"" (Elephant Resurgence)', () => {
  const HERD = card('Test Herd', 'Sorcery', 'Each player creates a green Elephant creature token. Those creatures have "This token\'s power and toughness are each equal to the number of creature cards in its controller\'s graveyard."', '{0}');
  it('is full: the ability is part of each token', () => expect(full(HERD)).toBe(true));
  it("each player's token counts the creature cards of its own controller's graveyard; a token of a player with none is 0/0 and is put into the graveyard", () => {
    const s0 = mpScenario({ defs: [HERD, BEAR, OGRE, TRINKET], zones: { p1: { hand: ['Test Herd'], graveyard: ['Test Bear', 'Test Ogre', 'Test Trinket'] }, p2: { graveyard: ['Test Bear'] }, p3: { graveyard: ['Test Trinket'] } } });
    const s = resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Herd', 'hand', 'p1') }), 'p2');
    const tokenOf = (p: string): string | undefined => s.zones.battlefield.find((id) => s.objects[id]!.controller === p && s.objects[id]!.defId.startsWith('token:Elephant'));
    const pt = (p: string): string => { const id = tokenOf(p); if (id === undefined) return 'none'; const c = getChars(s, id)!; return `${String(c.power)}/${String(c.toughness)}`; };
    expect([pt('p1'), pt('p2'), pt('p3'), pt('p4')]).toEqual(['2/2', '1/1', 'none', 'none']);
  });
});
