/**
 * The computer does not pay again for an ability whose only effect is one its target already has from that source this turn (Whirler Rogue: "Target
 * creature can't be blocked this turn"): a second copy changes nothing (CR 611.2a, 117.4).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const WHIRLER = compileCard({
  name: 'Whirler Rogue', layout: 'normal', mana_cost: '{2}{U}{U}', type_line: 'Creature — Human Rogue Artificer', colors: ['U'], power: '2', toughness: '2',
  oracle_text: "When this creature enters, create two 1/1 colorless Thopter artifact creature tokens with flying.\nTap two untapped artifacts you control: Target creature can't be blocked this turn.",
} as OracleCard);

/** Plays `steps` actions, the bot answering for `bot` and for the other player's decisions too (the other player only passes priority). */
function run(s0: GameState, bot: 'p1' | 'p2', steps = 600): { perTurn: Map<string, number>; s: GameState } {
  let s = s0;
  const perTurn = new Map<string, number>();
  for (let i = 0; i < steps && !s.result && s.pending; i++) {
    const p = s.pending;
    const v = viewFor(s, p.player);
    const a = p.player !== bot ? (p.kind === 'priority' ? { type: 'pass' as const, player: p.player } : chooseAction(v, v.pending!, 'o-' + i)) : chooseAction(v, v.pending!, 'w-' + i);
    if (a.type === 'activate') { const k = `${s.turn.number}`; perTurn.set(k, (perTurn.get(k) ?? 0) + 1); }
    const r = applyAction(s, a);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return { perTurn, s };
}

describe('the computer and an ability whose effect the target already has', () => {
  it('Whirler Rogue: "can\'t be blocked this turn" is given to one creature once a turn, not again and again', () => {
    const defs: CardDef[] = [WHIRLER];
    const s0 = scenario(['Island', 'Mind Stone', 'Grizzly Bears'], { defs, p1: { battlefield: ['Island', 'Island'] }, p2: { battlefield: ['Whirler Rogue', 'Grizzly Bears', ...Array(8).fill('Mind Stone')] } });
    const { perTurn, s } = run(s0, 'p2');
    expect(s.turn.number).toBeGreaterThan(4);
    // two creatures: each gets it at most once a turn (before the fix: four activations a turn, every artifact tapped, always the same target)
    expect(Math.max(0, ...perTurn.values())).toBeLessThanOrEqual(2);
  });
});
