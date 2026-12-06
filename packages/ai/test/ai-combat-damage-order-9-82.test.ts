/**
 * The computer attacks around first strike, double strike, trample, deathtouch and menace, and splits its trample damage in both combat damage steps:
 * a first striker attacks into a blocker it kills first (CR 702.7b, 510.4), a creature stays home from a first-strike or deathtouch blocker that kills it
 * for free (CR 702.2b), deathtouch with trample assigns 1 to each blocker (CR 702.2c, 702.19b), and in the regular step damage already marked counts
 * towards lethal damage (CR 702.19b).
 */
import { describe, expect, it } from 'vitest';
import { viewFor, compileCard, type GameState, type CardDef, type OracleCard } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
const kws: Record<string, string> = { V: '', D: 'Deathtouch', F: 'First strike', T: 'Trample', M: 'Menace', X: 'Deathtouch, trample', Y: 'First strike, deathtouch', R: 'First strike, trample', U: 'Double strike, trample' };
const defs: CardDef[] = [];
const names = new Set<string>();
function c(spec: string, side: string, i: number): string {
  const k = spec[0]!; const [p, t] = spec.slice(1).split('/'); const n = `${side}${i} ${spec}`;
  if (!names.has(n)) {
    names.add(n);
    defs.push(compileCard({ name: n, layout: 'normal', mana_cost: `{${Math.max(0, (Number(p) + Number(t) - 2) >> 1)}}{G}`, type_line: 'Creature — Beast', oracle_text: kws[k]!, colors: [], power: p, toughness: t } as OracleCard));
  }
  return n;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** The computer (p2) attacks on turn 2 (or, with `force`, attacks with everything); Alice blocks the first attacker with every creature she has. */
function run(atk: string[], blk: string[], humanLife = 20, force = false): { attacked: string[]; life: number; left: string[] } {
  const an = atk.map((x, i) => c(x, 'A', i)); const bn = blk.map((x, i) => c(x, 'B', i));
  let s = scenario([], { p2: { battlefield: an }, p1: { battlefield: bn }, defs } as never) as S;
  s.players[0]!.life = humanLife;
  const attacked: string[] = [];
  for (let i = 0; i < 800 && !s.result && s.turn.number <= 2; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') {
      const v = viewFor(s, 'p2');
      let a = chooseAction(v, v.pending!, 'seed') as { answer?: { attacks?: { attacker: string }[] } };
      if (k === 'declareAttackers' && force) a = { type: 'answer', player: 'p2', decisionId: s.pending.id, answer: { kind: k, attacks: (s.pending as unknown as { candidates: { id: string }[] }).candidates.map((x) => ({ attacker: x.id, defender: 'p1' })) } } as never;
      if (k === 'declareAttackers') attacked.push(...(a.answer?.attacks ?? []).map((x) => s.objects[x.attacker]!.defId));
      s = step(s, a);
    } else if (k === 'declareBlockers') {
      const first = s.combat?.attackers[0]?.id;
      const mine = Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === 'p1' && s.defs[o.defId]!.name !== 'Plains');
      s = ans(s, { kind: k, blocks: first ? mine.map((o) => ({ blocker: o.id, attacker: first })) : [] });
    } else s = k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  const left = Object.values(s.objects).filter((o) => o.zone === 'battlefield' && s.defs[o.defId]!.name !== 'Plains').map((o) => s.defs[o.defId]!.name).sort();
  return { attacked, life: s.players[0]!.life, left };
}

describe('the computer attacks around first strike, trample and deathtouch', () => {
  it('a first strike 2/2 attacks into a 2/2 and kills it first', () => {
    expect(run(['F2/2'], ['V2/2'])).toEqual({ attacked: ['A0 F2/2'], life: 20, left: ['A0 F2/2'] });
  });
  it('a 2/2 stays home from a first strike 2/2', () => { expect(run(['V2/2'], ['F2/2']).attacked).toEqual([]); });
  it('a 2/2 stays home from a first strike deathtouch 1/1', () => { expect(run(['V2/2'], ['Y1/1']).attacked).toEqual([]); });
  it('a first strike 3/3 attacks into a deathtouch 1/1 and kills it before it deals damage', () => {
    expect(run(['F3/3'], ['D1/1'])).toEqual({ attacked: ['A0 F3/3'], life: 20, left: ['A0 F3/3'] });
  });
  it('a 5/5 trampler does not attack into a deathtouch 1/1 at 20 life, but does when the 4 that tramples over is lethal', () => {
    expect(run(['T5/5'], ['D1/1']).attacked).toEqual([]);
    expect(run(['T5/5'], ['D1/1'], 4)).toMatchObject({ attacked: ['A0 T5/5'], life: 0 });
  });
  it('a first strike trample 3/3 blocked by a deathtouch 1/1: 1 kills it, 2 trample over, and it survives', () => {
    expect(run(['R3/3'], ['D1/1'])).toEqual({ attacked: ['A0 R3/3'], life: 18, left: ['A0 R3/3'] });
  });
  it('a deathtouch trample 4/4 blocked by two 3/3s: 1 to each, 2 to Alice', () => {
    expect(run(['X4/4'], ['V3/3', 'V3/3'], 20, true)).toEqual({ attacked: ['A0 X4/4'], life: 18, left: [] });
  });
  it('a menace 2/2 attacks past a lone 3/3', () => { expect(run(['M2/2'], ['V3/3'])).toMatchObject({ attacked: ['A0 M2/2'], life: 18 }); });
  it('double strike trample 3/3 blocked by a 4/4: 3 first, then only the 1 still needed and 2 to Alice', () => {
    expect(run(['U3/3'], ['V4/4'], 20, true)).toEqual({ attacked: ['A0 U3/3'], life: 18, left: [] });
  });
});
