/**
 * ui-audit 10-05: the computer and graveyards.
 *  - Golgari Grave-Troll is a 0/0 that "enters with a +1/+1 counter on it for each creature card in your graveyard" (CR 614.1c, 122.6): with no
 *    creature card there (the human's Rest in Peace, or a graveyard just exiled) it enters as a 0/0 and is put into the graveyard at once (CR 704.5f);
 *    the computer keeps it in hand then, and casts it when the graveyard holds creature cards.
 *  - Tormod's Crypt and Relic of Progenitus answer Animate Dead aimed at a creature card in the human's graveyard (the Aura spell's target, CR 303.4a,
 *    608.2b), as they answer Reanimate and Necromancy's enter trigger.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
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
function bot(s: S): S {
  for (let i = 0; i < 60 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const names = (s: GameState, z: 'hand' | 'graveyard', p = 'p2'): string[] => s.zones[z][p]!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const show = (s: S): string => logs(s).slice(-30).join('\n');
const did = (s: S, re: RegExp): boolean => logs(s).some((t) => re.test(t));
const LIB = [...L(10, 'Swamp'), ...L(10, 'Grizzly Bears')];
/** The scenario with Bob's library cut to `lib` cards (the scenario adds 20 Plains), run to `until` or the end of turn 2. */
function go(opts: NonNullable<Opts>, lib?: number, until?: (s: S) => boolean): S {
  const s = sc(opts);
  if (lib !== undefined) {
    for (const id of s.zones.library['p2']!.slice(lib)) delete s.objects[id];
    s.zones.library['p2'] = s.zones.library['p2']!.slice(0, lib);
  }
  return run(s, 2, until);
}


/** Alice casts `spell` aimed at Griselbrand in her graveyard (for Necromancy, its enter trigger is aimed); the computer holds `art` and two Swamps. */
function reanimateWith(spell: string, art: string): S {
  let s = run(sc({ p1: { hand: [spell], battlefield: L(3, 'Swamp'), graveyard: ['Griselbrand'] }, p2: { battlefield: [...L(2, 'Swamp'), art], library: LIB } }), 1,
    (x) => x.pending.player === 'p1' && x.pending.kind === 'priority' && x.turn.step === 'main1');
  const aim = (x: S): unknown => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(x, 'Griselbrand', 'graveyard', 'p1') }] });
  s = step(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  for (let i = 0; i < 200 && !s.result && (s.zones.stack.length > 0 || s.pending.player !== 'p1' || s.pending.kind !== 'priority'); i++) {
    if (s.pending.player === 'p2') { s = bot1(s); continue; }
    const k = s.pending.kind;
    s = k === 'chooseTargets' ? ans(s, aim(s)) : k === 'priority' ? pass1(s) : ans(s, { kind: 'payCost', auto: true });
  }
  return s;
}
const zoneOf = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;

describe('ai-graveyard-10-05', () => {
  it('Tormod\'s Crypt answers Animate Dead aimed at Griselbrand', () => {
    const s = reanimateWith('Animate Dead', "Tormod's Crypt");
    expect(did(s, /Bob (?:sacrifices|activates) Tormod's Crypt/), show(s)).toBe(true);
    expect(zoneOf(s, 'Griselbrand'), show(s)).toBe('exile');
  });
  it('Tormod\'s Crypt answers Necromancy\'s enter trigger aimed at Griselbrand', () => {
    const s = reanimateWith('Necromancy', "Tormod's Crypt");
    expect(did(s, /Bob (?:sacrifices|activates) Tormod's Crypt/), show(s)).toBe(true);
    expect(zoneOf(s, 'Griselbrand'), show(s)).toBe('exile');
  });
  it('Relic of Progenitus answers Animate Dead aimed at Griselbrand', () => {
    const s = reanimateWith('Animate Dead', 'Relic of Progenitus');
    expect(zoneOf(s, 'Griselbrand'), show(s)).toBe('exile');
  });
  it('Golgari Grave-Troll with no creature card in the graveyard: not cast (it would enter as a 0/0)', () => {
    const s = go({ p2: { hand: ['Golgari Grave-Troll'], graveyard: ['Swamp', 'Darkblast'], battlefield: L(5, 'Forest'), library: LIB } });
    expect(did(s, /casts Golgari Grave-Troll/), show(s)).toBe(false);
  });
  it('the same under the human\'s Rest in Peace (its creature cards were exiled): not cast', () => {
    const s = go({ p1: { battlefield: ['Rest in Peace'] }, p2: { hand: ['Golgari Grave-Troll'], battlefield: L(5, 'Forest'), library: LIB } });
    expect(did(s, /casts Golgari Grave-Troll/), show(s)).toBe(false);
  });
  it('Golgari Grave-Troll with two creature cards in the graveyard: cast, a 2/2', () => {
    const s = go({ p2: { hand: ['Golgari Grave-Troll'], graveyard: ['Grizzly Bears', 'Stinkweed Imp'], battlefield: L(5, 'Forest'), library: LIB } });
    expect(did(s, /casts Golgari Grave-Troll/), show(s)).toBe(true);
  });
});
