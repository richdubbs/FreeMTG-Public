/**
 * Basilica Screecher (extort, CR 702.101a, 118.3): "Whenever you cast a spell, you may pay {W/B}. If you do, each opponent loses 1 life and you gain that
 * much life." With no untapped source of white or black mana the payment can't be made: the log line every player reads names the payer and speaks of
 * "their" mana sources, never "your".
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { castAuto, passBoth, scenario } from '../m3/scenario';

const SCREECHER = compileCard({ name: 'Basilica Screecher', layout: 'normal', mana_cost: '{1}{B}', type_line: 'Creature — Bat', oracle_text: 'Flying\nExtort (Whenever you cast a spell, you may pay {W/B}. If you do, each opponent loses 1 life and you gain that much life.)', colors: ['B'], keywords: ['Flying', 'Extort'], power: '1', toughness: '2' } as OracleCard) as CardDef;

describe('extort with no white or black mana left', () => {
  it('CR 118.3: the log names the payer and "their" mana sources', () => {
    let s: GameState = scenario(['Grizzly Bears', 'Forest'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Basilica Screecher', 'Forest', 'Forest', 'Forest'] }, defs: [SCREECHER] });
    s = castAuto(s, 'Grizzly Bears');
    s = passBoth(s);
    const line = s.log.map((e) => e.text).find((t) => /can't pay \{W\/B\}/.test(t));
    expect(line).toBe("The ability of Basilica Screecher resolves: Alice can't pay {W/B} with the mana they can produce. It needs {W/B} (white or black mana), but none of their untapped mana sources can make white or black mana.");
    expect(s.players.find((p) => p.id === 'p2')?.life).toBe(20);
  });
});
