/**
 * Blocks after a forced chump block (CR 509.1, 704.5a): the creatures the survival blocks leave free still make the blocks that cost nothing, and a chump
 * blocker that a bigger blocker makes useless against a trampler (CR 702.19b) is not thrown away.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type CardDef, type GameState, type ObjectId, type OracleCard } from '@openmtg/engine';
import { findAll, scenario } from '../../engine/test/m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../engine/test/m4/helpers';
import { chooseAction } from '../src/index';

const card = (name: string, text: string, p: string, t: string, cost: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: 'Creature — Beast', oracle_text: text, colors: [], power: p, toughness: t } as OracleCard);
const defs = [
  card('Attacking Bear', '', '2', '2', '{2}'), card('Attacking Giant', '', '5', '5', '{5}'), card('Attacking Pup', '', '1', '1', '{1}'),
  card('Trampling Wurm', 'Trample', '6', '6', '{5}'), card('Blocking Ogre', '', '3', '3', '{3}'), card('Blocking Elk', '', '4', '4', '{4}'),
  card('Blocking Squirrel', '', '1', '1', '{1}'),
];

function blocks(atk: string[], blk: string[], life: number): { s: GameState; named: (id: ObjectId) => string; out: { blocker: ObjectId; attacker: ObjectId }[] } {
  const s0 = scenario([], { p1: { battlefield: atk }, p2: { battlefield: blk }, defs, life });
  const ids = [...new Set(atk)].flatMap((n) => findAll(s0, n, 'battlefield', 'p1'));
  const s = passUntil(declareAttackers(toDeclareAttackers(s0), ids.map((x) => [x] as [ObjectId])), (x) => x.pending?.kind === 'declareBlockers', 'the declare blockers decision');
  const v = viewFor(s, 'p2');
  const a = chooseAction(v, v.pending!, 'ai-blocks-5-07');
  if (a.type !== 'answer' || a.answer.kind !== 'declareBlockers') throw new Error('not a declaration');
  expect(applyAction(s, a).error).toBeUndefined();
  return { s, named: (id) => s.objects[id]!.defId!, out: a.answer.blocks };
}

describe('the computer blocks sensibly after it must chump block', () => {
  it('at 5 life against a 5/5, a 2/2 and a 1/1: the 1/1 chumps the 5/5 and the 3/3 still blocks a small attacker it kills and survives', () => {
    const { named, out } = blocks(['Attacking Giant', 'Attacking Bear', 'Attacking Pup'], ['Blocking Ogre', 'Blocking Squirrel'], 5);
    const pairs = out.map((b) => `${named(b.blocker)} -> ${named(b.attacker)}`).sort();
    expect(pairs).toContain('Blocking Squirrel -> Attacking Giant');
    expect(pairs.some((p) => p === 'Blocking Ogre -> Attacking Bear' || p === 'Blocking Ogre -> Attacking Pup'), pairs.join(', ')).toBe(true);
  });
  it('at 5 life against a 6/6 trampler: the 4/4 alone keeps it alive (2 tramples over), so the 1/1 does not die beside it for nothing', () => {
    const { named, out } = blocks(['Trampling Wurm'], ['Blocking Elk', 'Blocking Squirrel'], 5);
    expect(out.map((b) => named(b.blocker))).toEqual(['Blocking Elk']);
  });
  it('at 1 life against the 6/6 trampler: both block, since the 4/4 alone lets 2 through', () => {
    const { out } = blocks(['Trampling Wurm'], ['Blocking Elk', 'Blocking Squirrel'], 1);
    expect(out.length).toBe(2);
  });
});
