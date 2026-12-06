/**
 * Requirements that a restriction leaves unobeyable (CR 506.5, 508.1c-d, 509.1b-c): Mogg Flunkies ("can't attack or block alone") is the computer's only
 * creature under Grand Melee ("All creatures attack / block each combat if able"). The most requirements that can be obeyed is 0, so its answer is no
 * attack and no block, and the engine accepts it.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type CardDef, type OracleCard } from '@openmtg/engine';
import { findAll, scenario } from '../../engine/test/m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../engine/test/m4/helpers';
import { chooseAction } from '../src/index';

const card = (name: string, text: string, p: string | undefined, t: string | undefined, cost: string, type: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], power: p, toughness: t } as OracleCard);
const defs = [
  card('Mogg Flunkies', "This creature can't attack or block alone.", '3', '3', '{1}{R}', 'Creature — Goblin'),
  card('Grand Melee', 'All creatures attack each combat if able.\nAll creatures block each combat if able.', undefined, undefined, '{3}{R}', 'Enchantment'),
  card('Grizzly Bears', '', '2', '2', '{1}{G}', 'Creature — Bear'),
];

describe('the computer with a lone Mogg Flunkies under Grand Melee', () => {
  it('declares no attack (a lone attack is refused; 0 requirements can be obeyed)', () => {
    const s = toDeclareAttackers(scenario([], { p1: { battlefield: [{ name: 'Mogg Flunkies', since: 0 }, 'Grand Melee'] }, p2: { battlefield: ['Grizzly Bears'] }, defs }));
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, 'ai-10-63');
    expect(a.type === 'answer' && a.answer.kind === 'declareAttackers' ? a.answer.attacks : null).toEqual([]);
    expect(applyAction(s, a).error).toBeUndefined();
  });
  it('declares no block when the Flunkies would block alone', () => {
    const s0 = scenario([], { p1: { battlefield: [{ name: 'Grizzly Bears', since: 0 }] }, p2: { battlefield: ['Mogg Flunkies', 'Grand Melee'] }, defs });
    const s = passUntil(declareAttackers(toDeclareAttackers(s0), [[findAll(s0, 'Grizzly Bears', 'battlefield', 'p1')[0]!]]), (x) => x.pending?.kind === 'declareBlockers', 'blockers');
    const v = viewFor(s, 'p2');
    const a = chooseAction(v, v.pending!, 'ai-10-63');
    expect(a.type === 'answer' && a.answer.kind === 'declareBlockers' ? a.answer.blocks : null).toEqual([]);
    expect(applyAction(s, a).error).toBeUndefined();
  });
});
