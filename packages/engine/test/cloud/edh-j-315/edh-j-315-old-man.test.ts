/**
 * Round edh-j-315: Old Man of the Sea played through the engine with synthetic cards (invented names, design 6.10). CR 611.2b, 400.7, 302.6, 701.12 cited from memory (unverified).
 * Scryfall rulings of Old Man of the Sea (2004-10-04, 2008-04-01, unverified from memory): the control effect ends as soon as the Old Man untaps or the creature's power exceeds the Old Man's power,
 * and it does not start again if the power drops back.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, legalActions, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, cast, find, pass, resolveTop, scenario } from '../../m6/dfc/support';
import { activate } from '../../m5/cr-examples/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const OLD = card('Test Brine Elder', 'Creature — Merfolk', "You may choose not to untap ~ during your untap step.\n{T}: Gain control of target creature with power less than or equal to ~'s power for as long as ~ remains tapped and that creature's power remains less than or equal to ~'s power.", { pt: ['2', '2'] });
const SMALL = card('Test Small Crab', 'Creature — Crab', '', { pt: ['2', '2'] });
const BIG = card('Test Big Crab', 'Creature — Crab', '', { pt: ['3', '3'] });
const PUMP = card('Test Surge', 'Instant', 'Target creature gets +1/+0 until end of turn.');
const SHRINK = card('Test Wither', 'Instant', 'Target creature gets -1/-0 until end of turn.');
const controllerOf = (s: GameState, id: string): string => getChars(s, id).controller;
const t = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id }] });
const board = (): GameState => scenario(['Island'], { defs: [OLD, SMALL, BIG, PUMP, SHRINK], p1: { battlefield: ['Test Brine Elder'], hand: ['Test Surge', 'Test Wither'] }, p2: { battlefield: ['Test Small Crab', 'Test Big Crab'] } });
const steal = (s: GameState, name: string): { s: GameState; crab: string; old: string } => {
  const old = find(s, 'Test Brine Elder', 'battlefield', 'p1'), crab = find(s, name, 'battlefield', 'p2');
  return { s: resolveTop(activate(s, old, [t(crab)], /Gain control/)), crab, old };
};

describe('Old Man of the Sea: gain control while it stays tapped and the creature\'s power stays at most its power (CR 611.2b, 400.7)', () => {
  it('is fully automated', () => expect(OLD.automation.level, JSON.stringify(OLD.automation)).toBe('full'));
  it('takes a creature of power at most its own; it stays under control while the Old Man is tapped', () => {
    const { s, crab } = steal(board(), 'Test Small Crab');
    expect(controllerOf(s, crab)).toBe('p1');
  });
  it('negative: a creature with more power can\'t be targeted', () => {
    const s = board();
    const old = find(s, 'Test Brine Elder', 'battlefield', 'p1'), big = find(s, 'Test Big Crab', 'battlefield', 'p2');
    const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && !x.isMana && x.object === old)!;
    const u = act(s, a.action);
    expect(u.pending?.kind).toBe('chooseTargets');
    expect(() => answer(u, t(big))).toThrow(); // power 3 is more than the Old Man's 2: not a legal target
  });
  it('the effect ends when the creature\'s power rises above the Old Man\'s, and does not start again when it drops back (ruling)', () => {
    const { s: s1, crab } = steal(board(), 'Test Small Crab');
    const s2 = resolveTop(cast(s1, 'Test Surge', [t(crab)]));
    expect(controllerOf(s2, crab)).toBe('p2');
    const s3 = resolveTop(cast(s2, 'Test Wither', [t(crab)]));
    expect(controllerOf(s3, crab)).toBe('p2');
  });
  it('the effect ends when the Old Man untaps (next untap step of its controller)', () => {
    const { s, crab } = steal(board(), 'Test Small Crab');
    let next = s;
    for (let i = 0; i < 300 && !(next.turn.number === 3 && next.turn.step === 'upkeep'); i++) {
      const d = next.pending;
      if (d?.kind === 'declareAttackers') next = answer(next, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') next = answer(next, { kind: 'declareBlockers', blocks: [] });
      else if (d?.kind === 'chooseObjects') next = answer(next, { kind: 'chooseObjects', ids: [] }); // untap everything
      else next = pass(next);
    }
    expect(next.turn.number).toBe(3);
    expect(controllerOf(next, crab)).toBe('p2');
  });
  it('negative: choosing not to untap the Old Man keeps the creature', () => {
    const { s, crab, old } = steal(board(), 'Test Small Crab');
    let next = s;
    for (let i = 0; i < 300 && !(next.turn.number === 3 && next.turn.step === 'upkeep'); i++) {
      const d = next.pending;
      if (d?.kind === 'declareAttackers') next = answer(next, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') next = answer(next, { kind: 'declareBlockers', blocks: [] });
      else if (d?.kind === 'chooseObjects') next = answer(next, { kind: 'chooseObjects', ids: [old] }); // keep the Old Man tapped
      else next = pass(next);
    }
    expect(next.turn.number).toBe(3);
    expect(controllerOf(next, crab)).toBe('p1');
  });
});

describe('Old Man of the Sea: a power change that wears off in cleanup ends the effect before the next untap step (CR 611.2b, 514.2)', () => {
  it('pumped Old Man steals a 3-power creature; when the pump ends, p2 has it back before untapping', () => {
    const s0 = scenario(['Island'], { defs: [OLD, SMALL, BIG, PUMP], p1: { battlefield: ['Test Brine Elder'], hand: ['Test Surge'] }, p2: { battlefield: [{ name: 'Test Big Crab', tapped: true }] } });
    const old = find(s0, 'Test Brine Elder', 'battlefield', 'p1'), crab = find(s0, 'Test Big Crab', 'battlefield', 'p2');
    const s1 = resolveTop(cast(s0, 'Test Surge', [t(old)]));
    const s2 = resolveTop(activate(s1, old, [t(crab)], /Gain control/));
    expect(controllerOf(s2, crab)).toBe('p1');
    let s = s2;
    for (let i = 0; i < 300 && !(s.turn.number === 2 && s.turn.step === 'upkeep'); i++) {
      const d = s.pending;
      if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (d?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [] });
      else s = pass(s);
    }
    expect(controllerOf(s, crab)).toBe('p2');
    expect(s.objects[crab]!.tapped).toBe(false); // untapped in its owner's untap step
  });
});
