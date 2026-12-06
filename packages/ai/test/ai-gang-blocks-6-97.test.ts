/**
 * Double blocks: a blocker in a fair trade goes beside another on a bigger attacker when that kills it for less, and no double block is made into the
 * opponent's open mana when one pump spell would let the attacker kill both blockers and live.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type CardDef, type ObjectId, type OracleCard } from '@openmtg/engine';
import { findAll, scenario } from '../../engine/test/m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../engine/test/m4/helpers';
import { chooseAction } from '../src/index';

const card = (name: string, text: string, p: string, t: string, cost: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: 'Creature — Beast', oracle_text: text, colors: [], power: p, toughness: t } as OracleCard);
const defs = [
  card('Attacking Giant', '', '5', '5', '{4}{G}'), card('Attacking Ogre', '', '3', '3', '{2}{G}'), card('Menacing Ogre', 'Menace', '3', '3', '{2}{G}'),
  card('Blocking Ogre', '', '3', '3', '{2}{G}'), card('Other Ogre', '', '3', '3', '{2}{G}'), card('Blocking Bear', '', '2', '2', '{1}{G}'),
];

function blocks(atk: string[], blk: string[], life: number, opts: { mana?: number; hand?: string[] } = {}): string[] {
  const lands = Array.from({ length: opts.mana ?? 0 }, () => 'Forest');
  const s0 = scenario(['Forest', 'Giant Growth'], { p1: { battlefield: [...atk, ...lands], hand: opts.hand ?? [] }, p2: { battlefield: blk }, defs, life });
  const ids = [...new Set(atk)].flatMap((n) => findAll(s0, n, 'battlefield', 'p1'));
  const s = passUntil(declareAttackers(toDeclareAttackers(s0), ids.map((x) => [x] as [ObjectId])), (x) => x.pending?.kind === 'declareBlockers', 'the declare blockers decision');
  const v = viewFor(s, 'p2');
  const a = chooseAction(v, v.pending!, 'ai-gang-blocks-6-97');
  if (a.type !== 'answer' || a.answer.kind !== 'declareBlockers') throw new Error('not a declaration');
  expect(applyAction(s, a).error).toBeUndefined();
  return a.answer.blocks.map((b) => `${s.objects[b.blocker]!.defId} -> ${s.objects[b.attacker]!.defId}`).sort();
}

describe('the computer double blocks well', () => {
  it('against a 5/5 and a 3/3 with two 3/3s and a 2/2: both 3/3s kill the 5/5 instead of one 3/3 trading with the 3/3', () => {
    expect(blocks(['Attacking Giant', 'Attacking Ogre'], ['Blocking Ogre', 'Other Ogre', 'Blocking Bear'], 20)).toEqual(['Blocking Ogre -> Attacking Giant', 'Other Ogre -> Attacking Giant']);
  });
  it('against a lone 5/5 with two 3/3s and the opponent tapped out: double blocks it', () => {
    expect(blocks(['Attacking Giant'], ['Blocking Ogre', 'Other Ogre'], 20)).toHaveLength(2);
  });
  it('against a lone 5/5 with two 3/3s and the opponent holding a card with mana open: no double block (a +2/+2 trick kills both)', () => {
    expect(blocks(['Attacking Giant'], ['Blocking Ogre', 'Other Ogre'], 20, { mana: 1, hand: ['Giant Growth'] })).toEqual([]);
  });
  it('a double block that a pump spell cannot turn around is still made into open mana (two 3/3s on a menace 3/3)', () => {
    expect(blocks(['Menacing Ogre'], ['Blocking Ogre', 'Other Ogre'], 20, { mana: 1, hand: ['Giant Growth'] })).toHaveLength(2);
  });
});
