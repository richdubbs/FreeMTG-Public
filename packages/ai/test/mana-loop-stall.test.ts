/**
 * Two faults of computer-vs-computer Commander games. (1) Why a mana ability can't be used: the wording of an unpaid cost lists the sources summoning
 * sickness stops (CR 302.6), and asking that of a mana rock whose own cost can't be paid ({1}, {T} of Golgari Signet) checked its cost again, without end.
 * (2) A source that makes one of several colors (Woodland Cemetery's {B} or {G}) tapped only for generic mana must still name one (CR 106.1b, 605.3b);
 * the computer left it out, the engine refused the payment and the computer gave the same answer again, so the game stalled.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { commanderOptions, compileCard, createGame, legalActions, viewFor, type Action, type CardDef, type GameConfig, type GameState } from '@openmtg/engine';
import { act, reject, scenario } from '../../engine/test/m3/scenario';
import { compiledDefs, fixtureCardNames } from '../../engine/test/fixtures';
import { clone } from '../../engine/src/util/clone';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
const defsFor = (names: Iterable<string>): CardDef[] => { const all = [...new Set(names)]; return [...compiledDefs(all.filter((n) => FIXTURE.has(n))), ...all.filter((n) => !FIXTURE.has(n)).map(indexCard)]; };
type Opts = NonNullable<Parameters<typeof scenario>[1]>;
function sc(opts: Opts): GameState {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  return scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...[...names].filter((n) => !FIXTURE.has(n)).map(indexCard), ...(opts.defs ?? [])] });
}
const lands = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.objects[id]!.defId);

describe('a mana rock whose cost cannot be paid (CR 302.6, 605.3a)', () => {
  it('Golgari Signet alone: the actions are listed and Grizzly Bears is refused with a reason', () => {
    const s = sc({ p1: { battlefield: ['Golgari Signet'], hand: ['Grizzly Bears'] } });
    expect(legalActions(s, 'p1').length).toBeGreaterThan(0);
    const why = reject(s, { type: 'cast', player: 'p1', card: s.zones.hand.p1!.find((id) => s.objects[id]!.defId === 'Grizzly Bears')! });
    expect(why.message).not.toMatch(/summoning sickness/);
  });

  it('Frogmite (affinity for artifacts) with a Signet and a sick Llanowar Elves: listing the actions and casting do not recurse', () => {
    const s = sc({ p1: { battlefield: ['Golgari Signet', { name: 'Llanowar Elves', since: 1 }], hand: ['Frogmite'] } });
    expect(legalActions(s, 'p1').length).toBeGreaterThan(0);
    expect(() => { try { reject(s, { type: 'cast', player: 'p1', card: s.zones.hand.p1!.find((id) => s.objects[id]!.defId === 'Frogmite')! }); } catch (e) { if (e instanceof RangeError) throw e; } }).not.toThrow();
  });
});

describe('a two-color land tapped for generic mana names a color (CR 106.1b, 605.3b)', () => {
  it('the computer at 1 life pays Centaur Courser with Forest, Llanowar Wastes {C} and Woodland Cemetery', () => {
    let s = sc({ p2: { battlefield: ['Woodland Cemetery', 'Forest', 'Llanowar Wastes'], hand: ['Centaur Courser'], library: Array(5).fill('Grizzly Bears') }, p1: { library: Array(5).fill('Swamp') } });
    s.players[1]!.stops = { ...AI_STOPS };
    s.players[1]!.life = 1;
    for (let i = 0; i < 400 && !s.result && s.turn.number <= 2; i++) {
      const p = s.pending!;
      let a: Action;
      if (p.player === 'p2') { const v = viewFor(s, 'p2'); a = chooseAction(v, v.pending!, 'seed') as Action; }
      else a = (p.kind === 'declareBlockers' ? { type: 'answer', player: 'p1', decisionId: p.id, answer: { kind: p.kind, blocks: [] } } : p.kind === 'declareAttackers' ? { type: 'answer', player: 'p1', decisionId: p.id, answer: { kind: p.kind, attacks: [] } } : { type: 'pass', player: 'p1' }) as Action;
      s = act(s, a); // a refused answer throws
    }
    expect(lands(s, 'p2')).toContain('Centaur Courser');
  });
});

describe('a Commander game between two computer players with mana rocks, mana creatures and two-color lands', () => {
  for (const seed of ['mls-1', 'mls-2', 'mls-3', 'mls-4', 'mls-5', 'mls-6']) it(`plays eight turns without a crash or a refused answer (${seed})`, () => {
    const deck = [
      ...Array<string>(8).fill('Forest'), ...Array<string>(6).fill('Swamp'), 'Woodland Cemetery', 'Llanowar Wastes', 'Overgrown Tomb', 'Golgari Guildgate', 'Jungle Hollow',
      'Golgari Signet', 'Mind Stone', 'Llanowar Elves', 'Elvish Mystic', 'Frogmite', 'Grizzly Bears', 'Centaur Courser', 'Myr Enforcer', 'Ornithopter', 'Sol Ring',
      ...Array<string>(6).fill('Forest'),
    ];
    const config: GameConfig = {
      seed,
      players: [0, 1].map((i) => ({ name: `P${i + 1}`, deck, stops: { ...AI_STOPS }, commanders: ['Glissa, the Traitor'] })),
      defs: defsFor([...deck, 'Glissa, the Traitor']),
      options: { startingPlayer: 'p1', skipMulligans: true, commander: commanderOptions('commander') },
    };
    let s = clone(createGame(config));
    for (let i = 0; i < 6000 && !s.result && s.turn.number <= 8; i++) {
      const p = s.pending!;
      const v = viewFor(s, p.player);
      s = act(s, chooseAction(v, v.pending!, `seed${i}`) as Action);
    }
    expect(s.turn.number > 8 || s.result !== null).toBe(true);
  });
});
