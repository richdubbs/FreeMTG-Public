/**
 * Whole computer-vs-computer games with the built-in decks (9-66): the costly mistakes, each as the smallest board that shows it.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, createGame, viewFor, type OracleCard, type Action, type GameConfig, type GameState, type ObjectId } from '@openmtg/engine';
import { compiledDefs } from '../../engine/test/fixtures';
import { clone } from '../../engine/src/util/clone';
import { act, put, scenario, type Zones } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const CARDS = ['Mountain', 'Forest', 'Llanowar Elves', 'Gray Ogre', 'Argothian Swine', 'Hill Giant', 'Craw Wurm', 'Grizzly Bears'];

/** The bot (p1) declares attackers: the names of its attackers. */
function attacks(p1: Zones, p2: Zones, life1: number, life2: number, cards = CARDS): string[] {
  let s: GameState = scenario(cards, { stops: AI_STOPS, p1, p2 });
  s.players.find((p) => p.id === 'p1')!.life = life1;
  s.players.find((p) => p.id === 'p2')!.life = life2;
  for (let i = 0; i < 10 && s.pending?.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  const v = viewFor(s, 'p1');
  const a = chooseAction(v, v.pending!, '9-66');
  if (a.type !== 'answer' || a.answer.kind !== 'declareAttackers') throw new Error('no attack answer');
  return a.answer.attacks.map((x) => s.defs[s.objects[x.attacker]!.defId]!.name).sort();
}

describe('9-66: a creature it can still cast this turn is a blocker on the crack-back (CR 505.1, 506-509)', () => {
  const MOUNTAINS = ['Mountain', 'Mountain', 'Mountain', 'Mountain'];
  const THEIRS = ['Llanowar Elves', 'Argothian Swine', 'Argothian Swine', { name: 'Craw Wurm', tapped: true }];
  it('game 2-0 turn 17: at 4 life, Hill Giant in hand and four lands: nothing attacks (three blockers hold 13 power to 1)', () => {
    expect(attacks({ battlefield: ['Gray Ogre', 'Hill Giant', ...MOUNTAINS], hand: ['Hill Giant'] }, { battlefield: THEIRS }, 4, 20)).toEqual([]);
  });
  it('without the mana for the second Hill Giant nothing changes: two blockers cannot hold, so the safe Hill Giant still attacks', () => {
    expect(attacks({ battlefield: ['Gray Ogre', 'Hill Giant', 'Mountain', 'Mountain', 'Mountain'], hand: ['Hill Giant'] }, { battlefield: THEIRS }, 4, 20))
      .toEqual(['Hill Giant']);
  });
});

/** A four-player free-for-all at p1's declare attackers with these boards and hands (p1 at `life1`): the names of p1's attackers. */
function attacks4(p1: Zones, p2: Zones, life1: number): string[] {
  const config: GameConfig = {
    seed: '9-66',
    players: ['A', 'B', 'C', 'D'].map((name) => ({ name, deck: Array<string>(40).fill('Forest'), stops: { fullControl: true } })),
    defs: compiledDefs(CARDS),
    options: { startingPlayer: 'p1', skipMulligans: true, multiplayer: { variant: 'freeForAll', attack: 'multiple' } },
  };
  let s: GameState = clone(createGame(config));
  for (const p of s.players) {
    for (const z of ['hand', 'library'] as const) {
      for (const id of s.zones[z][p.id]!) delete s.objects[id];
      s.zones[z][p.id] = [];
    }
    for (let i = 0; i < 20; i++) put(s, p.id, 'library', 'Forest');
    const zones = p.id === 'p1' ? p1 : p.id === 'p2' ? p2 : {};
    for (const x of zones.battlefield ?? []) put(s, p.id, 'battlefield', x);
    for (const x of zones.hand ?? []) put(s, p.id, 'hand', x);
  }
  s.players.find((p) => p.id === 'p1')!.life = life1;
  for (let i = 0; i < 60 && s.pending!.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  const a = chooseAction(viewFor(s, 'p1'), s.pending!, '9-66') as Extract<Action, { type: 'answer' }>;
  return (a.answer as { attacks: { attacker: ObjectId }[] }).attacks.map((x) => s.objects[x.attacker]!.defId).sort();
}

describe('9-66: four players, the same count of a creature cast after combat (CR 802, 505.1)', () => {
  it('at 4 life against three Hill Giants, with Grizzly Bears in hand and two Forests: the Hill Giant stays home to block beside the Bears', () => {
    expect(attacks4({ battlefield: ['Hill Giant', 'Forest', 'Forest'], hand: ['Grizzly Bears'] }, { battlefield: ['Hill Giant', 'Hill Giant', 'Hill Giant'] }, 4)).toEqual([]);
  });
  it('with no Bears to cast, two Hill Giants get through whatever it keeps home: the Hill Giant still attacks an open player', () => {
    expect(attacks4({ battlefield: ['Hill Giant', 'Forest', 'Forest'] }, { battlefield: ['Hill Giant', 'Hill Giant', 'Hill Giant'] }, 4)).toEqual(['Hill Giant']);
  });
});

const ANGEL = compileCard({ layout: 'normal', colors: ['W'], name: 'Angel of Destiny', mana_cost: '{3}{W}{W}', type_line: 'Creature — Angel Cleric', power: '2', toughness: '6',
  oracle_text: 'Flying, double strike\nWhenever a creature you control deals combat damage to a player, you and that player each gain that much life.\nAt the beginning of your end step, if you have at least 15 life more than your starting life total, each player Angel of Destiny attacked this turn loses the game.' } as OracleCard);
const LYRA = compileCard({ layout: 'normal', colors: ['W'], name: 'Lyra Dawnbringer', mana_cost: '{3}{W}{W}', type_line: 'Legendary Creature — Angel', power: '5', toughness: '5',
  oracle_text: 'Flying\nFirst strike\nLifelink\nOther Angels you control get +1/+1 and have lifelink.' } as OracleCard);

/** The bot (p1) plays its first main phase with Murder and three Swamps against Angel of Destiny and Lyra Dawnbringer: what Murder destroyed. */
function murdered(life2: number): string[] {
  let s: GameState = scenario(['Swamp', 'Murder'], { defs: [ANGEL, LYRA], stops: AI_STOPS, p1: { battlefield: ['Swamp', 'Swamp', 'Swamp'], hand: ['Murder'] }, p2: { battlefield: ['Angel of Destiny', 'Lyra Dawnbringer'] } });
  s.players.find((p) => p.id === 'p2')!.life = life2;
  for (let i = 0; i < 40 && s.turn.step === 'main1' && s.zones.graveyard['p2']!.length === 0; i++) {
    const v = viewFor(s, s.pending!.player);
    s = act(s, s.pending!.player === 'p1' ? chooseAction(v, v.pending!, '9-66') : { type: 'pass', player: 'p2' });
  }
  return s.zones.graveyard['p2']!.map((id) => s.objects[id]!.defId);
}

describe('9-66: Angel of Destiny with its controller 15 life over the start ends the game at their end step (CR 104.3e, 603.4)', () => {
  it('game 4-6 turn 43: at 40 life (start 20) Murder goes to Angel of Destiny, not Lyra Dawnbringer', () => {
    expect(murdered(40)).toEqual(['Angel of Destiny']);
  });
  it('at 20 life the Angel ends nothing yet: Murder still goes to Lyra, the bigger threat', () => {
    expect(murdered(20)).toEqual(['Lyra Dawnbringer']);
  });
});

describe('9-66: a menace attacker takes two blockers (CR 702.111b)', () => {
  const MENACE = compileCard({ layout: 'normal', colors: ['B'], name: 'Menace Six', mana_cost: '{4}{B}{B}', type_line: 'Creature — Horror', power: '6', toughness: '6', oracle_text: 'Menace, deathtouch' } as OracleCard);
  const cards = [...CARDS];
  it('game 2-9 turn 12: at 5 life against a tapped 6/6 menace, two of Bears, Bears and Swine stay home (one blocker alone cannot block it)', () => {
    let s: GameState = scenario(cards, { defs: [MENACE], stops: AI_STOPS, p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Argothian Swine'] }, p2: { battlefield: [{ name: 'Menace Six', tapped: true }] } });
    s.players.find((p) => p.id === 'p1')!.life = 5;
    s.players.find((p) => p.id === 'p2')!.life = 19;
    for (let i = 0; i < 10 && s.pending?.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, '9-66') as Extract<Action, { type: 'answer' }>;
    expect((a.answer as { attacks: unknown[] }).attacks.length).toBeLessThanOrEqual(1);
  });
  it('game 2-3 turn 17: the opponent at 1 life with three 1-power blockers: menace, a 3/4 and a 2/4 all attack (four blockers needed)', () => {
    let s: GameState = scenario(cards, { defs: [MENACE], stops: AI_STOPS, p1: { battlefield: ['Menace Six', 'Argothian Swine', 'Grizzly Bears'] }, p2: { battlefield: ['Llanowar Elves', 'Llanowar Elves', 'Llanowar Elves'] } });
    s.players.find((p) => p.id === 'p2')!.life = 1;
    for (let i = 0; i < 10 && s.pending?.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, '9-66') as Extract<Action, { type: 'answer' }>;
    expect((a.answer as { attacks: unknown[] }).attacks.length).toBe(3);
  });
});

describe('9-66: phasing out its own permanents is no play on a quiet turn (CR 702.26a)', () => {
  const CC = compileCard({ layout: 'normal', colors: ['W'], name: 'Clever Concealment', mana_cost: '{2}{W}{W}', type_line: 'Instant',
    oracle_text: "Convoke (Your creatures can help cast this spell. Each creature you tap while casting this spell pays for {1} or one mana of that creature's color.)\nAny number of target nonland permanents you control phase out. (Treat them and anything attached to them as though they don't exist until your next turn.)" } as OracleCard);
  it('games 4-5, 4-6, 4-8, 4-10: with nothing threatening its board, Clever Concealment stays in hand through its own turn', () => {
    let s: GameState = scenario(['Plains', 'Hill Giant', 'Craw Wurm', 'Grizzly Bears'], { defs: [CC], stops: AI_STOPS,
      p1: { battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Hill Giant', 'Craw Wurm'], hand: ['Clever Concealment'] }, p2: { battlefield: ['Grizzly Bears'] } });
    for (let i = 0; i < 60 && s.turn.number === 1; i++) {
      const v = viewFor(s, s.pending!.player);
      s = act(s, chooseAction(v, v.pending!, '9-66'));
    }
    expect(s.log.some((e) => e.text.includes('casts Clever Concealment'))).toBe(false);
  });
});
