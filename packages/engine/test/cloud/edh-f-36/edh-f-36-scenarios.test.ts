/**
 * edh-f-36 (Commander group F, round edh-f-36): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25
 * (cited from memory: unverified).
 *
 *   CR 701.20a, 202.3, 608.2d, 608.2h   "Reveal the top eight cards of your library. Put up to two noncreature artifact cards with total mana value less than or equal to the
 *                                        sacrificed artifact's mana value from among them onto the battlefield and the rest on the bottom of your library in a random order."
 *                                        (Smelting Vat)
 *   CR 701.20a, 122.1, 205.1b, 611.2a   "Reveal the top card of your library. If it's an artifact, creature, or land card, you may put it onto the battlefield with a manifestation
 *                                        counter on it. That permanent is an enchantment in addition to its other types." (Arbiter of the Ideal)
 *   CR 701.21a, 608.2c, 701.20a         "Target permanent's controller sacrifices it. If the player does, they reveal cards from the top of their library until they reveal a
 *                                        permanent card that shares a card type with the sacrificed permanent, put that card onto the battlefield, then shuffle." (Reweave)
 *   CR 701.24a, 111.7, 701.20a, 101.4   "Each player shuffles all creatures they own into their library. Each player who shuffled a nontoken creature into their library this way
 *                                        reveals cards from the top of their library until they reveal a creature card, then puts that card onto the battlefield and the rest on
 *                                        the bottom of their library in a random order." (Collision of Realms)
 *   CR 701.8a, 107.3a, 608.2c, 406.1    "Destroy X target artifacts and/or creatures. For each permanent destroyed this way, its controller reveals cards from the top of their
 *                                        library until an artifact or creature card is revealed and exiles that card. Those players put the exiled cards onto the battlefield,
 *                                        then shuffle." (Indomitable Creativity)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { activatedAbilities, getChars } from '../../../src/index';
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
const LOG = process.env['EDHF36_LOG'] === '1';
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


const ENGINE = card('Test Engine', 'Artifact', '', undefined, '{5}');
const LAMP = card('Test Lamp', 'Artifact', '', undefined, '{3}');
const ORB = card('Test Orb', 'Artifact', '', undefined, '{4}');
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', ['2', '2'], '{2}');
const activate = (s: GameState, name: string): GameState => { const id = find(s, name, 'battlefield', 'p1'); return act(s, { type: 'activate', player: 'p1', source: id, ability: activatedAbilities(s, s.objects[id]!)[0]!.key }); };
const target = (s: GameState, name: string, p: string): TargetChoice => ({ kind: 'object', id: find(s, name, 'battlefield', p) } as TargetChoice);

describe('CR 701.20a, 202.3, 608.2d, 608.2h: "{T}, Sacrifice another artifact: Reveal the top five cards of your library. Put up to two noncreature artifact cards with total mana value less than or equal to the sacrificed artifact\'s mana value from among them onto the battlefield and the rest on the bottom of your library in a random order."', () => {
  const VAT = card('Test Vat', 'Artifact', "{T}, Sacrifice another artifact: Reveal the top five cards of your library. Put up to two noncreature artifact cards with total mana value less than or equal to the sacrificed artifact's mana value from among them onto the battlefield and the rest on the bottom of your library in a random order.");
  const run = (sacrifice: string, take: string[]): { s: GameState; offered: string[] } => {
    const s0 = scenario([], { defs: [VAT, ENGINE, LAMP, ORB, GOLEM, TRINKET, SPARK], p1: { battlefield: ['Test Vat', 'Test Engine', 'Test Trinket'], library: ['Test Trinket', 'Test Lamp', 'Test Golem', 'Test Spark', 'Test Orb', 'Test Lamp'] } });
    let offered: string[] = [];
    let paid = false;
    const s = drive(activate(s0, 'Test Vat'), (p, g) => {
      if (p.kind !== 'chooseObjects') return undefined;
      if (!paid) { paid = true; return pick(g, p, [sacrifice]); }
      offered = optionNames(g, p);
      return pick(g, p, take);
    });
    return { s, offered };
  };
  it('is full', () => expect(full(VAT)).toBe(true));
  it('sacrificing a 5: only the noncreature artifact cards among the top five are offered; two with total 4 enter, the other three go to the bottom', () => {
    const { s, offered } = run('Test Engine', ['Test Lamp', 'Test Trinket']);
    expect(offered).toEqual(['Test Lamp', 'Test Orb', 'Test Trinket']); // not the artifact creature, the instant or the sixth card
    expect(field(s, 'p1')).toEqual(['Test Lamp', 'Test Trinket', 'Test Trinket', 'Test Vat']);
    expect(s.zones.library['p1']!.slice(-3).map((id) => defOf(s, id)).sort()).toEqual(['Test Golem', 'Test Orb', 'Test Spark']);
    expect(defOf(s, s.zones.library['p1']![0]!)).toBe('Test Lamp'); // the sixth card is now on top
  });
  it('two cards whose total is more than the sacrificed artifact\'s mana value are refused; sacrificing a 1: a 3 alone is refused too, taking nothing is allowed', () => {
    expect(() => run('Test Engine', ['Test Lamp', 'Test Orb'])).toThrow();
    expect(() => run('Test Trinket', ['Test Lamp'])).toThrow();
    const { s } = run('Test Trinket', []);
    expect(field(s, 'p1')).toEqual(['Test Engine', 'Test Vat']);
    expect(s.zones.library['p1']!.length).toBe(26);
  });
});

describe('CR 701.20a, 122.1, 205.1b, 611.2a: "{T}: Reveal the top card of your library. If it\'s an artifact, creature, or land card, you may put it onto the battlefield with a dream counter on it. That permanent is an enchantment in addition to its other types."', () => {
  const SEER = card('Test Seer', 'Creature — Sphinx', "{T}: Reveal the top card of your library. If it's an artifact, creature, or land card, you may put it onto the battlefield with a dream counter on it. That permanent is an enchantment in addition to its other types.", ['2', '2']);
  const run = (top: string, yes: boolean): { s: GameState; asked: number } => {
    const s0 = scenario([], { defs: [SEER, BEAR, SPARK, SHRINE], p1: { battlefield: [{ name: 'Test Seer', since: 0 }], library: [top, 'Test Spark'] } });
    let asked = 0;
    const s = drive(activate(s0, 'Test Seer'), (p) => (p.kind === 'yesNo' ? (asked++, { kind: 'yesNo', yes }) : undefined));
    return { s, asked };
  };
  it('is full', () => expect(full(SEER)).toBe(true));
  it('a creature card: it enters with the counter and is an enchantment creature from then on (also after the turn ends)', () => {
    const { s, asked } = run('Test Bear', true);
    expect(asked).toBe(1);
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    expect(s.objects[bear]!.counters['dream']).toBe(1);
    expect([...getChars(s, bear)!.types].sort()).toEqual(['Creature', 'Enchantment']);
    let later = s;
    for (let i = 0; i < 60 && later.turn.number < 2; i++) later = later.pending?.kind === 'declareAttackers' ? answer(later, { kind: 'declareAttackers', attacks: [] }) : pass(later);
    expect([...getChars(later, bear)!.types].sort()).toEqual(['Creature', 'Enchantment']);
  });
  it('declining leaves the card on top; an instant or an enchantment card is not offered at all', () => {
    const no = run('Test Bear', false);
    expect(no.asked).toBe(1);
    expect(defOf(no.s, no.s.zones.library['p1']![0]!)).toBe('Test Bear');
    for (const top of ['Test Spark', 'Test Shrine']) {
      const r = run(top, true);
      expect(r.asked, top).toBe(0);
      expect(defOf(r.s, r.s.zones.library['p1']![0]!)).toBe(top);
    }
  });
});

describe('CR 701.21a, 608.2c, 701.20a: "Target permanent\'s controller sacrifices it. If the player does, they reveal cards from the top of their library until they reveal a permanent card that shares a card type with the sacrificed permanent, put that card onto the battlefield, then shuffle."', () => {
  const WEAVE = card('Test Weave', 'Instant', "Target permanent's controller sacrifices it. If the player does, they reveal cards from the top of their library until they reveal a permanent card that shares a card type with the sacrificed permanent, put that card onto the battlefield, then shuffle.");
  const run = (theirs: string, library: string[]): GameState => {
    const s0 = scenario([], { defs: [WEAVE, BEAR, OGRE, SHRINE, SPARK, GOLEM, TRINKET], p1: { hand: ['Test Weave'] }, p2: { battlefield: [theirs], library } });
    return drive(answer(castIt(s0, 'Test Weave'), { kind: 'chooseTargets', targets: [target(s0, theirs, 'p2')] }));
  };
  it('is full', () => expect(full(WEAVE)).toBe(true));
  it('the opponent sacrifices their creature and puts the first creature card of their library onto the battlefield under their control; earlier cards stay in the library', () => {
    const s = run('Test Bear', ['Test Spark', 'Test Shrine', 'Test Ogre', 'Test Bear']);
    expect(field(s, 'p2')).toEqual(['Test Ogre']);
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test Bear']);
    expect(zone(s, 'library', 'p2')).toEqual(['Test Bear', 'Test Shrine', 'Test Spark']);
    expect(field(s, 'p1')).toEqual([]);
  });
  it('an artifact creature: an artifact card or a creature card shares a type; an enchantment finds no card among cards of other types (and Plains) and nothing enters', () => {
    const golem = run('Test Golem', ['Test Shrine', 'Test Trinket', 'Test Ogre']);
    expect(field(golem, 'p2')).toEqual(['Test Trinket']);
    const shrine = run('Test Shrine', ['Test Bear', 'Test Trinket']);
    expect(field(shrine, 'p2')).toEqual([]);
    expect(shrine.zones.library['p2']!.length).toBe(22);
  });
});

describe('CR 701.24a, 111.7, 701.20a, 101.4: "Each player shuffles all creatures they own into their library. Each player who shuffled a nontoken creature into their library this way reveals cards from the top of their library until they reveal a creature card, then puts that card onto the battlefield and the rest on the bottom of their library in a random order."', () => {
  const CRASH = card('Test Crash', 'Sorcery', 'Each player shuffles all creatures they own into their library. Each player who shuffled a nontoken creature into their library this way reveals cards from the top of their library until they reveal a creature card, then puts that card onto the battlefield and the rest on the bottom of their library in a random order.');
  const HORDE = card('Test Horde', 'Sorcery', 'Create two 1/1 white Soldier creature tokens.');
  const creatures = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && getChars(s, id)!.types.includes('Creature')).map((id) => defOf(s, id)).sort();
  it('is full', () => expect(full(CRASH)).toBe(true));
  it('a player with creatures ends with exactly one creature card from their library on the battlefield; a player with none, or with only tokens, reveals nothing', () => {
    for (const seed of ['a', 'b', 'c']) {
      const s0 = scenario([], { seed, defs: [CRASH, HORDE, BEAR, OGRE, IMP, TRINKET, SPARK], p1: { hand: ['Test Crash'], battlefield: ['Test Bear', 'Test Ogre', 'Test Trinket'], library: ['Test Imp', 'Test Spark'] }, p2: { hand: [], battlefield: ['Test Trinket'] } });
      const s = drive(castIt(s0, 'Test Crash'));
      expect(creatures(s, 'p1').length, seed).toBe(1);
      expect(['Test Bear', 'Test Ogre', 'Test Imp']).toContain(creatures(s, 'p1')[0]);
      expect(field(s, 'p1').filter((n) => n === 'Test Trinket')).toEqual(['Test Trinket']);
      expect(s.zones.library['p1']!.length + 1, seed).toBe(22 + 2); // two creatures went in, one creature card came out
      expect(field(s, 'p2')).toEqual(['Test Trinket']);
      expect(s.zones.library['p2']!.length).toBe(20);
    }
    // both players reveal a creature card: the two enter together, so a creature that taps the opponent's creatures as they enter is not there yet for the other one (CR 101.4, 614.12)
    const WARDEN = card('Test Warden', 'Creature — Human', 'Creatures your opponents control enter tapped.', ['2', '2'], '{2}{W}');
    const w0 = scenario([], { defs: [CRASH, WARDEN, OGRE, SPARK], p1: { hand: ['Test Crash'], battlefield: ['Test Warden'], library: [] }, p2: { battlefield: ['Test Ogre'], library: [] } });
    const w = drive(castIt(w0, 'Test Crash'));
    expect(creatures(w, 'p1')).toEqual(['Test Warden']);
    expect(creatures(w, 'p2')).toEqual(['Test Ogre']);
    expect(w.objects[w.zones.battlefield.find((id) => defOf(w, id) === 'Test Ogre')!]!.tapped).toBe(false);
    const t0 = scenario([], { defs: [CRASH, HORDE, SPARK, BEAR], p1: { hand: ['Test Horde', 'Test Crash'], library: ['Test Spark', 'Test Bear'] } });
    const t = drive(castIt(drive(castIt(t0, 'Test Horde')), 'Test Crash'));
    expect(t.zones.battlefield.filter((id) => t.objects[id]!.controller === 'p1')).toEqual([]); // the tokens are gone and no card is revealed for them
    expect(defOf(t, t.zones.library['p1']![1]!)).toBe('Test Bear');
  });
});

describe('CR 701.8a, 107.3a, 608.2c, 406.1: "Destroy X target artifacts and/or creatures. For each permanent destroyed this way, its controller reveals cards from the top of their library until an artifact or creature card is revealed and exiles that card. Those players put the exiled cards onto the battlefield, then shuffle."', () => {
  const SPARKS = card('Test Reinvention', 'Sorcery', 'Destroy X target artifacts and/or creatures. For each permanent destroyed this way, its controller reveals cards from the top of their library until an artifact or creature card is revealed and exiles that card. Those players put the exiled cards onto the battlefield, then shuffle.', undefined, '{X}{R}');
  const WALL = card('Test Bastion', 'Artifact Creature — Wall', 'Indestructible', ['0', '4'], '{3}');
  const run = (targets: [string, string][], theirs: string[]): GameState => {
    const s0 = scenario(['Mountain'], { defs: [SPARKS, WALL, BEAR, OGRE, ENGINE, TRINKET, SPARK, SHRINE], p1: { hand: ['Test Reinvention'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Test Trinket'], library: ['Test Spark', 'Test Shrine', 'Test Bear', 'Test Ogre'] }, p2: { battlefield: theirs, library: ['Test Spark', 'Test Engine', 'Test Bear'] } });
    return drive(castIt(s0, 'Test Reinvention'), (p) => {
      if (p.kind === 'chooseNumber') return { kind: 'chooseNumber', n: targets.length };
      if (p.kind === 'chooseTargets') return { kind: 'chooseTargets', targets: targets.map(([n, who]) => target(s0, n, who)) };
      return undefined;
    });
  };
  it('is full', () => expect(full(SPARKS)).toBe(true));
  it('X is 2: your artifact and their creature are destroyed; each controller reveals until an artifact or creature card and puts it onto the battlefield', () => {
    const s = run([['Test Trinket', 'p1'], ['Test Ogre', 'p2']], ['Test Ogre']);
    expect(field(s, 'p1').filter((n) => n !== 'Mountain')).toEqual(['Test Bear']);
    expect(field(s, 'p2')).toEqual(['Test Engine']);
    expect(s.zones.exile).toEqual([]);
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test Ogre']);
    expect(zone(s, 'library', 'p1')).toEqual(['Test Ogre', 'Test Shrine', 'Test Spark']);
  });
  it('an indestructible target is not destroyed: its controller reveals nothing for it', () => {
    const s = run([['Test Bastion', 'p2']], ['Test Bastion']);
    expect(field(s, 'p2')).toEqual(['Test Bastion']);
    expect(defOf(s, s.zones.library['p2']![0]!)).toBe('Test Spark');
    expect(s.zones.library['p2']!.length).toBe(23);
  });
});
