/**
 * edh-f-26 (Commander group F, round edh-f-26): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25
 * (cited from memory: unverified).
 *
 *   CR 701.23a, 701.20a, 202.3, 608.2c   "Search your library for an instant card with mana value 3, reveal it, and put it into your hand. Then repeat this process for instant cards
 *                                         with mana values 2 and 1. Then shuffle." (Firemind's Foresight)
 *   CR 701.9a, 121.1, 608.2c, 608.2d     "Discard all the cards in your hand, then draw that many cards. You may choose an artifact or creature card with mana value 1 you discarded
 *                                         this way, then do the same for artifact or creature cards with mana values 2 and 3. Return those cards to the battlefield." (Queen Kayla)
 *   CR 702.33d, 608.2d, 702.26a          "Choose up to X creatures and/or planeswalkers you control, where X is the number of times this spell was kicked. Those permanents phase
 *                                         out." (Temporal Firestorm)
 *   CR 701.20e, 702.51a, 202.3           "Look at the top six cards of your library. You may reveal up to two creature cards with mana value X or less from among them, where X is
 *                                         the number of creatures that convoked this creature. Put the revealed cards into your hand, then shuffle." (Knight-Errant of Eos)
 *   CR 202.3, 608.2d, 101.4, 701.9a      "Each opponent returns a nonland permanent they control with the greatest mana value among permanents they control to its owner's hand, then
 *                                         discards a card." (Dispersal)
 *   CR 202.3, 118.12, 701.21a, 101.4     "Each player sacrifices the creature they control with the greatest mana value unless they pay that creature's mana cost. If two or more
 *                                         creatures a player controls are tied for greatest, that player chooses one." (Tariff)
 *   CR 406.1, 608.2c, 111.1              "Exile the top card of your library. Exile the top card of your library. Exile the top card of your library. If the last card exiled isn't a
 *                                         land card, repeat this process. Create a 1/1 red Warrior creature token for each nonland card exiled this way." (Rally the Horde)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { activatedAbilities } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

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
const LOG = process.env['EDHF26_LOG'] === '1';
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

describe('CR 701.23a, 608.2c: "Search your library for an instant card with mana value 3, reveal it, and put it into your hand. Then repeat this process for instant cards with mana values 2 and 1. Then shuffle."', () => {
  const VISION = card('Test Vision', 'Sorcery', 'Search your library for an instant card with mana value 3, reveal it, and put it into your hand. Then repeat this process for instant cards with mana values 2 and 1. Then shuffle.');
  const run = (library: string[]): { s: GameState; offered: string[][] } => {
    const s0 = scenario([], { defs: [VISION, SPARK, JOLT, BLAST, RITE, CHANT, BEAR], p1: { hand: ['Test Vision'], library } });
    const offered: string[][] = [];
    const s = drive(castIt(s0, 'Test Vision'), (p, g) => {
      if (p.kind !== 'chooseObjects') return undefined;
      offered.push(optionNames(g, p));
      return { kind: 'chooseObjects', ids: p.options.slice(0, 1) };
    });
    return { s, offered };
  };
  it('is full', () => expect(full(VISION)).toBe(true));
  it('three searches, each offering only instant cards of its mana value: 3, then 2, then 1', () => {
    const { s, offered } = run(['Test Rite', 'Test Spark', 'Test Bear', 'Test Blast', 'Test Jolt', 'Test Chant', 'Test Spark']);
    expect(offered).toEqual([['Test Blast'], ['Test Jolt'], ['Test Spark', 'Test Spark']]);
    expect(zone(s, 'hand', 'p1')).toEqual(['Test Blast', 'Test Jolt', 'Test Spark']);
    expect(zone(s, 'library', 'p1')).toEqual(['Test Bear', 'Test Chant', 'Test Rite', 'Test Spark']);
  });
  it('no instant card with mana value 2: the other two searches still find theirs; a sorcery with the right mana value is never offered', () => {
    const { s, offered } = run(['Test Rite', 'Test Spark', 'Test Blast', 'Test Chant']);
    expect(offered.flat()).not.toContain('Test Rite');
    expect(offered.flat()).not.toContain('Test Chant');
    expect(zone(s, 'hand', 'p1')).toEqual(['Test Blast', 'Test Spark']);
  });
});

describe('CR 701.9a, 121.1, 608.2c, 608.2d: "{T}: Discard all the cards in your hand, then draw that many cards. You may choose an artifact or creature card with mana value 1 you discarded this way, then do the same for artifact or creature cards with mana values 2 and 3. Return those cards to the battlefield."', () => {
  const QUEEN = card('Test Queen', 'Artifact', '{T}: Discard all the cards in your hand, then draw that many cards. You may choose an artifact or creature card with mana value 1 you discarded this way, then do the same for artifact or creature cards with mana values 2 and 3. Return those cards to the battlefield.');
  const WOLF = card('Test Wolf', 'Creature — Wolf', '', ['3', '3'], '{2}{G}');
  const run = (choose: (offered: string[]) => string[]): { s: GameState; offered: string[][] } => {
    const s0 = scenario([], { defs: [QUEEN, BEAR, OGRE, IMP, TRINKET, CHANT, WOLF], p1: { battlefield: ['Test Queen'], hand: ['Test Imp', 'Test Trinket', 'Test Bear', 'Test Wolf', 'Test Ogre', 'Test Chant'], graveyard: ['Test Imp'] } });
    const offered: string[][] = [];
    const q = find(s0, 'Test Queen', 'battlefield', 'p1');
    const s = drive(act(s0, { type: 'activate', player: 'p1', source: q, ability: activatedAbilities(s0, s0.objects[q]!)[0]!.key }), (p, g) => {
      if (p.kind !== 'chooseObjects') return undefined;
      offered.push(optionNames(g, p));
      return pick(g, p, choose(optionNames(g, p)));
    });
    return { s, offered };
  };
  it('is full', () => expect(full(QUEEN)).toBe(true));
  it('six cards discarded, six drawn; one card may be chosen for each of 1, 2 and 3 among the artifact and creature cards discarded this way, and those return together', () => {
    const { s, offered } = run((o) => o.slice(0, 1));
    // the Imp that was already in the graveyard, the sorcery with mana value 1 and the creature with mana value 4 are never offered
    expect(offered).toEqual([['Test Imp', 'Test Trinket'], ['Test Bear'], ['Test Wolf']]);
    expect(field(s, 'p1')).toEqual(['Test Bear', 'Test Imp', 'Test Queen', 'Test Wolf']);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Chant', 'Test Imp', 'Test Ogre', 'Test Trinket']);
    expect(s.zones.hand['p1']!.length).toBe(6);
  });
  it('choosing nothing: every discarded card stays in the graveyard', () => {
    const { s } = run(() => []);
    expect(field(s, 'p1')).toEqual(['Test Queen']);
    expect(zone(s, 'graveyard', 'p1').length).toBe(7);
    expect(s.zones.hand['p1']!.length).toBe(6);
  });
});

describe('CR 702.33d, 608.2d, 702.26a: "Kicker {1}{W} and/or {1}{U} / Choose up to X creatures and/or planeswalkers you control, where X is the number of times this spell was kicked. Those permanents phase out. ~ deals 5 damage to each creature and each planeswalker."', () => {
  const STORM = card('Test Firestorm', 'Sorcery', 'Kicker {1}{W} and/or {1}{U}\nChoose up to X creatures and/or planeswalkers you control, where X is the number of times this spell was kicked. Those permanents phase out. Test Firestorm deals 5 damage to each creature and each planeswalker.');
  const run = (kicks: boolean[], choose: string[]): { s: GameState; max: number[]; offered: string[][] } => {
    const s0 = scenario(['Island'], { defs: [STORM, BEAR, OGRE, IMP], p1: { hand: ['Test Firestorm'], battlefield: ['Plains', 'Plains', 'Island', 'Island', 'Test Bear', 'Test Ogre'] }, p2: { battlefield: ['Test Imp'] } });
    const left = [...kicks];
    const max: number[] = [];
    const offered: string[][] = [];
    const s = drive(castIt(s0, 'Test Firestorm'), (p, g) => {
      if (p.kind === 'yesNo') return { kind: 'yesNo', yes: left.shift() ?? false };
      if (p.kind === 'chooseOption') return { kind: 'chooseOption', ids: p.options.filter((_, k) => kicks[k] === true).map((o) => o.id) };
      if (p.kind !== 'chooseObjects' || g.zones.stack.length === 0 || /pay/i.test((p as { prompt?: string }).prompt ?? '')) return undefined;
      max.push(p.max);
      offered.push(optionNames(g, p));
      return pick(g, p, choose);
    });
    return { s, max, offered };
  };
  const phased = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.phasedOut).map((id) => defOf(s, id)).sort();
  it('is full', () => expect(full(STORM)).toBe(true));
  it('kicked once: up to one of your creatures phases out and is dealt no damage; every other creature is dealt 5', () => {
    const { s, max, offered } = run([true, false], ['Test Ogre']);
    expect(max).toEqual([1]);
    expect(offered).toEqual([['Test Bear', 'Test Ogre']]); // never the opponent's creature
    expect(phased(s)).toEqual(['Test Ogre']);
    expect(zone(s, 'graveyard', 'p1')).toContain('Test Bear');
    expect(zone(s, 'graveyard', 'p2')).toContain('Test Imp');
  });
  it('kicked twice: up to two; not kicked: nothing can be chosen and every creature is dealt 5', () => {
    const twice = run([true, true], ['Test Ogre', 'Test Bear']);
    expect(twice.max).toEqual([2]);
    expect(phased(twice.s)).toEqual(['Test Bear', 'Test Ogre']);
    const none = run([false, false], []);
    expect(none.max.every((m) => m === 0)).toBe(true);
    expect(phased(none.s)).toEqual([]);
    expect(zone(none.s, 'graveyard', 'p1').filter((n) => n !== 'Test Firestorm')).toEqual(['Test Bear', 'Test Ogre']);
  });
});

describe('CR 701.20e, 702.51a, 202.3: "Convoke / When this creature enters, look at the top six cards of your library. You may reveal up to two creature cards with mana value X or less from among them, where X is the number of creatures that convoked this creature. Put the revealed cards into your hand, then shuffle."', () => {
  const ERRANT = card('Test Errant', 'Creature — Knight', 'Convoke\nWhen this creature enters, look at the top six cards of your library. You may reveal up to two creature cards with mana value X or less from among them, where X is the number of creatures that convoked this creature. Put the revealed cards into your hand, then shuffle.', ['4', '4'], '{4}');
  const SQUIRE = card('Test Squire', 'Creature — Soldier', '', ['1', '1'], '{0}');
  const run = (convokers: number, choose: string[]): { s: GameState; offered: string[][]; max: number[] } => {
    const s0 = scenario([], { defs: [ERRANT, SQUIRE, BEAR, OGRE, IMP, TRINKET, GIANT], p1: { hand: ['Test Errant'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Test Squire', 'Test Squire'], library: ['Test Imp', 'Test Trinket', 'Test Bear', 'Test Ogre', 'Test Bear', 'Test Imp', 'Test Giant'] } });
    const squires = s0.zones.battlefield.filter((id) => defOf(s0, id) === 'Test Squire').slice(0, convokers);
    const offered: string[][] = [];
    const max: number[] = [];
    let convoked = false;
    const s = drive(castIt(s0, 'Test Errant'), (p, g) => {
      if (p.kind !== 'chooseObjects') return undefined;
      if (!convoked && /pay part of/.test((p as { prompt?: string }).prompt ?? '')) { convoked = true; return { kind: 'chooseObjects', ids: squires }; }
      offered.push(optionNames(g, p));
      max.push(p.max);
      return pick(g, p, choose);
    });
    return { s, offered, max };
  };
  it('is full', () => expect(full(ERRANT)).toBe(true));
  it('convoked by two creatures: only the creature cards with mana value 2 or less among the top six are offered, up to two of them go to your hand', () => {
    const { s, offered, max } = run(2, ['Test Bear', 'Test Imp']);
    expect(offered).toEqual([['Test Bear', 'Test Bear', 'Test Imp', 'Test Imp']]); // not the artifact, not the Ogre (4), not the seventh card
    expect(max).toEqual([2]);
    expect(zone(s, 'hand', 'p1')).toEqual(['Test Bear', 'Test Imp']);
    expect(zone(s, 'library', 'p1')).toEqual(['Test Bear', 'Test Giant', 'Test Imp', 'Test Ogre', 'Test Trinket']);
  });
  it('convoked by one creature: mana value 1 or less; revealing nothing is allowed; convoked by none: no creature card qualifies', () => {
    const one = run(1, []);
    expect(one.offered).toEqual([['Test Imp', 'Test Imp']]);
    expect(zone(one.s, 'hand', 'p1')).toEqual([]);
    const none = run(0, []);
    expect(none.offered.flat()).toEqual([]);
    expect(zone(none.s, 'hand', 'p1')).toEqual([]);
  });
});

describe('CR 202.3, 608.2d, 101.4, 701.9a: "Each opponent returns a nonland permanent they control with the greatest mana value among permanents they control to its owner\'s hand, then discards a card."', () => {
  const SCATTER = card('Test Scatter', 'Instant', "Each opponent returns a nonland permanent they control with the greatest mana value among permanents they control to its owner's hand, then discards a card.");
  const run = (theirs: string[], theirHand: string[], choose: string): { s: GameState; offered: string[][] } => {
    const s0 = scenario([], { defs: [SCATTER, BEAR, OGRE, IMP, SHRINE, GIANT], p1: { hand: ['Test Scatter'], battlefield: ['Test Giant'] }, p2: { battlefield: theirs, hand: theirHand } });
    const offered: string[][] = [];
    const s = drive(castIt(s0, 'Test Scatter'), (p, g) => {
      if (p.kind !== 'chooseObjects' || p.player !== 'p2' || g.zones.hand['p2']!.some((id) => p.options.includes(id))) return undefined;
      offered.push(optionNames(g, p));
      return pick(g, p, [choose]);
    });
    return { s, offered };
  };
  it('is full', () => expect(full(SCATTER)).toBe(true));
  it('the opponent chooses among their nonland permanents tied for the greatest mana value; it returns to hand, then they discard a card; your permanents are untouched', () => {
    const { s, offered } = run(['Plains', 'Test Bear', 'Test Ogre', 'Test Shrine'], [], 'Test Shrine');
    expect(offered).toEqual([['Test Ogre', 'Test Shrine']]);
    expect(field(s, 'p2')).toEqual(['Plains', 'Test Bear', 'Test Ogre']);
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test Shrine']); // the only card in their hand afterwards is discarded
    expect(field(s, 'p1')).toEqual(['Test Giant']);
  });
  it('only lands: nothing returns and they still discard; one nonland permanent below a land in no way: a permanent with mana value 0 among lands is the greatest', () => {
    const lands = run(['Plains', 'Plains'], ['Test Imp'], '');
    expect(lands.offered).toEqual([]);
    expect(field(lands.s, 'p2')).toEqual(['Plains', 'Plains']);
    expect(zone(lands.s, 'graveyard', 'p2')).toEqual(['Test Imp']);
    const lower = run(['Plains', 'Test Bear'], ['Test Imp', 'Test Imp'], 'Test Bear');
    expect(field(lower.s, 'p2')).toEqual(['Plains']);
    expect(s2(lower.s)).toBe(2); // the Bear came back, one of three cards was discarded
  });
});
const s2 = (s: GameState): number => s.zones.hand['p2']!.length;

describe('CR 202.3, 118.12, 701.21a, 101.4: "Each player sacrifices the creature they control with the greatest mana value unless they pay that creature\'s mana cost. If two or more creatures a player controls are tied for greatest, that player chooses one."', () => {
  const LEVY = card('Test Levy', 'Sorcery', "Each player sacrifices the creature they control with the greatest mana value unless they pay that creature's mana cost. If two or more creatures a player controls are tied for greatest, that player chooses one.");
  const BRUTE = card('Test Brute', 'Creature — Ogre', '', ['5', '3'], '{2}{R}{R}');
  const run = (mine: string[], theirs: string[], pays: Record<string, boolean>, choose: Record<string, string> = {}): { s: GameState; offered: Record<string, string[]>; asked: string[] } => {
    const s0 = scenario(['Mountain'], { defs: [LEVY, BEAR, OGRE, IMP, BRUTE], p1: { hand: ['Test Levy'], battlefield: mine }, p2: { battlefield: theirs } });
    const offered: Record<string, string[]> = {};
    const asked: string[] = [];
    const s = drive(castIt(s0, 'Test Levy'), (p, g) => {
      if (p.kind === 'chooseObjects' && !/pay/i.test((p as { prompt?: string }).prompt ?? '')) { offered[p.player] = optionNames(g, p); return pick(g, p, [choose[p.player]!]); }
      if (p.kind === 'yesNo') { asked.push(p.player); return { kind: 'yesNo', yes: pays[p.player] ?? false }; }
      return undefined;
    });
    return { s, offered, asked };
  };
  const MOUNTAINS = ['Mountain', 'Mountain', 'Mountain', 'Mountain'];
  it('is full', () => expect(full(LEVY)).toBe(true));
  it('you pay {3}{R} for your Ogre and keep it; the opponent does not pay and sacrifices theirs; lesser creatures are untouched', () => {
    const { s, asked } = run([...MOUNTAINS, 'Test Ogre', 'Test Bear'], ['Test Ogre', 'Test Imp'], { p1: true, p2: false });
    expect(asked).toEqual(['p1']); // the opponent has no mana: a cost that cannot be paid is not offered (CR 118.3)
    expect(field(s, 'p1')).toEqual([...MOUNTAINS, 'Test Bear', 'Test Ogre']);
    expect(s.zones.battlefield.filter((id) => defOf(s, id) === 'Mountain' && s.objects[id]!.tapped).length).toBe(4);
    expect(field(s, 'p2')).toEqual(['Test Imp']);
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test Ogre']);
  });
  it('declining with the mana available: sacrificed; a tie is chosen by its controller; a player with no creature does nothing', () => {
    const { s, offered } = run([...MOUNTAINS, 'Test Ogre', 'Test Brute', 'Test Bear'], [], { p1: false }, { p1: 'Test Brute' });
    expect(offered['p1']).toEqual(['Test Brute', 'Test Ogre']);
    expect(offered['p2']).toBeUndefined();
    expect(field(s, 'p1')).toEqual([...MOUNTAINS, 'Test Bear', 'Test Ogre']);
    expect(zone(s, 'graveyard', 'p1')).toContain('Test Brute');
  });
});

describe('CR 406.1, 608.2c, 111.1: "Exile the top card of your library. Exile the top card of your library. Exile the top card of your library. If the last card exiled isn\'t a land card, repeat this process. Create a 1/1 red Warrior creature token for each nonland card exiled this way."', () => {
  const RALLY = card('Test Rally', 'Sorcery', "Exile the top card of your library. Exile the top card of your library. Exile the top card of your library. If the last card exiled isn't a land card, repeat this process. Create a 1/1 red Warrior creature token for each nonland card exiled this way.");
  const run = (library: string[]): GameState => drive(castIt(scenario(['Mountain'], { defs: [RALLY, BEAR, OGRE, IMP], p1: { hand: ['Test Rally'], library } }), 'Test Rally'));
  const warriors = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1').length;
  it('is full', () => expect(full(RALLY)).toBe(true));
  it('the third card is not a land: three more are exiled; the sixth is a land: it stops; one Warrior for each nonland card of both runs', () => {
    const s = run(['Test Bear', 'Mountain', 'Test Ogre', 'Test Imp', 'Test Bear', 'Mountain', 'Test Ogre', 'Test Imp']);
    expect(exiled(s)).toEqual(['Mountain', 'Mountain', 'Test Bear', 'Test Bear', 'Test Imp', 'Test Ogre']);
    expect(warriors(s)).toBe(4);
    expect(zone(s, 'library', 'p1')).toEqual(['Test Imp', 'Test Ogre']);
  });
  it('the third card is a land: one run only, lands among the three make no Warrior; three lands make none', () => {
    const s = run(['Test Bear', 'Mountain', 'Mountain', 'Test Imp']);
    expect(exiled(s)).toEqual(['Mountain', 'Mountain', 'Test Bear']);
    expect(warriors(s)).toBe(1);
    const lands = run(['Mountain', 'Mountain', 'Mountain', 'Test Imp']);
    expect(warriors(lands)).toBe(0);
    expect(exiled(lands).length).toBe(3);
  });
});
