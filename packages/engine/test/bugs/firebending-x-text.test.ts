/**
 * CR 702.189a: "Firebending X, where X is this creature's power" means "Whenever this creature attacks, add X {R}." The trigger's log line keeps the mana
 * symbol with the X ("add X {R}, where X is Firebending Student's power"), not after the where-clause; a number reads "add 1 {R}" as before.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, find, pass, scenario } from '../m3/scenario';

const card = (name: string, text: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{1}{R}', type_line: 'Creature — Human Monk', oracle_text: text, colors: ['R'], keywords: ['Firebending'], power: '1', toughness: '2' } as OracleCard);
const STUDENT = card('Firebending Student', 'Prowess (Whenever you cast a noncreature spell, this creature gets +1/+1 until end of turn.)\nFirebending X, where X is this creature\'s power. (Whenever this creature attacks, add X {R}. This mana lasts until end of combat.)');
const SAGES = card('Fire Sages', 'Firebending 1 (Whenever this creature attacks, add {R}. This mana lasts until end of combat.)\n{1}{R}{R}: Put a +1/+1 counter on this creature.');

function attackLine(def: CardDef): string | undefined {
  let s: GameState = scenario([], { p1: { battlefield: [def.name] }, defs: [def] });
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, def.name, 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
  return s.log.find((l) => / triggers: Whenever .* attacks, add /.test(l.text))?.text;
}

describe('the firebending trigger text', () => {
  it('Firebending X, where X is its power: "add X {R}, where X is ..."', () => {
    expect(attackLine(STUDENT)).toMatch(/triggers: Whenever Firebending Student attacks, add X \{R\}, where X is Firebending Student's power\. /);
  });
  it('Firebending 1: "add 1 {R}"', () => {
    expect(attackLine(SAGES)).toMatch(/triggers: Whenever Fire Sages attacks, add 1 \{R\}\. /);
  });
});
