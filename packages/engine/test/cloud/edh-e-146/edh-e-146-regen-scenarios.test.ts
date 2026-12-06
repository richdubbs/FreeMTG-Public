/**
 * Commander group E, round edh-e-146: played scenarios with synthetic cards (invented names, design 6.10).
 *
 *   CR 616.1, 701.19a   two regeneration shields could replace one destruction: the creature's controller chooses which one is used (Debt of Loyalty ruling 2008-04-01)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

const card = (name: string, type: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const DEBT = card('Test Debt', 'Instant', 'Regenerate target creature. You gain control of that creature if it regenerates this way.');
const SHIELD = card('Test Shield', 'Instant', 'Regenerate target creature.');
const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
const OX = card('Test Ox', 'Creature — Ox', '', ['4', '4']);
const byName = (s: GameState, name: string, zone = 'battlefield'): ObjectId => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.zone === zone)!.id;

/** Cast `name` at the Ox from p1's hand and let everything resolve; a shield choice is answered with option number `pick` (0-based) and recorded in `asked`. */
function cast(s0: GameState, name: string, pick: number, asked: { player: string; labels: string[] }[]): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') } as never);
  const ox = byName(s0, 'Test Ox');
  for (let guard = 0; guard < 60 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0 || guard < 1); guard++) {
    const p = s.pending!;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [obj(ox)] });
    else if (p.kind === 'chooseOption') { asked.push({ player: p.player, labels: p.options.map((o) => o.label) }); s = answer(s, { kind: 'chooseOption', ids: [p.options[pick]!.id] }); }
    else s = pass(s);
  }
  return s;
}
const setup = (hand: string[]): { s: GameState; ox: ObjectId } => {
  const s = mpScenario({ defs: [DEBT, SHIELD, SMITE, OX], zones: { p1: { hand }, p2: { battlefield: ['Test Ox'] } } });
  return { s, ox: byName(s, 'Test Ox') };
};

describe('CR 616.1, 701.19a: two regeneration shields (a plain one and Debt of Loyalty\'s) cover one destruction; the creature\'s controller chooses', () => {
  const run = (pick: number): { s: GameState; ox: ObjectId; asked: { player: string; labels: string[] }[] } => {
    const { s: s0, ox } = setup(['Test Shield', 'Test Debt', 'Test Smite', 'Test Smite']);
    const asked: { player: string; labels: string[] }[] = [];
    let s = cast(s0, 'Test Shield', 0, asked);
    s = cast(s, 'Test Debt', 0, asked);
    s = cast(s, 'Test Smite', pick, asked);
    return { s, ox, asked };
  };
  it('is asked of the creature\'s controller (not the shield\'s), with the plain shield offered first', () => {
    const { asked } = run(0);
    expect(asked.length).toBe(1);
    expect(asked[0]!.player).toBe('p2');
    expect(asked[0]!.labels[0]).toMatch(/no further effect/);
    expect(asked[0]!.labels[1]).toMatch(/Test Debt/);
  });
  it('choosing the plain shield: the Ox stays with p2 and the Debt shield is kept for the next destruction (then p1 gains it, after a second choice-free use)', () => {
    const { s, ox, asked } = run(0);
    expect(s.objects[ox]!.zone).toBe('battlefield');
    expect(s.objects[ox]!.controller).toBe('p2');
    s.objects[ox]!.tapped = false;
    const t = cast(s, 'Test Smite', 0, asked);
    expect(t.objects[ox]!.zone).toBe('battlefield');
    expect(t.objects[ox]!.controller, 'only the Debt shield was left: no choice, and it was used').toBe('p1');
    expect(asked.length, 'one choice only: the second destruction had one shield').toBe(1);
  });
  it("choosing Debt of Loyalty's shield: p1 gains control of the Ox, and the plain shield is still there", () => {
    const { s, ox } = run(1);
    expect(s.objects[ox]!.zone).toBe('battlefield');
    expect(s.objects[ox]!.controller).toBe('p1');
    s.objects[ox]!.tapped = false;
    const t = cast(s, 'Test Smite', 0, []);
    expect(t.objects[ox]!.zone, 'the plain shield saved it again').toBe('battlefield');
  });
  it('negative: two plain shields are the same choice, so nobody is asked; a single Debt shield is used without a choice', () => {
    const { s: s0, ox } = setup(['Test Shield', 'Test Shield', 'Test Smite']);
    const asked: { player: string; labels: string[] }[] = [];
    let s = cast(s0, 'Test Shield', 0, asked);
    s = cast(s, 'Test Shield', 0, asked);
    s = cast(s, 'Test Smite', 0, asked);
    expect(asked.length).toBe(0);
    expect(s.objects[ox]!.zone).toBe('battlefield');
    const { s: d0, ox: ox2 } = setup(['Test Debt', 'Test Smite']);
    let d = cast(d0, 'Test Debt', 0, asked);
    d = cast(d, 'Test Smite', 0, asked);
    expect(asked.length).toBe(0);
    expect(d.objects[ox2]!.controller).toBe('p1');
  });
  it('review: two Debt shields of different players are different choices: the creature\'s controller is asked whose shield is used', () => {
    const { s: s0 } = setup(['Test Debt', 'Test Smite']);
    const asked: { player: string; labels: string[] }[] = [];
    let s = cast(s0, 'Test Debt', 0, asked);
    const mine = s.continuousEffects.find((e) => e.regenRider !== undefined)!;
    s.continuousEffects.push({ ...mine, id: mine.id + 'b', controller: 'p3' }); // p3's Debt of Loyalty shield on the same Ox (same text, another player)
    s = cast(s, 'Test Smite', 0, asked);
    expect(asked.length, 'p2 is asked').toBe(1);
    expect(asked[0]!.player).toBe('p2');
    expect(asked[0]!.labels.length).toBe(2);
  });
  it('review: a static regeneration is used first and the shields are kept, so nobody is asked', () => {
    const MOSS = card('Test Moss', 'Creature — Troll', 'If this creature would be destroyed, regenerate it.', ['2', '2']);
    const s0 = mpScenario({ defs: [DEBT, SHIELD, SMITE, MOSS], zones: { p1: { hand: ['Test Shield', 'Test Debt', 'Test Smite'] }, p2: { battlefield: ['Test Moss'] } } });
    const asked: { player: string; labels: string[] }[] = [];
    const moss = byName(s0, 'Test Moss');
    const castAt = (t: GameState, name: string): GameState => {
      let u = act(t, { type: 'cast', player: 'p1', card: find(t, name, 'hand', 'p1') } as never);
      for (let guard = 0; guard < 60 && (u.pending?.kind !== 'priority' || u.zones.stack.length > 0 || guard < 1); guard++) {
        const p = u.pending!;
        if (p.kind === 'payCost') u = answer(u, { kind: 'payCost', auto: true });
        else if (p.kind === 'chooseTargets') u = answer(u, { kind: 'chooseTargets', targets: [obj(moss)] });
        else if (p.kind === 'chooseOption') { asked.push({ player: p.player, labels: [] }); u = answer(u, { kind: 'chooseOption', ids: [p.options[0]!.id] }); }
        else u = pass(u);
      }
      return u;
    };
    let s = castAt(s0, 'Test Shield');
    s = castAt(s, 'Test Debt');
    s = castAt(s, 'Test Smite');
    expect(asked.length).toBe(0);
    expect(s.objects[moss]!.zone).toBe('battlefield');
  });
});
