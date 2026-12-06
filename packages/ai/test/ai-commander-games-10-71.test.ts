/**
 * Winter, Cynical Opportunist ("Delirium — At the beginning of your end step, you may exile any number of cards from your graveyard with four or more card
 * types among them. If you do, put a permanent card from among them onto the battlefield with a finality counter on it."): the exile choice reads as a
 * harmful one (its own graveyard cards exiled), so the computer chose none at every end step, though the exile pays for one of those cards coming back
 * (CR 205.2a, 608.2d). Now it exiles its best nonland permanent card there and the fewest, least valuable other cards that make up the card types.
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

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const names = (s: GameState, ids: readonly string[]): string[] => ids.map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
/** Bob's permanents other than lands (it plays a land from its hand on its turn). */
const bobBattlefield = (s: GameState): string[] => names(s, s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && !s.defs[s.objects[id]!.defId]!.faces[0]!.types.includes('Land')));

const WINTER = 'Winter, Cynical Opportunist';

describe('Winter, Cynical Opportunist: the computer uses its end-step ability', () => {
  it('five card types in its graveyard: Ishkanah comes back with a finality counter, Tree of Tales and Reanimate are exiled with it for the four types, the rest stay', () => {
    const gy = ['Ishkanah, Grafwidow', "Night's Whisper", 'Arachnogenesis', 'Tree of Tales', 'Forest', 'Reanimate', 'Haywire Mite'];
    const s = run(sc({ p2: { battlefield: [WINTER], graveyard: gy } }), 2);
    const ishkanah = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Ishkanah, Grafwidow');
    expect(ishkanah).toBeDefined();
    expect(s.objects[ishkanah!]!.counters['finality']).toBe(1);
    // Ishkanah (creature), Tree of Tales (artifact land: two types) and Reanimate (sorcery): four types from three cards; the rest stay in the graveyard
    expect(names(s, s.zones.exile)).toEqual(['Reanimate', 'Tree of Tales']);
    const left = names(s, s.zones.graveyard.p2!);
    for (const n of ["Night's Whisper", 'Arachnogenesis', 'Forest', 'Haywire Mite']) expect(left).toContain(n);
    // Ishkanah's delirium still holds with the cards left (CR 207.2c): three Spiders
    expect(bobBattlefield(s).filter((n) => n === 'Spider Token' || n === 'Spider')).toHaveLength(3);
  });

  it('no permanent card there but lands (Tree of Tales is an artifact land): nothing is exiled', () => {
    const gy = ["Night's Whisper", 'Arachnogenesis', 'Tree of Tales', 'Forest', 'Reanimate'];
    const s = run(sc({ p2: { battlefield: [WINTER], graveyard: gy } }), 2);
    expect(s.zones.exile).toHaveLength(0);
    for (const n of gy) expect(names(s, s.zones.graveyard.p2!)).toContain(n); // plus the three cards Winter's attack milled
    expect(bobBattlefield(s)).toEqual([WINTER]);
  });

  it('only three card types there: nothing can be exiled, nothing comes back', () => {
    const gy = ['Ishkanah, Grafwidow', "Night's Whisper", 'Forest'];
    const s = run(sc({ p2: { battlefield: [WINTER], graveyard: gy } }), 2);
    expect(s.zones.exile).toHaveLength(0);
    expect(bobBattlefield(s)).toEqual([WINTER]);
  });
});

/**
 * Felothar the Steadfast ("Each creature you control assigns combat damage equal to its toughness rather than its power. Creatures you control can attack
 * as though they didn't have defender."): the computer read its creatures' power for combat (0 for Felothar 0/5 and Crashing Drawbridge 0/4), so they never
 * attacked, though each deals damage equal to its toughness (CR 510.1a, 613.11). Now its combat reading uses the toughness for such a creature.
 */
describe('Felothar the Steadfast: the computer attacks with its 0-power creatures that deal damage equal to their toughness', () => {
  const attacksOf = (s: GameState): string[] => s.log.map((e) => e.text).filter((t) => t.startsWith('Bob attacks with'));
  it('Felothar 0/5 and Crashing Drawbridge 0/4 against one untapped Grizzly Bears: both attack (a block by the Bears only loses the Bears)', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Felothar the Steadfast', 'Crashing Drawbridge'] } }), 2);
    const line = attacksOf(s)[0] ?? '';
    expect(line).toContain('Felothar the Steadfast');
    expect(line).toContain('Crashing Drawbridge');
  });

  it('without Felothar, Crashing Drawbridge (defender) does not attack', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Crashing Drawbridge', 'Wall of Stone'] } }), 2);
    expect(attacksOf(s)).toEqual([]);
  });

  it('against an untapped Serra Angel (4/4 vigilance flier) Felothar attacks alone only if the block does not kill it: Felothar deals 5 and survives 4', () => {
    const s = run(sc({ p1: { battlefield: ['Serra Angel'] }, p2: { battlefield: ['Felothar the Steadfast'] } }), 2);
    expect(attacksOf(s)[0] ?? '').toContain('Felothar the Steadfast');
  });
});
