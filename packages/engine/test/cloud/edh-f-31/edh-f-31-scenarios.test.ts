/**
 * edh-f-31 (Commander group F, round edh-f-31): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25
 * (cited from memory: unverified).
 *
 *   CR 700.2e, 601.2b, 603.7           "An opponent chooses one -- • You draw three cards at the beginning of the next turn's upkeep. • You search your library for a card, put that
 *                                       card into your hand, then shuffle." (Library of Lat-Nam)
 *   CR 701.24a, 701.20a, 303.4f        "Shuffle all permanents you own into your library, then reveal that many cards from the top of your library. Put all non-Aura permanent
 *                                       cards revealed this way onto the battlefield, then do the same for Aura cards, then put the rest on the bottom of your library in a random
 *                                       order." (Glimpse of Tomorrow)
 *   CR 701.23a, 305.6, 701.20e         "Search your library for up to two land cards that each have a basic land type, put them onto the battlefield tapped, then shuffle. Look at
 *                                       the top X cards of your library, where X is the number of basic land types among lands you control. Put up to one of them on top of your
 *                                       library and the rest on the bottom of your library in a random order." (Slimefoot's Survey)
 *   CR 701.20e, 608.2d, 205.3m         "You may look at the top five cards of your library. If you do, you may put a creature card that shares a creature type with enchanted
 *                                       creature from among them onto the battlefield, then you put the rest of those cards on the bottom of your library in any order." (Call to
 *                                       the Kindred)
 *   CR 701.12a, 701.12b, 202.3         "You and target player exchange control of the creature you each control with the greatest mana value. Then exchange control of artifacts
 *                                       the same way. If two or more permanents a player controls are tied for greatest, their controller chooses one of them." (Juxtapose)
 *   CR 701.20a, 613.4b, 608.2h         "Reveal cards from the top of your library until you reveal a creature card. Until your next turn, this creature's base power becomes twice
 *                                       that card's power and its base toughness becomes twice that card's toughness. Put the revealed cards on the bottom of your library in a
 *                                       random order." (Amplifire)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { act, advanceTo, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full, pt } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const zone = (s: GameState, z: 'hand' | 'graveyard' | 'library', p: string): string[] => s.zones[z][p]!.map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort(); // the scenario fills libraries with Plains
const field = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).sort();
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => defOf(s, id)).sort();
const optionNames = (s: GameState, p: Pending): string[] => ((p as unknown as { options: ObjectId[] }).options).map((id) => defOf(s, id)).sort();
/** The ids of the options of a chooseObjects decision named in `want` (one option per name listed). */
const pick = (s: GameState, p: Pending, want: readonly string[]): DecisionAnswer => {
  const left = [...want];
  return { kind: 'chooseObjects', ids: (p as unknown as { options: ObjectId[] }).options.filter((id) => { const k = left.indexOf(defOf(s, id)); if (k < 0) return false; left.splice(k, 1); return true; }) };
};
const LOG = process.env['EDHF31_LOG'] === '1';
/**
 * Runs the game until the stack is empty and a player has priority. `on` answers a decision or returns undefined for the default: pass priority, pay automatically, keep the order
 * offered, say no, take the fewest objects or options (the first ones offered), the lowest number.
 */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (LOG && p.kind !== 'priority') console.log(p.kind, p.player, (p as { prompt?: string }).prompt, p.kind === 'chooseObjects' ? optionNames(s, p) : '');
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
const castIt = (s: GameState, name: string): GameState => act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{3}{R}');
const IMP = card('Test Imp', 'Creature — Imp', '', ['1', '1'], '{B}');
const GIANT = card('Test Giant', 'Creature — Giant', '', ['6', '6'], '{4}{R}{R}');
const TRINKET = card('Test Trinket', 'Artifact', '', undefined, '{1}');
const SHRINE = card('Test Shrine', 'Enchantment', '', undefined, '{2}{W}{W}');
const SPARK = card('Test Spark', 'Instant', 'Draw a card.', undefined, '{R}');
const JOLT = card('Test Jolt', 'Instant', 'Draw a card.', undefined, '{1}{R}');
const BLAST = card('Test Blast', 'Instant', 'Draw a card.', undefined, '{2}{R}');
const RITE = card('Test Rite', 'Sorcery', 'Draw a card.', undefined, '{2}{B}');
const CHANT = card('Test Chant', 'Sorcery', 'Draw a card.', undefined, '{U}');


const P2: TargetChoice = { kind: 'player', id: 'p2' } as TargetChoice;
const controllerOf = (s: GameState, name: string): string[] => s.zones.battlefield.filter((id) => defOf(s, id) === name).map((id) => s.objects[id]!.controller).sort();

describe('CR 700.2e, 601.2b, 603.7: "An opponent chooses one -- • You draw three cards at the beginning of the next turn\'s upkeep. • You search your library for a card, put that card into your hand, then shuffle."', () => {
  const ARCHIVE = card('Test Archive', 'Sorcery', "An opponent chooses one —\n• You draw three cards at the beginning of the next turn's upkeep.\n• You search your library for a card, put that card into your hand, then shuffle.");
  const run = (mode: number): { s: GameState; choosers: string[] } => {
    const s0 = scenario([], { defs: [ARCHIVE, OGRE, SPARK], p1: { hand: ['Test Archive'], library: ['Test Spark', 'Test Spark', 'Test Spark', 'Test Ogre'] } });
    const choosers: string[] = [];
    const s = drive(castIt(s0, 'Test Archive'), (p, g) => {
      if (p.kind === 'chooseOption') { choosers.push(p.player); return { kind: 'chooseOption', ids: [p.options[mode]!.id] }; }
      if (p.kind === 'chooseObjects') return pick(g, p, ['Test Ogre']);
      return undefined;
    });
    return { s, choosers };
  };
  it('is full', () => expect(full(ARCHIVE)).toBe(true));
  it('the opponent, not you, chooses the mode as the spell is cast; the first mode draws nothing now and three cards at the upkeep of the next turn', () => {
    const { s, choosers } = run(0);
    expect(choosers).toEqual(['p2']);
    expect(zone(s, 'hand', 'p1')).toEqual([]);
    const later = drive(advanceTo(s, 2, 'upkeep'));
    expect(later.turn.step).toBe('upkeep');
    expect(zone(later, 'hand', 'p1')).toEqual(['Test Spark', 'Test Spark', 'Test Spark']);
  });
  it('the second mode: you search your library for any card and put it into your hand; nothing is drawn later', () => {
    const { s, choosers } = run(1);
    expect(choosers).toEqual(['p2']);
    expect(zone(s, 'hand', 'p1')).toEqual(['Test Ogre']);
    const later = drive(advanceTo(s, 2, 'upkeep'));
    expect(zone(later, 'hand', 'p1')).toEqual(['Test Ogre']);
  });
});

describe('CR 701.24a, 701.20a, 303.4f: "Shuffle all permanents you own into your library, then reveal that many cards from the top of your library. Put all non-Aura permanent cards revealed this way onto the battlefield, then do the same for Aura cards, then put the rest on the bottom of your library in a random order."', () => {
  const GLIMPSE = card('Test Glimpse', 'Sorcery', 'Shuffle all permanents you own into your library, then reveal that many cards from the top of your library. Put all non-Aura permanent cards revealed this way onto the battlefield, then do the same for Aura cards, then put the rest on the bottom of your library in a random order.');
  const WARD = card('Test Ward', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.', undefined, '{W}');
  const run = (seed: string, mine: string[]): GameState =>
    drive(castIt(scenario([], { seed, defs: [GLIMPSE, WARD, BEAR, OGRE, IMP, TRINKET, SPARK], p1: { hand: ['Test Glimpse'], battlefield: mine, library: ['Test Ward', 'Test Ward', 'Test Ward', 'Test Ward', 'Test Ward', 'Test Ward', 'Test Spark', 'Test Spark', 'Test Spark', 'Test Spark'] }, p2: { battlefield: ['Test Ogre'] } }), 'Test Glimpse'),
      (p) => (p.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: p.options.slice(0, Math.max(1, p.min)) } : undefined));
  it('is full', () => expect(full(GLIMPSE)).toBe(true));
  it('four permanents shuffled in, four cards revealed: the permanent cards among them enter, Auras attached to a creature, the others go to the bottom; nothing is lost', () => {
    let entered = 0;
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const s = run(seed, ['Test Bear', 'Test Ogre', 'Test Imp', 'Test Trinket']);
      const mine = s.zones.battlefield.filter((id) => s.objects[id]!.owner === 'p1');
      const lib = s.zones.library['p1']!;
      expect(mine.length).toBeLessThanOrEqual(4);
      expect(mine.length + lib.length + s.zones.graveyard['p1']!.length, seed).toBe(4 + 30 + 1); // four permanents, thirty library cards, the spell
      expect(s.zones.graveyard['p1']!.map((id) => defOf(s, id)), seed).toEqual(['Test Glimpse']);
      for (const id of mine) if (defOf(s, id) === 'Test Ward') expect(s.objects[s.objects[id]!.attachedTo as ObjectId]?.zone, seed).toBe('battlefield');
      // the revealed cards that did not enter are the bottom cards of the library, none of them a land, creature or artifact card
      for (const id of lib.slice(lib.length - (4 - mine.length))) expect(['Test Spark', 'Test Ward'], seed).toContain(defOf(s, id));
      expect(controllerOf(s, 'Test Ogre').filter((c) => c === 'p2')).toEqual(['p2']); // the opponent's permanent stays
      entered += mine.length;
    }
    expect(entered).toBeGreaterThan(6);
  });
  it('no permanent of yours: no card is revealed and nothing enters', () => {
    const s = run('a', []);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.owner === 'p1')).toEqual([]);
    expect(s.zones.library['p1']!.length).toBe(30);
  });
});

describe('CR 701.23a, 305.6, 701.20e: "Search your library for up to two land cards that each have a basic land type, put them onto the battlefield tapped, then shuffle. Look at the top X cards of your library, where X is the number of basic land types among lands you control. Put up to one of them on top of your library and the rest on the bottom of your library in a random order."', () => {
  const SURVEY = card('Test Survey', 'Sorcery', 'Search your library for up to two land cards that each have a basic land type, put them onto the battlefield tapped, then shuffle. Look at the top X cards of your library, where X is the number of basic land types among lands you control. Put up to one of them on top of your library and the rest on the bottom of your library in a random order.');
  const GROVE = card('Test Grove', 'Land — Forest Swamp', '');
  const TOWER = card('Test Tower', 'Land', '{T}: Add {C}.');
  const run = (lands: string[], keep: boolean): { s: GameState; searched: string[]; looked: number[]; kept: string[] } => {
    const s0 = scenario(['Forest', 'Island', 'Mountain'], { defs: [SURVEY, GROVE, TOWER, SPARK, BEAR], p1: { hand: ['Test Survey'], battlefield: ['Forest', 'Island'], library: ['Test Tower', 'Test Grove', 'Mountain', 'Test Spark', 'Test Bear'] } });
    let searched: string[] = [];
    const looked: number[] = [];
    const kept: string[] = [];
    let n = 0;
    const s = drive(castIt(s0, 'Test Survey'), (p, g) => {
      if (p.kind !== 'chooseObjects') return undefined;
      if (n++ === 0) { searched = [...new Set(optionNames(g, p))]; return pick(g, p, lands); }
      looked.push(p.options.length);
      if (keep) kept.push(defOf(g, p.options[0]!));
      return { kind: 'chooseObjects', ids: keep ? p.options.slice(0, 1) : [] };
    });
    return { s, searched, looked, kept };
  };
  it('is full', () => expect(full(SURVEY)).toBe(true));
  it('only land cards with a basic land type are offered (basic or not); two enter tapped; then you look at as many cards as you have basic land types and may keep one on top', () => {
    const { s, searched, looked, kept } = run(['Test Grove', 'Mountain'], true);
    expect(searched).toEqual(['Mountain', 'Plains', 'Test Grove']); // not the Tower, the instant or the creature
    const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
    expect(mine.filter((id) => ['Test Grove', 'Mountain'].includes(defOf(s, id))).every((id) => s.objects[id]!.tapped)).toBe(true);
    expect(mine.length).toBe(4);
    expect(looked).toEqual([4]); // Forest, Island, Mountain and the Swamp of the Grove (its Forest is counted once)
    expect(defOf(s, s.zones.library['p1']![0]!)).toBe(kept[0]);
  });
  it('finding nothing: X is the two types you had; keeping none puts both on the bottom', () => {
    const { s, looked } = run([], false);
    expect(looked).toEqual([2]);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1').length).toBe(2);
    expect(s.zones.library['p1']!.length).toBe(25);
  });
});

describe('CR 701.20e, 608.2d, 205.3m: "Enchant creature / At the beginning of your upkeep, you may look at the top five cards of your library. If you do, you may put a creature card that shares a creature type with enchanted creature from among them onto the battlefield, then you put the rest of those cards on the bottom of your library in any order."', () => {
  const CALL = card('Test Call', 'Enchantment — Aura', 'Enchant creature\nAt the beginning of your upkeep, you may look at the top five cards of your library. If you do, you may put a creature card that shares a creature type with enchanted creature from among them onto the battlefield, then you put the rest of those cards on the bottom of your library in any order.');
  const CUB = card('Test Cub', 'Creature — Bear Scout', '', ['1', '1'], '{G}');
  const run = (host: string, look: boolean, take: string[]): { s: GameState; offered: string[][] } => {
    const s0 = scenario([], { defs: [CALL, CUB, BEAR, OGRE, IMP, SPARK], p1: { hand: ['Test Call'], battlefield: [host], library: ['Test Cub', 'Test Ogre', 'Test Spark', 'Test Cub', 'Test Imp', 'Test Cub'] } });
    const target: TargetChoice = { kind: 'object', id: find(s0, host, 'battlefield', 'p1') } as TargetChoice;
    const s1 = advanceTo(drive(answer(castIt(s0, 'Test Call'), { kind: 'chooseTargets', targets: [target] })), 3, 'upkeep');
    const offered: string[][] = [];
    const s = drive(s1, (p, g) => {
      if (p.kind === 'yesNo') return { kind: 'yesNo', yes: look };
      if (p.kind === 'chooseObjects') { offered.push(optionNames(g, p)); return pick(g, p, take); }
      return undefined;
    });
    return { s, offered };
  };
  it('is full', () => expect(full(CALL)).toBe(true));
  it('on a Bear: only the creature cards among the top five that share a creature type with it are offered; one enters, the other four go to the bottom', () => {
    const { s, offered } = run('Test Bear', true, ['Test Cub']);
    expect(offered[0]).toEqual(['Test Cub', 'Test Cub']); // not the Ogre, the Imp or the instant; not the sixth card
    expect(field(s, 'p1')).toEqual(['Test Bear', 'Test Call', 'Test Cub']);
    expect(s.zones.library['p1']!.slice(-4).map((id) => defOf(s, id)).sort()).toEqual(['Test Cub', 'Test Imp', 'Test Ogre', 'Test Spark']);
  });
  it('declining to look: nothing moves; on an Ogre: only the Ogre card is offered and taking none is allowed', () => {
    const no = run('Test Bear', false, []);
    expect(no.offered).toEqual([]);
    expect(defOf(no.s, no.s.zones.library['p1']![0]!)).toBe('Test Cub');
    const ogre = run('Test Ogre', true, []);
    expect(ogre.offered[0]).toEqual(['Test Ogre']);
    expect(field(ogre.s, 'p1')).toEqual(['Test Call', 'Test Ogre']);
  });
});

describe('CR 701.12a, 701.12b, 202.3: "You and target player exchange control of the creature you each control with the greatest mana value. Then exchange control of artifacts the same way. If two or more permanents a player controls are tied for greatest, their controller chooses one of them."', () => {
  const SWAP = card('Test Swap', 'Sorcery', 'You and target player exchange control of the creature you each control with the greatest mana value. Then exchange control of artifacts the same way. If two or more permanents a player controls are tied for greatest, their controller chooses one of them.');
  const ENGINE = card('Test Engine', 'Artifact', '', undefined, '{5}');
  const BRUTE = card('Test Brute', 'Creature — Ogre', '', ['5', '3'], '{2}{R}{R}');
  const run = (mine: string[], theirs: string[], choose: Record<string, string> = {}): { s: GameState; offered: Record<string, string[]> } => {
    const s0 = scenario([], { defs: [SWAP, ENGINE, BRUTE, BEAR, OGRE, GIANT, IMP, TRINKET], p1: { hand: ['Test Swap'], battlefield: mine }, p2: { battlefield: theirs } });
    const offered: Record<string, string[]> = {};
    const s = drive(answer(castIt(s0, 'Test Swap'), { kind: 'chooseTargets', targets: [P2] }), (p, g) => {
      if (p.kind !== 'chooseObjects') return undefined;
      offered[p.player] = optionNames(g, p);
      return pick(g, p, [choose[p.player]!]);
    });
    return { s, offered };
  };
  it('is full', () => expect(full(SWAP)).toBe(true));
  it('your greatest creature and theirs change controllers, then the greatest artifacts; lesser permanents stay', () => {
    const { s } = run(['Test Bear', 'Test Imp', 'Test Trinket'], ['Test Giant', 'Test Ogre', 'Test Engine']);
    expect(field(s, 'p1')).toEqual(['Test Engine', 'Test Giant', 'Test Imp']);
    expect(field(s, 'p2')).toEqual(['Test Bear', 'Test Ogre', 'Test Trinket']);
  });
  it('a tie is chosen by the player who controls the tied permanents; a player with no artifact: no artifact changes controller (CR 701.12b)', () => {
    const { s, offered } = run(['Test Bear', 'Test Trinket'], ['Test Ogre', 'Test Brute'], { p2: 'Test Brute' });
    expect(offered['p2']).toEqual(['Test Brute', 'Test Ogre']);
    expect(field(s, 'p1')).toEqual(['Test Brute', 'Test Trinket']);
    expect(field(s, 'p2')).toEqual(['Test Bear', 'Test Ogre']);
  });
});

describe('CR 701.20a, 613.4b, 608.2h: "At the beginning of your upkeep, reveal cards from the top of your library until you reveal a creature card. Until your next turn, this creature\'s base power becomes twice that card\'s power and its base toughness becomes twice that card\'s toughness. Put the revealed cards on the bottom of your library in a random order."', () => {
  const FLARE = card('Test Flare', 'Creature — Elemental', "At the beginning of your upkeep, reveal cards from the top of your library until you reveal a creature card. Until your next turn, this creature's base power becomes twice that card's power and its base toughness becomes twice that card's toughness. Put the revealed cards on the bottom of your library in a random order.", ['1', '1'], '{2}');
  const run = (library: string[]): GameState => drive(advanceTo(scenario([], { defs: [FLARE, OGRE, SPARK, BRUTE5], p1: { battlefield: ['Test Flare'], library } }), 3, 'upkeep'));
  it('is full', () => expect(full(FLARE)).toBe(true));
  it('the first creature card revealed is a 5/3: base 10/6 through the opponent\'s turn, the revealed cards on the bottom; it ends at your next turn (and is set again by the next trigger)', () => {
    const s = run(['Test Spark', 'Test Brute', 'Test Spark', 'Test Ogre']);
    const flare = find(s, 'Test Flare', 'battlefield', 'p1');
    expect(pt(s, flare)).toBe('10/6');
    expect(s.zones.library['p1']!.slice(-2).map((id) => defOf(s, id)).sort()).toEqual(['Test Brute', 'Test Spark']);
    const theirs = advanceTo(s, 4, 'main1');
    expect(pt(theirs, flare)).toBe('10/6'); // locked in: the card is no longer looked at (CR 608.2h)
    const next = advanceTo(theirs, 5, 'upkeep');
    expect(pt(next, flare)).toBe('1/1'); // "until your next turn" has ended; the new trigger is still on the stack
  });
  it('no creature card in the library: every card is revealed and put back, the size does not change', () => {
    const s = run(['Test Spark']);
    expect(pt(s, find(s, 'Test Flare', 'battlefield', 'p1'))).toBe('1/1');
    expect(s.zones.library['p1']!.length).toBe(21);
  });
});
const BRUTE5 = card('Test Brute', 'Creature — Ogre', '', ['5', '3'], '{2}{R}{R}');
