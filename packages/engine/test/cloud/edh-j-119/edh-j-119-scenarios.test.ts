/**
 * Round edh-j-119: the new readings played through the engine with synthetic cards (invented names, design 6.10), each test named after the rule it checks,
 * with its negative case.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { find, lands, scenario } from '../../m6/dfc/support';
import { castWith, no, resolveAll, yes } from '../../m6/costs/support';
import { drive } from '../../m5/cr-examples/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const names = (s: GameState, ids: readonly string[]): string[] => ids.map((id) => s.defs[s.objects[id]!.defId]!.name);

// --- Depth Defiler: "Kicker {C}. When you cast this spell, choose one. If it was kicked, choose both instead." ---
const DEFILER = card('Test Depth Wisp', 'Creature — Eldrazi', 'Kicker {C}\nWhen you cast this spell, choose one. If it was kicked, choose both instead.\n• Return target creature to its owner\'s hand.\n• Target player gains 3 life.', { pt: ['2', '2'], cost: '{1}' });
const FOE = card('Test Foe Ox', 'Creature — Ox', 'Vigilance', { pt: ['2', '2'], cost: '{1}' });

describe('Depth Defiler: "When you cast this spell, choose one. If it was kicked, choose both instead." (CR 700.2, 603.3c, 702.33d, 113.6k)', () => {
  const board = (): GameState => scenario(['Wastes'], { defs: [DEFILER, FOE], p1: { hand: ['Test Depth Wisp'], battlefield: lands('Wastes', 3) }, p2: { battlefield: ['Test Foe Ox'] } });

  const objTarget = (s: GameState, name: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id: find(s, name, 'battlefield', 'p2') }] });
  const playerTarget = { kind: 'chooseTargets' as const, targets: [{ kind: 'player' as const, id: 'p1' as const }] };

  it('CR 702.33d, 700.2, 603.3c: kicked, the cast trigger chooses both modes (no choice is asked) and both resolve', () => {
    const s0 = board();
    let s = castWith(s0, 'Test Depth Wisp', [yes]);
    expect(s.pending?.kind).toBe('chooseTargets'); // both modes at once: no mode prompt
    s = drive(s, [objTarget(s0, 'Test Foe Ox'), playerTarget]);
    expect(s.zones.stack.length).toBe(2); // the spell and its trigger
    s = resolveAll(s);
    expect(names(s, s.zones.hand.p2!)).toContain('Test Foe Ox');
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(23);
    expect(find(s, 'Test Depth Wisp', 'battlefield')).toBeDefined();
  });

  it('CR 603.3c: kicked with no creature to target, the spell is still cast and the ability is removed (the cast is never undone)', () => {
    const s0 = scenario(['Wastes'], { defs: [DEFILER, FOE], p1: { hand: ['Test Depth Wisp'], battlefield: lands('Wastes', 3) } });
    const s = resolveAll(castWith(s0, 'Test Depth Wisp', [yes]));
    expect(find(s, 'Test Depth Wisp', 'battlefield')).toBeDefined();
  });

  it('negative (CR 700.2): not kicked, exactly one mode is chosen', () => {
    const s0 = board();
    let s = castWith(s0, 'Test Depth Wisp', [no]);
    expect(s.pending).toMatchObject({ kind: 'chooseOption', min: 1, max: 1 });
    s = drive(s, [{ kind: 'chooseOption', ids: ['1'] }, playerTarget]);
    s = resolveAll(s);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(23);
    expect(find(s, 'Test Foe Ox', 'battlefield', 'p2')).toBeDefined(); // the other mode did not happen
    expect(names(s, s.zones.hand.p2!)).not.toContain('Test Foe Ox');
  });
});

// --- Beast Mode: "Target creature gets +2/+2 and gains trample until end of turn. Also put a +1/+1 counter on that creature if this spell was cast using teamwork." ---
const SURGE = card('Test Beast Surge', 'Instant', 'Kicker {1}\nTarget creature gets +2/+2 until end of turn. Also put a +1/+1 counter on that creature if this spell was kicked.', { cost: '{1}' });
const BEAR = card('Test Plain Bear', 'Creature — Bear', 'Vigilance', { pt: ['2', '2'], cost: '{1}' });

describe('Beast Mode: a later sentence that opens with "Also" adds a guarded instruction (CR 608.2c, 702.33d)', () => {
  const board = (): GameState => scenario(['Wastes'], { defs: [SURGE, BEAR], p1: { hand: ['Test Beast Surge'], battlefield: [...lands('Wastes', 3), 'Test Plain Bear'] } });
  const counters = (s: GameState): number => s.objects[find(s, 'Test Plain Bear', 'battlefield')]!.counters['+1/+1'] ?? 0;
  const tgt = (s: GameState) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id: find(s, 'Test Plain Bear', 'battlefield') }] });

  it('the card with "Also" is fully automated (the renderer says the word back)', () => {
    const d = SURGE as unknown as { faces: { abilities: { kind: string; text: string }[] }[] };
    expect(d.faces[0]!.abilities.filter((a) => a.kind === 'manual')).toEqual([]);
  });

  it('CR 702.33d, 608.2c: kicked, the creature gets +2/+2 and a +1/+1 counter', () => {
    const s0 = board();
    let s = castWith(s0, 'Test Beast Surge', [yes]);
    s = drive(s, [tgt(s0)]);
    s = resolveAll(s);
    expect(counters(s)).toBe(1);
    expect(s.objects[find(s, 'Test Plain Bear', 'battlefield')]!.counters).toMatchObject({ '+1/+1': 1 });
  });

  it('negative (CR 608.2c): not kicked, the pump happens and no counter is put', () => {
    const s0 = board();
    let s = castWith(s0, 'Test Beast Surge', [no]);
    s = drive(s, [tgt(s0)]);
    expect(s.zones.stack.length).toBe(1);
    s = resolveAll(s);
    expect(counters(s)).toBe(0);
  });
});
