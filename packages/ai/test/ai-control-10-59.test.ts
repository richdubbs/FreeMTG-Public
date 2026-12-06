/**
 * The computer playing a blue-white control hand: which basic land it plays first. A land is chosen for the colored mana the cards in hand still need
 * (CR 106.1, 202.1); a cheap spell it can cast soon (Counterspell, {U}{U}) needs its colors before an expensive one (Wrath of God, Serra Angel) that can't
 * be cast for turns anyway. Fact or Fiction takes the top five cards of its library: never cast when that leaves too few to draw (CR 121.4, 704.5b).
 * And at the end of its turn, a hand over seven never sheds the only land of a color its kept spells need (CR 514.1).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function run(s: S, turn = 2): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
/** Bob's land played on its turn 2, with `lands` already on its battlefield and `cards` in hand. */
function landPlayed(lands: string[], cards: string[]): string | undefined {
  const s = run(sc({ p1: { battlefield: L(2, 'Mountain'), library: L(10, 'Mountain') }, p2: { hand: [...cards, 'Island', 'Plains'], battlefield: lands, library: L(10, 'Wastes') } }));
  return logs(s).map((t) => /^Bob plays (Island|Plains)\./.exec(t)?.[1]).find((x) => x !== undefined);
}

describe('land choice for a control hand', () => {
  it('first land: Island for two Counterspells, though Wrath of God and Serra Angel want Plains', () => {
    expect(landPlayed([], ['Counterspell', 'Counterspell', 'Wrath of God', 'Wrath of God', 'Serra Angel'])).toBe('Island');
  });
  it('second land after an Island: Island again, so Counterspell is castable', () => {
    expect(landPlayed(['Island'], ['Counterspell', 'Wrath of God', 'Wrath of God', 'Serra Angel', 'Serra Angel'])).toBe('Island');
  });
  it('third land after two Islands: Plains for Wrath of God', () => {
    expect(landPlayed(['Island', 'Island'], ['Counterspell', 'Wrath of God', 'Serra Angel'])).toBe('Plains');
  });
  it('only white cards: Plains', () => {
    expect(landPlayed([], ['Wrath of God', 'Serra Angel'])).toBe('Plains');
  });
});

describe('cleanup discard with only Islands in play', () => {
  it('Mystic Confluence draws a Plains after the land drop: Plains kept over a third Teferi', () => {
    const s = run(sc({
      p1: { battlefield: [...L(5, 'Forest'), 'Leatherback Baloth', 'Thrun, the Last Troll'], hand: ['Grizzly Bears'], library: L(10, 'Forest') },
      p2: { hand: ['Mystic Confluence', 'Teferi, Hero of Dominaria', 'Mystic Confluence', 'Counterspell', 'Counterspell', 'Supreme Verdict', 'Teferi, Hero of Dominaria'], battlefield: L(4, 'Island'), library: ['Island', 'Plains', 'Teferi, Hero of Dominaria', ...L(10, 'Island')] },
    }));
    const shed = logs(s).filter((t) => /^Bob discards/.test(t));
    expect(shed.length, logs(s).slice(-12).join(' | ')).toBe(1);
    expect(shed[0]).not.toMatch(/Plains/);
  });
  it('a spare Island is still the card shed', () => {
    const s = run(sc({
      p1: { battlefield: L(5, 'Forest'), hand: ['Grizzly Bears'], library: L(10, 'Forest') },
      p2: { hand: ['Counterspell', 'Counterspell', 'Supreme Verdict', 'Teferi, Hero of Dominaria', 'Plains', 'Island', 'Island', 'Island'], battlefield: [...L(4, 'Island'), 'Plains'], library: L(10, 'Island') },
    }));
    expect(logs(s).filter((t) => /^Bob discards/.test(t)).every((t) => /Island/.test(t)), logs(s).slice(-12).join(' | ')).toBe(true);
  });
});

describe('Fact or Fiction near the bottom of the library', () => {
  const fof = (library: number): S => {
    const s = sc({ p1: { battlefield: L(5, 'Forest'), hand: ['Grizzly Bears'], library: L(10, 'Forest') }, p2: { hand: ['Fact or Fiction', 'Fact or Fiction'], battlefield: L(4, 'Island'), library: L(library, 'Island') } });
    // the scenario tops every library up with 20 more cards: those go to exile, so the library holds exactly `library` cards
    const lib = s.zones.library['p2']!;
    for (const id of lib.slice(library)) { s.objects[id]!.zone = 'exile'; s.zones.exile.push(id); }
    s.zones.library['p2'] = lib.slice(0, library);
    // Alice's turn 1 end step is where the computer casts it; Alice splits the piles as the computer would
    let r = s;
    for (let i = 0; i < 400 && !r.result && r.turn.number <= 1; i++) {
      const k = r.pending.kind;
      if (r.pending.player === 'p2') r = bot1(r);
      else if (k === 'priority') r = pass1(r);
      else if (k === 'declareAttackers') r = ans(r, { kind: k, attacks: [] });
      else { const v = viewFor(r, 'p1'); r = step(r, chooseAction(v, v.pending!, 'seed')); }
    }
    return r;
  };
  it('five cards left: not cast (the next draw would lose the game)', () => {
    const s = fof(5);
    expect(logs(s).some((t) => /Bob casts Fact or Fiction/.test(t)), logs(s).slice(-10).join(' | ')).toBe(false);
  });
  it('twenty cards left: cast at the end of the opponent\'s turn', () => {
    const s = fof(20);
    expect(logs(s).some((t) => /Bob casts Fact or Fiction/.test(t)), logs(s).slice(-10).join(' | ')).toBe(true);
  });
});
