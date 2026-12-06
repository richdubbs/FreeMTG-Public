/**
 * 7-18: mana creatures. A tapped creature can't block (CR 509.1a) and untaps only in its controller's next untap step (CR 502.3): the bot does not tap
 * its only blocker for a spell that doesn't help against an attack that would then be lethal, and still does when the attack isn't lethal.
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
function sc(opts: NonNullable<Opts>, botLife?: number): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  if (botLife !== undefined) s.players[1]!.life = botLife;
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** The bot (p2) plays; the human passes, and from turn 3 attacks with every untapped creature it has had since its turn began. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 2500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else if (k === 'declareAttackers') {
      const attacks = s.turn.number < 3 ? [] : Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === 'p1' && !o.tapped && s.defs[o.defId]!.name === 'Grizzly Bears').map((o) => ({ attacker: o.id, defender: 'p2' }));
      s = ans(s, { kind: k, attacks });
    } else if (k === 'declareBlockers') s = ans(s, { kind: k, blocks: [] });
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const botCasts = (s: GameState) => s.log.map((e) => e.text).filter((t) => /^Bob casts/.test(t));

describe('ui-audit-7-18 mana creatures', () => {
  it('at 2 life against Grizzly Bears, Llanowar Elves (its only blocker) is not tapped for Cultivate: it blocks and the bot lives', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Forest', 'Forest', 'Llanowar Elves'], hand: ['Cultivate'], library: ['Craw Wurm', 'Craw Wurm', 'Craw Wurm'] } }, 2);
    s = run(s, 3);
    expect(botCasts(s)).toEqual([]);
    expect(s.result ?? null).toBeNull();
    expect(s.players[1]!.life).toBe(2);
  });
  it('at 2 life against Grizzly Bears, Birds of Paradise is not tapped for Divination', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Island', 'Island', 'Birds of Paradise'], hand: ['Divination'], library: ['Craw Wurm', 'Craw Wurm', 'Craw Wurm'] } }, 2);
    s = run(s, 3);
    expect(s.result ?? null).toBeNull();
  });
  it('at 20 life the Elves still pay for Cultivate (the attack is not lethal)', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Forest', 'Forest', 'Llanowar Elves'], hand: ['Cultivate'], library: ['Craw Wurm', 'Craw Wurm', 'Craw Wurm'] } });
    s = run(s, 2);
    expect(botCasts(s)).toEqual(['Bob casts Cultivate.']);
  });
  it('at 2 life with a land to spare, Cultivate is paid with lands and the Elves stay home', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Forest', 'Forest', 'Llanowar Elves'], hand: ['Cultivate'], library: ['Forest', 'Forest', 'Forest'] } }, 2);
    s = run(s, 3);
    expect(botCasts(s)).toEqual(['Bob casts Cultivate.']);
    expect(s.players[1]!.life).toBe(2);
  });
});
