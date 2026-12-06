/**
 * Abilities a permanent loses are shown on it, as the picture still prints them (CR 613.1f): a resolved effect says what it takes away, from which card and
 * for how long ("Loses flying until end of turn (Canopy Claws)"; Turn to Frog's "loses all abilities ... with base power and toughness 1/1", CR 613.4b),
 * and the zoom lists the printed keywords a permanent no longer has when it keeps others ("All creatures lose flying" on a flier with vigilance).
 * Real Oracle wordings, driven with the real engine.
 */
import type { CardDef, DecisionAnswer, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { lastingMarkers } from '../../src/board/lasting';
import { charsOf, defOf } from '../../src/board/model';
import { currentCharsLines } from '../../src/cards/objectStatus';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Serra Angel', 'Creature — Angel', 'Flying\nVigilance', ['4', '4']),
  card('Wind Drake', 'Creature — Drake', 'Flying', ['2', '2']),
  card('Canopy Claws', 'Instant', 'Target creature loses flying until end of turn.'),
  card('Turn to Frog', 'Instant', 'Until end of turn, target creature loses all abilities and becomes a blue Frog with base power and toughness 1/1.'),
  card('Gravity Sphere', 'World Enchantment', 'All creatures lose flying.'),
  card('Giant Growth', 'Instant', 'Target creature gets +3/+3 until end of turn.'),
];

function play(s: GameState, label: string, target?: ObjectId): GameState {
  s = act(s, legal(s, 'p1').find((a) => a.label.includes(label))!.action);
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target! }] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${s.pending.kind}`);
  }
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}
function start(creature: string, spell: string): { s: GameState; id: ObjectId } {
  let s = scenario([], { p1: { battlefield: [creature], hand: [spell] }, defs: DEFS });
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return { s, id: find(s, creature, 'battlefield', 'p1') };
}
const lasting = (v: GameView, id: ObjectId) => lastingMarkers(v, v.objects[id]!).map((m) => m.text);
const zoom = (v: GameView, id: ObjectId) => { const o = v.objects[id]!; return currentCharsLines(o, defOf(v, o), charsOf(v, o), v.chars?.[id]).map((l) => l.text); };

describe('abilities a permanent lost are shown on it (CR 613.1f)', () => {
  it('Canopy Claws on Serra Angel: both players see it lost flying, from Canopy Claws, until end of turn; the zoom says flying is gone', () => {
    let { s, id } = start('Serra Angel', 'Canopy Claws');
    s = play(s, 'Canopy Claws', id);
    for (const p of ['p1', 'p2'] as const) {
      const v = viewFor(s, p);
      expect(lasting(v, id)).toContain('Loses flying until end of turn (Canopy Claws)');
      expect(zoom(v, id)).toContain('Lost: Flying');
      expect(zoom(v, id).join(' ')).not.toMatch(/Vigilance/);
    }
  });

  it('Turn to Frog: says it loses all abilities and has base power and toughness 1/1 until end of turn, and names Turn to Frog (CR 613.4b)', () => {
    let { s, id } = start('Wind Drake', 'Turn to Frog');
    s = play(s, 'Turn to Frog', id);
    const v = viewFor(s, 'p2');
    expect(lasting(v, id)).toContain('Loses all abilities, base power and toughness 1/1 until end of turn (Turn to Frog)');
    expect(zoom(v, id)).toContain('Has none of its printed abilities');
  });

  it('Gravity Sphere (a static ability): the zoom of Serra Angel lists flying as lost and keeps vigilance unmentioned', () => {
    let { s, id } = start('Serra Angel', 'Gravity Sphere');
    s = play(s, 'Gravity Sphere');
    expect(zoom(viewFor(s, 'p2'), id)).toEqual(['Lost: Flying']);
  });

  it('nothing lost, nothing said: a pump keeps its own wording', () => {
    let { s, id } = start('Serra Angel', 'Giant Growth');
    s = play(s, 'Giant Growth', id);
    const v = viewFor(s, 'p1');
    expect(lasting(v, id)).toEqual(['+3/+3 until end of turn (Giant Growth)']);
    expect(zoom(v, id)).toEqual([]);
  });
});
