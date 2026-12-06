/**
 * Attacking with a pump spell in hand (Giant Growth) and the mana for it: a creature that a blocker would beat still attacks when the pump wins that
 * fight; not without the pump, without the mana, when the pump can't win, or with more than one creature counting on the same pump.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
type Opts = NonNullable<Parameters<typeof scenario>[1]>;
const LANDS = ['Forest', 'Forest', 'Forest', 'Forest'];
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
const ready = (n: string) => ({ name: n, since: -1 });
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const s = scenario([...names], opts);
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
const nm = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;

/** Plays to the end of the computer's turn 2; p1 blocks the first attacker named in `blocks` with that blocker. Returns the computer's attackers and casts. */
function play(s: S, blocks: [string, string][] = []): { s: S; attackers: string[]; casts: string[] } {
  const attackers: string[] = [], casts: string[] = [];
  for (let i = 0; i < 800 && !s.result && s.turn.number <= 2; i++) {
    const d = s.pending, k = d.kind;
    if (d.player === 'p2') {
      const v = viewFor(s, 'p2');
      const a = chooseAction(v, v.pending!, 'seed') as { type: string; card?: string; answer?: { kind: string; attacks?: { attacker: string }[] } };
      if (a.type === 'cast') casts.push(nm(s, a.card!));
      if (a.answer?.kind === 'declareAttackers') attackers.push(...(a.answer.attacks ?? []).map((x) => nm(s, x.attacker)));
      s = step(s, a);
      continue;
    }
    if (k === 'declareBlockers') {
      const att = new Set((s.combat?.attackers ?? []).map((x) => nm(s, x.id)));
      s = ans(s, { kind: k, blocks: blocks.filter(([, a]) => att.has(a)).map(([b, a]) => ({ blocker: find(s, b, 'battlefield', 'p1'), attacker: find(s, a, 'battlefield', 'p2') })) });
    } else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: [] });
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return { s, attackers, casts };
}
const zoneOf = (s: GameState, name: string, owner: string): string[] =>
  Object.values(s.objects).filter((o) => s.defs[o.defId]!.name === name && o.owner === owner).map((o) => o.zone);

describe('attacking with a pump spell in hand', () => {
  it('Grizzly Bears with Giant Growth and mana attacks into Hill Giant, and pumps when blocked', () => {
    const r = play(sc({ p1: { battlefield: [ready('Hill Giant')] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')], hand: ['Giant Growth'] } }), [['Hill Giant', 'Grizzly Bears']]);
    expect(r.attackers).toEqual(['Grizzly Bears']);
    expect(r.casts).toEqual(['Giant Growth']);
    expect(zoneOf(r.s, 'Hill Giant', 'p1')).toEqual(['graveyard']);
    expect(zoneOf(r.s, 'Grizzly Bears', 'p2')).toEqual(['battlefield']);
  });
  it('unblocked, the Giant Growth is kept', () => {
    const r = play(sc({ p1: { battlefield: [ready('Hill Giant')] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')], hand: ['Giant Growth'] } }));
    expect(r.attackers).toEqual(['Grizzly Bears']);
    expect(r.casts).toEqual([]);
    expect(r.s.players[0]!.life).toBe(18);
  });
  it('without the pump the Bears stay home', () => {
    const r = play(sc({ p1: { battlefield: [ready('Hill Giant')] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')] } }));
    expect(r.attackers).toEqual([]);
  });
  it('without the mana for it the Bears stay home', () => {
    const r = play(sc({ p1: { battlefield: [ready('Hill Giant')] }, p2: { battlefield: [ready('Grizzly Bears')], hand: ['Giant Growth'] } }));
    expect(r.attackers).toEqual([]);
  });
  it('the pump can not win against Craw Wurm: the Bears stay home', () => {
    const r = play(sc({ p1: { battlefield: [ready('Craw Wurm')] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')], hand: ['Giant Growth'] } }));
    expect(r.attackers).toEqual([]);
  });
  it('deathtouch Typhoid Rats: the pump changes nothing, the Bears stay home', () => {
    const r = play(sc({ p1: { battlefield: [ready('Typhoid Rats')] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')], hand: ['Giant Growth'] } }));
    expect(r.attackers).toEqual([]);
  });
  it('one pump covers one creature: of two Bears only one attacks', () => {
    const r = play(sc({ p1: { battlefield: [ready('Hill Giant'), ready('Hill Giant')] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears'), ready('Grizzly Bears')], hand: ['Giant Growth'] } }));
    expect(r.attackers).toEqual(['Grizzly Bears']);
  });
});
