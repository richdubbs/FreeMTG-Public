/**
 * Commander group E, round edh-e-74 (unranked pool): the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler. Alice (p1) is the active player of turn 1, Bob (p2) the opponent. Each test is named after the rule it checks, with its negative case. CR cites from the
 * Comprehensive Rules of 2026-09-25 (https://media.wizards.com/2026/downloads/MagicCompRules%2020260925.txt), checked against that text.
 *
 *   CR 111.11, 111.3, 202.3      "Create a Black Lotus token." / "Create a Lord of the Pit token." / "Create an Akroma, Angel of Wrath token." (Arzakon, Thomil, Nivea): the token has the
 *                                characteristics of the card of that name
 *   CR 107.3, 608.2h, 608.2d     "..., where X is a number from A to B chosen at random." (Murgish Cemetery, Saji's Torrent): one number, chosen by the game's random generator as the
 *                                instruction resolves, read wherever the instruction says X
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { answer, pass } from '../../m3/scenario';
import { act, card, cast, drive, find, full, legal, resolveAll, scenario } from '../r5-cost/support';

/** edh-e-136: the two "chosen at random" templates are experimental (no paper card prints them any more), which caps the card at partial; no ability is left manual and the card plays. */
const playable = (c: Parameters<typeof full>[0]): boolean => c.automation.level === 'partial' && !JSON.stringify(c.faces).includes('"kind":"manual"');
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
const tokensOf = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && nameOf(s, id) === name);
const ptOf = (s: GameState, id: ObjectId): [number, number] => { const c = getChars(s, id)!; return [Number(c.power), Number(c.toughness)]; };
const kws = (s: GameState, id: ObjectId): string[] => getChars(s, id)!.keywords.map((k) => (typeof k === 'string' ? k : (k as { keyword: string }).keyword));
/** Pass (declining attacks and blocks, answering other decisions by default) until `turn` is in `step` with a player holding priority. */
function toStep(s0: GameState, turn: number, step: GameState['turn']['step']): GameState {
  let s = s0;
  for (let g = 0; g < 600 && !(s.turn.number === turn && s.turn.step === step && s.pending?.kind === 'priority'); g++) {
    const d = s.pending;
    if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d !== null && d.kind !== 'priority') s = drive(s);
    else s = pass(s);
  }
  return s;
}
const maker = (name: string, made: string) => card(name, 'Creature — Human', `When this creature enters, create ${made} token.`, '{0}', ['1', '1']);
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const make = (c: ReturnType<typeof card>, extra: string[] = []) => resolveAll(cast(scenario([], { defs: [c, BEAR], p1: { hand: [c.name], battlefield: ['Plains', 'Plains', ...extra] } }), c.name));

describe('CR 111.11: "Create a Black Lotus token." (Arzakon)', () => {
  const MAKER = maker('Test Lotus Maker', 'a Black Lotus');
  it('is fully automated', () => expect(full(MAKER)).toBe(true));
  it('makes one colorless Black Lotus artifact token whose mana ability taps and sacrifices it for three mana of one color', () => {
    const s0 = make(MAKER);
    const t = tokensOf(s0, 'Black Lotus');
    expect(t).toHaveLength(1);
    const c = getChars(s0, t[0]!)!;
    expect(c.types).toEqual(['Artifact']);
    expect(c.colors).toEqual([]);
    const a = legal(s0, 'p1', 'activate').filter((x) => x.object === t[0]);
    expect(a.length).toBeGreaterThan(0);
    const s1 = drive(act(s0, a[0]!.action));
    expect(tokensOf(s1, 'Black Lotus')).toHaveLength(0);
    const pool = s1.players.find((p) => p.id === 'p1')!.manaPool as { type: string }[];
    expect(pool).toHaveLength(3);
    expect(new Set(pool.map((m) => m.type)).size).toBe(1); // three mana of ONE color (CR 106.1b)
  });
  it('negative: two tokens, a tapped one and one for each opponent are not read', () => {
    for (const w of ['two Black Lotus tokens', 'a tapped Black Lotus token', 'a Black Lotus token for each opponent']) expect(full(maker('Test Lotus Two', w)), w).toBe(false);
  });
});

describe('CR 111.11: "Create a Lord of the Pit token." (Thomil, the Destroyer)', () => {
  const MAKER = maker('Test Pit Maker', 'a Lord of the Pit');
  it('is fully automated', () => expect(full(MAKER)).toBe(true));
  it('makes one 7/7 black Demon with flying and trample, mana value 7', () => {
    const s = make(MAKER);
    const t = tokensOf(s, 'Lord of the Pit');
    expect(t).toHaveLength(1);
    expect(ptOf(s, t[0]!)).toEqual([7, 7]);
    const c = getChars(s, t[0]!)!;
    expect(c.colors).toEqual(['B']);
    expect(c.subtypes).toEqual(['Demon']);
    expect(kws(s, t[0]!)).toEqual(expect.arrayContaining(['flying', 'trample']));
    expect(c.manaValue).toBe(7);
  });
  it('at your upkeep it sacrifices a creature other than itself (the maker here), and then deals no damage', () => {
    const s0 = make(MAKER, []);
    const before = life(s0, 'p1');
    const after = resolveAll(toStep(s0, 3, 'upkeep'));
    expect(tokensOf(after, 'Lord of the Pit')).toHaveLength(1);
    expect(after.zones.battlefield.some((id) => nameOf(after, id) === 'Test Pit Maker')).toBe(false); // the other creature (the maker) was sacrificed
    expect(life(after, 'p1')).toBe(before);
  });
  it('with no other creature it deals 7 damage to you instead (the "if you can\'t" branch)', () => {
    const lonely = card('Test Lonely Maker', 'Sorcery', 'Create a Lord of the Pit token.');
    const s0 = resolveAll(cast(scenario([], { defs: [lonely], p1: { hand: ['Test Lonely Maker'], battlefield: ['Plains', 'Plains'] } }), 'Test Lonely Maker'));
    expect(tokensOf(s0, 'Lord of the Pit')).toHaveLength(1);
    const before = life(s0, 'p1');
    const s = resolveAll(toStep(s0, 3, 'upkeep'));
    expect(tokensOf(s, 'Lord of the Pit')).toHaveLength(1); // it is the only creature: nothing to sacrifice but itself, which the card does not allow
    expect(life(s, 'p1')).toBe(before - 7);
  });
});

describe('CR 111.11: "Create a ~\'s Ban token." (Feroz, Ulgrotha\'s Warden)', () => {
  it('says the token by the card\'s own short name, and no other card is read with it', () => {
    expect(full(maker('Test Ban Maker', 'a Feroz\'s Ban'))).toBe(false); // (the printed wording is "~\'s Ban", only the one card that names itself)
  });
  it('makes an {6} artifact token named Feroz\'s Ban whose static ability raises the cost of creature spells by {2} (CR 111.11, 601.2f)', () => {
    const MAKER = card('Test Ban Warden', 'Creature — Human', 'When this creature enters, create a ~\'s Ban token.', '{0}', ['1', '1']);
    const s = make(MAKER);
    const t = tokensOf(s, "Feroz's Ban");
    expect(t).toHaveLength(1);
    expect(getChars(s, t[0]!)!.types).toEqual(['Artifact']);
    expect(getChars(s, t[0]!)!.manaValue).toBe(6);
    // a creature spell now costs {2} more: one Plains pays for the {0} Bear before the token exists, not after
    const BEAR2 = card('Test Cheap Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
    const s2 = scenario([], { defs: [MAKER, BEAR2], p1: { hand: ['Test Ban Warden', 'Test Cheap Bear'], battlefield: ['Plains'] } });
    const castable = (x: GameState): number => legal(x, 'p1', 'cast').filter((a) => nameOf(x, a.object!) === 'Test Cheap Bear').length;
    expect(castable(s2)).toBe(1);
    const after = resolveAll(cast(s2, 'Test Ban Warden'));
    expect(tokensOf(after, "Feroz's Ban")).toHaveLength(1);
    expect(castable(after)).toBe(0);
  });
});

describe('CR 111.11: "Create an Akroma, Angel of Wrath token." (Nivea, Beloved Battlemage)', () => {
  const MAKER = maker('Test Angel Maker', 'an Akroma, Angel of Wrath');
  it('is fully automated', () => expect(full(MAKER)).toBe(true));
  it('makes one legendary 6/6 white Angel with flying, first strike, vigilance, trample, haste and protection from black and from red', () => {
    const s = make(MAKER);
    const t = tokensOf(s, 'Akroma, Angel of Wrath');
    expect(t).toHaveLength(1);
    expect(ptOf(s, t[0]!)).toEqual([6, 6]);
    const c = getChars(s, t[0]!)!;
    expect(c.colors).toEqual(['W']);
    expect(c.supertypes).toContain('Legendary');
    expect(c.subtypes).toEqual(['Angel']);
    expect(kws(s, t[0]!)).toEqual(expect.arrayContaining(['flying', 'first strike', 'vigilance', 'trample', 'haste', 'protection']));
    const prot = getChars(s, t[0]!)!.keywords.filter((k) => typeof k !== 'string' && (k as { keyword: string }).keyword === 'protection').map((k) => (k as { quality?: string }).quality).sort();
    expect(prot).toEqual(['color:B', 'color:R']);
  });
  it('negative: a different name is no such token', () => {
    expect(full(maker('Test Angel Two', 'an Akroma, Angel of Spite'))).toBe(false);
  });
});

describe('CR 107.3, 608.2h, 608.2d: "..., where X is a number from A to B chosen at random." (Murgish Cemetery, Saji\'s Torrent)', () => {
  const ZOMBIE = card('Test Grave Mill', 'Creature — Human', '{0}: Create an X/X black Zombie creature token, where X is a number from 2 to 6 chosen at random.', '{0}', ['1', '1']);
  const MIGHT = card('Test Wild Might', 'Instant', 'Target creature gets +X/+1 until end of turn, where X is a number from 0 to 4 chosen at random.');
  it('compile with no manual ability (experimental templates, partial)', () => { expect(playable(ZOMBIE)).toBe(true); expect(playable(MIGHT)).toBe(true); });
  it('the token is X/X for one number from 2 to 6 (both sides the same), and the numbers vary with the generator', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 24; i++) {
      const s0 = scenario([], { seed: `zs-${i}`, defs: [ZOMBIE], p1: { battlefield: ['Test Grave Mill'] } });
      const a = legal(s0, 'p1', 'activate').filter((x) => x.object === find(s0, 'Test Grave Mill', 'battlefield', 'p1') && x.isMana !== true);
      const s = resolveAll(drive(act(s0, a[0]!.action)));
      const t = tokensOf(s, 'Zombie Token');
      expect(t).toHaveLength(1);
      const [p, tough] = ptOf(s, t[0]!);
      expect(p).toBe(tough);
      expect(p).toBeGreaterThanOrEqual(2);
      expect(p).toBeLessThanOrEqual(6);
      seen.add(p);
    }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });
  it('the pump is +X/+1 until end of turn, X from 0 to 4', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 24; i++) {
      const s0 = scenario([], { seed: `wm-${i}`, defs: [MIGHT, BEAR], p1: { hand: ['Test Wild Might'], battlefield: ['Test Bear', 'Plains', 'Plains'] } });
      const s = resolveAll(cast(s0, 'Test Wild Might', { targets: [[{ kind: 'object', id: find(s0, 'Test Bear', 'battlefield', 'p1') }]] } as never));
      const bear = find(s, 'Test Bear', 'battlefield', 'p1');
      const [p, tough] = ptOf(s, bear);
      expect(tough).toBe(3);
      expect(p).toBeGreaterThanOrEqual(2);
      expect(p).toBeLessThanOrEqual(6);
      seen.add(p - 2);
    }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });
  it('negative: no "chosen at random", a different variable and a missing comma are not read', () => {
    for (const t of [
      '{0}: Create an X/X black Zombie creature token, where X is a number from 2 to 6.',
      '{0}: Create an X/X black Zombie creature token, where Y is a number from 2 to 6 chosen at random.',
      '{0}: Create an X/X black Zombie creature token where X is a number from 2 to 6 chosen at random.',
    ]) expect(full(card('Test Neg Mill', 'Creature — Human', t, '{0}', ['1', '1'])), t).toBe(false);
  });
});

describe('CR 701.26a, 608.2d, 107.3: "Tap X creatures, where X is a number from 0 to 5 chosen at random." (Saji\'s Torrent)', () => {
  const TORRENT = card('Test Torrent', 'Instant', 'Tap X creatures, where X is a number from 0 to 5 chosen at random.');
  const FIVE = ['Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear'];
  const untappedBears = (s: GameState): number => s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Bear' && !s.objects[id]!.tapped).length;
  it('compiles with no manual ability (experimental template, partial)', () => expect(playable(TORRENT)).toBe(true));
  it('taps as many creatures as the number chosen (0 to 5), at most the creatures there are, and the number varies', () => {
    const tapped = new Set<number>();
    for (let i = 0; i < 24; i++) {
      const s0 = scenario([], { seed: `tt-${i}`, defs: [TORRENT, BEAR], p1: { hand: ['Test Torrent'], battlefield: ['Plains', 'Plains', ...FIVE] } });
      const s = resolveAll(cast(s0, 'Test Torrent'));
      const n = 5 - untappedBears(s);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(5);
      tapped.add(n);
    }
    expect(tapped.size).toBeGreaterThanOrEqual(3);
  });
  it('with fewer creatures than the number chosen it taps them all, and no more', () => {
    for (let i = 0; i < 12; i++) {
      const s0 = scenario([], { seed: `tu-${i}`, defs: [TORRENT, BEAR], p1: { hand: ['Test Torrent'], battlefield: ['Plains', 'Plains', 'Test Bear'] } });
      const s = resolveAll(cast(s0, 'Test Torrent'));
      const chosen = s.log.map((l) => /: (\d+) is chosen at random\./.exec(l.text)).find((m) => m !== null);
      expect(chosen, 'the number chosen is logged').toBeDefined();
      expect(untappedBears(s)).toBe(Number(chosen![1]) >= 1 ? 0 : 1); // the one creature is tapped whenever the number is 1 or more, and no more than it
    }
  });
});
