/**
 * A concession by the player whose pass started a resolution: the pass has happened, so the resolution goes on from where it was without the player who left,
 * and the answers the other players already gave are kept (CR 104.3a, 800.4a; cited from memory), as when any other player concedes.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type GameState, type OracleCard } from '../../src/index';
import { find, mpScenario } from '../m12/rules/helpers';

const FLESHBAG = compileCard({ layout: 'normal', name: 'Fleshbag Marauder', mana_cost: '{2}{B}', type_line: 'Creature — Zombie Warrior', power: '3', toughness: '1', colors: ['B'],
  oracle_text: 'When this creature enters, each player sacrifices a creature.' } as OracleCard);

const WATCHER = compileCard({ layout: 'normal', name: 'Test Watcher', mana_cost: '{2}', type_line: 'Enchantment', colors: [],
  oracle_text: 'Whenever another creature leaves the battlefield, you gain 1 life.' } as OracleCard);

/** Fleshbag Marauder's trigger resolving: Alice and Bob have chosen their sacrifice, Carol is asked; the suspended action is Dan's pass. */
function atCarol(extra: string[] = []): { s: GameState; alice: string; bob: string } {
  const both = ['Grizzly Bears', 'Hill Giant'];
  const s0 = mpScenario({ cards: ['Swamp', ...both], defs: [FLESHBAG, WATCHER], zones: {
    p1: { hand: ['Fleshbag Marauder'], battlefield: ['Swamp', 'Swamp', 'Swamp', ...both, ...extra] }, p2: { battlefield: both }, p3: { battlefield: both }, p4: { battlefield: both } } });
  let s = applyAction(s0, { type: 'cast', player: 'p1', card: find(s0, 'Fleshbag Marauder', 'hand', 'p1') }).state;
  s = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'payCost', auto: true } }).state;
  for (let guard = 0; s.pending!.kind === 'priority' && guard < 20; guard++) s = applyAction(s, { type: 'pass', player: s.pending!.player }).state;
  const sac = (t: GameState, pick: (ids: string[]) => string): { t: GameState; id: string } => {
    const d = t.pending!;
    if (d.kind !== 'chooseObjects') throw new Error(`expected a sacrifice, got ${d.kind}`);
    const id = pick(d.options);
    return { t: applyAction(t, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'chooseObjects', ids: [id] } }).state, id };
  };
  expect(s.pending?.player).toBe('p1');
  const a = sac(s, (ids) => ids.find((x) => s.objects[x]!.defId === 'Hill Giant')!);
  const b = sac(a.t, (ids) => ids.find((x) => a.t.objects[x]!.defId === 'Hill Giant')!);
  expect(b.t.pending?.player).toBe('p3');
  expect(b.t.suspended?.action).toMatchObject({ type: 'pass', player: 'p4' });
  return { s: b.t, alice: a.id, bob: b.id };
}

describe('the last passer concedes during the resolution it started', () => {
  it('the answers already given are kept and Carol is still the one asked', () => {
    const { s } = atCarol();
    const r = applyAction(s, { type: 'concede', player: 'p4' });
    expect(r.error).toBeUndefined();
    const t = r.state;
    expect(t.players.find((p) => p.id === 'p4')!.hasLost).toBe(true);
    expect(t.pending?.kind).toBe('chooseObjects');
    expect(t.pending?.player).toBe('p3');
    // Carol answers: the resolution ends with the choices Alice and Bob made
    const d = t.pending!;
    if (d.kind !== 'chooseObjects') throw new Error('no choice');
    const u = applyAction(t, { type: 'answer', player: 'p3', decisionId: d.id, answer: { kind: 'chooseObjects', ids: [d.options[0]!] } }).state;
    expect(u.pending?.kind).toBe('priority');
    const giants = (p: string) => u.zones.graveyard[p]!.filter((id) => u.objects[id]!.defId === 'Hill Giant').length;
    expect(giants('p1')).toBe(1);
    expect(giants('p2')).toBe(1);
    expect(u.log.filter((l) => /Fleshbag Marauder.*triggers|each player sacrifices/i.test(l.text)).length).toBeGreaterThan(0);
  });

  it('the concession causes triggers (the leaver\'s creatures leave): they wait until the resolution is over, and the answers already given are kept', () => {
    const { s } = atCarol(['Test Watcher']);
    const r = applyAction(s, { type: 'concede', player: 'p4' });
    expect(r.error).toBeUndefined();
    const t = r.state;
    expect(t.players.find((p) => p.id === 'p4')!.hasLost).toBe(true);
    expect(t.pending?.kind).toBe('chooseObjects');
    expect(t.pending?.player).toBe('p3');
    expect(t.zones.stack.some((id) => t.objects[id]!.stack?.kind === 'triggered' && t.objects[id]!.stack?.sourceId !== undefined && t.objects[t.objects[id]!.stack!.sourceId!]?.defId === 'Test Watcher')).toBe(false);
    const d = t.pending!;
    if (d.kind !== 'chooseObjects') throw new Error('no choice');
    const u = applyAction(t, { type: 'answer', player: 'p3', decisionId: d.id, answer: { kind: 'chooseObjects', ids: [d.options[0]!] } }).state;
    const giants = (p: string) => u.zones.graveyard[p]!.filter((id) => u.objects[id]!.defId === 'Hill Giant').length;
    expect(giants('p1')).toBe(1);
    expect(giants('p2')).toBe(1);
    // nobody chose a sacrifice twice, and the Watcher's triggers come after the resolution
    const lines = u.log.map((l) => l.text);
    expect(lines.filter((l) => l === 'Alice sacrifices Hill Giant.').length).toBe(1);
    expect(lines.filter((l) => l === 'Bob sacrifices Hill Giant.').length).toBe(1);
    const resolved = lines.indexOf('The ability of Fleshbag Marauder resolves.');
    expect(resolved).toBeGreaterThan(0);
    expect(lines.slice(0, resolved).some((l) => /puts Test Watcher's triggered ability on the stack/.test(l))).toBe(false);
    expect(u.pending).not.toBeNull();
  });

  it('negative: another player (Carol) conceding keeps the answers too, as before', () => {
    const { s } = atCarol();
    const t = applyAction(s, { type: 'concede', player: 'p3' }).state;
    expect(t.suspended?.answers.length).toBe(2);
    expect(t.pending?.player).toBe('p4');
  });
});
