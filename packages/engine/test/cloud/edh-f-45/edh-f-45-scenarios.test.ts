/**
 * Group F, round edh-f-45: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler, in
 * 4-player games (Alice, p1, is the active player of turn 1). Each group has its negative cases. CR cites are from memory (unverified).
 *
 *   CR 122.1, 603.4, 608.2c       "At the beginning of your upkeep, if ~ has five or more charge counters on it, remove all of them from it and create that many 3/1 red
 *                                 Elemental creature tokens with haste. Exile them at the beginning of the next end step." (Lightning Coils)
 */
import { describe, expect, it } from 'vitest';
import { card, find, full } from '../r4-cost/support';
import { getChars, type GameState } from '../../../src/index';
import { act as mpAct, answer, mpScenario } from '../../m12/rules/helpers';

interface Drive { yes?: boolean; target?: string; targets?: string[]; seen?: string[][]; pick?: string; picks?: string[] }
/** Resolve a four-player stack: costs are paid automatically, yes/no takes `yes` (default yes), a target is the card named `target` or the next name of `targets` ('' takes none; the first candidate otherwise). */
function resolve(s0: GameState, d: Drive = {}): GameState {
  let s = s0;
  for (let i = 0; i < 300 && (s.zones.stack.length > 0 || (s.pending != null && s.pending.kind !== 'priority')); i++) {
    const p = s.pending!;
    if (p.kind === 'priority') { s = mpAct(s, { type: 'pass', player: p.player }); continue; }
    if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    if (p.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes: d.yes ?? true }); continue; }
    if (p.kind === 'chooseObjects' && d.picks !== undefined) { s = answer(s, { kind: 'chooseObjects', ids: p.options.filter((id) => d.picks!.includes(s.objects[id]!.defId)) }); continue; }
    if (p.kind === 'chooseObjects') { const want = p.options.find((id) => s.objects[id]!.defId === d.pick) ?? p.options[0]!; s = answer(s, { kind: 'chooseObjects', ids: d.pick === '' ? [] : [want] }); continue; } // pick '' takes none
    if (p.kind === 'chooseTargets') {
      const ids = p.objects;
      d.seen?.push(ids.map((id) => s.objects[id]!.defId).sort());
      const want = d.targets !== undefined ? d.targets.shift() : d.target;
      if (want !== undefined && p.players.includes(want)) { s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: want }] as never }); continue; }
      const id = want === '' ? undefined : ids.find((x) => s.objects[x]!.defId === want) ?? ids[0];
      s = answer(s, { kind: 'chooseTargets', targets: (id === undefined ? [] : [{ kind: 'object', id }]) as never });
      continue;
    }
    if (p.kind === 'chooseOption') { s = answer(s, { kind: 'chooseOption', ids: [p.options[0]!.id] }); continue; } // "Choose an opponent."
    if (p.kind === 'order') { s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) }); continue; } // the owner arranges the cards (CR 401.4)
    throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const life = (s: GameState, p = 'p1'): number => s.players.find((x) => x.id === p)!.life;
const zoneOf = (s: GameState, name: string): string[] => Object.values(s.objects).filter((o) => o.defId === name).map((o) => o.zone).sort();
const castNamed = (s: GameState, name: string, d: Drive = {}): GameState => resolve(mpAct(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), d);

describe('CR 122.1, 603.4, 608.2c: "At the beginning of your upkeep, if ~ has five or more charge counters on it, remove all of them from it and create that many 3/1 red Elemental creature tokens with haste. Exile them at the beginning of the next end step." (Lightning Coils)', () => {
  const COILS = card('Test Coils', 'Artifact', 'At the beginning of combat on your turn, if Test Coils has five or more charge counters on it, remove all of them from it and create that many 3/1 red Elemental creature tokens with haste. Exile them at the beginning of the next end step.', '{0}');
  const defs = [COILS];
  /** `n` charge counters on the artifact; the game is played through the beginning of combat of p1's turn (the trigger of the synthetic card, which has the upkeep's wording but for its step). */
  const start = (n: number): GameState => {
    let s = mpScenario({ defs, zones: { p1: { battlefield: ['Test Coils'] } }, setup: (g) => { const id = g.zones.battlefield.find((x) => g.objects[x]!.defId === 'Test Coils')!; g.objects[id]!.counters['charge'] = n; } });
    for (let i = 0; i < 100 && !(s.pending?.kind === 'declareAttackers'); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = mpAct(s, { type: 'pass', player: p.player });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return s;
  };
  const tokens = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId.startsWith('token:')).map((id) => { const c = getChars(s, id); return `${c.colors.join('')} ${c.subtypes.join(' ')} ${c.power}/${c.toughness}${c.keywords.some((k) => k.keyword === 'haste') ? ' haste' : ''}`; });
  const charge = (s: GameState): number => s.objects[s.zones.battlefield.find((x) => s.objects[x]!.defId === 'Test Coils')!]!.counters['charge'] ?? 0;
  const toEnd = (s0: GameState): GameState => {
    let s = s0;
    for (let i = 0; i < 300 && s.turn.number === s0.turn.number && s.turn.step !== 'cleanup'; i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = mpAct(s, { type: 'pass', player: p.player });
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return s;
  };
  it('is full: the counters removed are those the intervening "if" counts', () => {
    expect(full(COILS)).toBe(true);
    expect(JSON.stringify(COILS.faces)).toContain('{"op":"removeCounters","from":{"ref":"self"},"kind":"charge","count":"all"');
  });
  it('six charge counters: all six are removed and six 3/1 red Elementals with haste are created; they are exiled at the next end step', () => {
    const s = start(6);
    expect([charge(s), tokens(s)]).toEqual([0, Array.from({ length: 6 }, () => 'R Elemental 3/1 haste')]);
    expect(tokens(toEnd(s))).toEqual([]);
  });
  it('negative: four charge counters: the ability does not trigger, the counters stay', () => {
    const s = start(4);
    expect([charge(s), tokens(s)]).toEqual([4, []]);
  });
});
