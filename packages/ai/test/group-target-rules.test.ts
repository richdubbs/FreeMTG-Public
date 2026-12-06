/**
 * The bot's target answers keep the rules on a whole set of targets (CR 115.1, 601.2c): "total mana value 3 or less" (Call of the Death-Dweller), and an
 * opponent's Flagbearer that must be among them if able (Standard Bearer, CR 601.2c, 602.2b). Each game is driven by the bot for both players until the
 * spell has resolved; no answer may be refused.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, viewFor, type GameState } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const LANDS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];

/** Drive both seats with the bot; returns the answers the bot gave to `kind` decisions. Throws on any refused action. */
function drive(start: GameState, card: string, steps = 40): { answers: unknown[]; cast: boolean; s: GameState } {
  let s = start;
  const answers: unknown[] = [];
  let cast = false;
  for (let n = 0; n < steps && s.pending; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const a = chooseAction(v, v.pending!, `k${n}`);
    if (a.type === 'answer') answers.push({ kind: d.kind, answer: a.answer });
    if (a.type === 'cast' && s.objects[a.card]?.defId !== undefined && s.defs[s.objects[a.card]!.defId]?.name === card) cast = true;
    const r = applyAction(s, a);
    if (r.error) throw new Error(`${d.kind}: ${r.error.message}`);
    s = r.state;
    if (cast && s.zones.stack.length === 0) break;
  }
  return { answers, cast, s };
}

describe('the bot keeps group target rules', () => {
  it('Call of the Death-Dweller: two graveyard creatures with total mana value 3 or less', () => {
    const card = 'Call of the Death-Dweller';
    const s = scenario([card, ...LANDS, 'Black Knight', 'Hill Giant', 'Llanowar Elves'], { stops: AI_STOPS,
      p1: { hand: [card], graveyard: ['Black Knight', 'Hill Giant', 'Llanowar Elves'], battlefield: [...LANDS, ...LANDS] }, p2: { battlefield: [...LANDS] } });
    const r = drive(s, card);
    expect(r.cast).toBe(true);
    const t = r.answers.find((x) => (x as { kind: string }).kind === 'chooseTargets') as { answer: { targets: { id: string }[] } };
    const mv: Record<string, number> = { 'Black Knight': 2, 'Hill Giant': 4, 'Llanowar Elves': 1 };
    const total = t.answer.targets.reduce((n, x) => n + mv[s.defs[s.objects[x.id]!.defId]!.name]!, 0);
    expect(t.answer.targets.length).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(3);
  });

  it('Standard Bearer: a spell of its opponent targets the Flagbearer when it can', () => {
    const card = 'Lightning Bolt';
    const s = scenario([card, ...LANDS, 'Standard Bearer', 'Hill Giant'], { stops: AI_STOPS,
      p1: { hand: [card], battlefield: [...LANDS] }, p2: { battlefield: ['Standard Bearer', 'Hill Giant', ...LANDS] } });
    const r = drive(s, card);
    expect(r.cast).toBe(true);
    const t = r.answers.find((x) => (x as { kind: string }).kind === 'chooseTargets') as { answer: { targets: { kind: string; id: string }[] } };
    expect(t.answer.targets.map((x) => (x.kind === 'object' ? s.defs[s.objects[x.id]!.defId]!.name : x.id))).toEqual(['Standard Bearer']);
  });
});
