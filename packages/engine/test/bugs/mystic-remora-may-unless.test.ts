/**
 * Mystic Remora (CR 118.12a, 608.2d): "Whenever an opponent casts a noncreature spell, you may draw a card unless that player pays {4}." On the opponent's
 * turn the caster decides first whether to pay; only when they don't is Remora's controller asked whether to draw.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { compileCard, type OracleCard } from '../../src/index';
import { castAuto, pass, scenario } from '../m3/scenario';

const REMORA = compileCard({ name: 'Mystic Remora', layout: 'normal', mana_cost: '{U}', type_line: 'Enchantment', oracle_text: 'Cumulative upkeep {1} (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)\nWhenever an opponent casts a noncreature spell, you may draw a card unless that player pays {4}.', colors: ['U'], keywords: ['Cumulative upkeep'] } as OracleCard);

describe('Mystic Remora on the opponent\'s turn', () => {
  it('the caster who cannot pay {4}: Remora\'s controller is asked whether to draw', () => {
    let s: GameState = scenario(['Lightning Bolt', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Mystic Remora'] }, defs: [REMORA] });
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never] });
    for (let i = 0; i < 6 && s.pending?.kind === 'priority'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.player).toBe('p2');
    expect((s.pending as { prompt: string }).prompt).toMatch(/you may draw a card unless that player pays \{4\}/);
    expect(s.log.some((l) => /can't pay \{4\}/.test(l.text))).toBe(true);
  });
});
