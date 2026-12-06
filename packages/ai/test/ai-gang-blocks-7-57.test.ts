/**
 * Blocks against keyword attackers: deathtouch and first strike are not met with the best creature, menace gets two blockers or none, a trampler is
 * chumped with enough toughness to live, chump blocks only when the damage is lethal, and two creatures kill a lifelink attacker when the trade is good.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type CardDef, type ObjectId, type OracleCard } from '@openmtg/engine';
import { findAll, scenario } from '../../engine/test/m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../engine/test/m4/helpers';
import { chooseAction } from '../src/index';

const card = (name: string, text: string, p: string, t: string, cost: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: 'Creature — Beast', oracle_text: text, colors: [], power: p, toughness: t } as OracleCard);
const kws: Record<string, string> = { V: '', D: 'Deathtouch', F: 'First strike', L: 'Lifelink', T: 'Trample', M: 'Menace', S: 'Double strike', I: 'Infect', X: 'Deathtouch, trample', Y: 'First strike, deathtouch', Z: 'Indestructible' };
const defs: CardDef[] = [];
const names = new Set<string>();
function c(spec: string, side: string, i: number): string {
  // spec like "D2/2"
  const k = spec[0]!; const [p, t] = spec.slice(1).split('/');
  const n = `${side}${i} ${spec}`;
  if (!names.has(n)) { names.add(n); defs.push(card(n, kws[k]!, p!, t!, `{${Math.max(0, Number(p) + Number(t) - 2 >> 1)}}{G}`)); }
  return n;
}
function blocks(atk: string[], blk: string[], life: number, oppLife = 20): string {
  const an = atk.map((x, i) => c(x, 'A', i)); const bn = blk.map((x, i) => c(x, 'B', i));
  const s0 = scenario(['Forest'], { p1: { battlefield: an }, p2: { battlefield: bn }, defs, life });
  s0.players.find((p) => p.id === 'p2')!.life = life; s0.players.find((p) => p.id === 'p1')!.life = oppLife;
  const ids = an.flatMap((n) => findAll(s0, n, 'battlefield', 'p1'));
  const s = passUntil(declareAttackers(toDeclareAttackers(s0), ids.map((x) => [x] as [ObjectId])), (x) => x.pending?.kind === 'declareBlockers', 'blk');
  const v = viewFor(s, 'p2');
  const a = chooseAction(v, v.pending!, 'ai-gang-blocks-7-57');
  if (a.type !== 'answer' || a.answer.kind !== 'declareBlockers') throw new Error('not a declaration');
  const err = applyAction(s, a).error;
  return (err ? 'ILLEGAL ' : '') + a.answer.blocks.map((b) => `${s.objects[b.blocker]!.defId} -> ${s.objects[b.attacker]!.defId}`).sort().join('; ');
}
const cases: [string, string[], string[], number, number, string][] = [
  ['a deathtouch 1/1 is traded with the 1/1, not the 5/5', ['D1/1'], ['V5/5', 'V1/1'], 20, 20, 'B1 V1/1 -> A0 D1/1'],
  ['a deathtouch 1/1 is not blocked by a lone 5/5', ['D1/1'], ['V5/5'], 20, 20, ''],
  ['a first strike deathtouch 2/2 is not blocked at all', ['Y2/2'], ['V5/5', 'V1/1'], 20, 20, ''],
  ['a first strike 3/3 is blocked by the 4/4 that survives it', ['F3/3'], ['V2/2', 'V4/4'], 20, 20, 'B1 V4/4 -> A0 F3/3'],
  ['a first strike blocker kills a deathtouch 1/1 first', ['D1/1'], ['F2/2', 'V1/1'], 20, 20, 'B0 F2/2 -> A0 D1/1'],
  ['a lethal menace 3/3 gets two blockers', ['M3/3'], ['V5/5', 'V1/1'], 3, 20, 'B0 V5/5 -> A0 M3/3; B1 V1/1 -> A0 M3/3'],
  ['a lethal 6/6 trampler is chumped by the 2/2, enough to live (not the 1/1, which lets 5 through)', ['T6/6'], ['V1/1', 'V2/2'], 5, 20, 'B1 V2/2 -> A0 T6/6'],
  ['a lethal 8/8 trampler needs all three blockers', ['T8/8'], ['V1/1', 'V1/1', 'V3/3'], 4, 20, 'B0 V1/1 -> A0 T8/8; B1 V1/1 -> A0 T8/8; B2 V3/3 -> A0 T8/8'],
  ['a 5/5 is not chumped at 20 life', ['V5/5'], ['V1/1'], 20, 20, ''],
  ['a lethal 5/5 is chumped', ['V5/5'], ['V1/1'], 5, 20, 'B0 V1/1 -> A0 V5/5'],
  ['two lethal 3/3s: one chump is enough', ['V3/3', 'V3/3'], ['V1/1', 'V1/1'], 5, 20, 'B0 V1/1 -> A0 V3/3'],
  ['a lifelink 5/5 is killed by two 3/3s while the opponent is low', ['L5/5'], ['V3/3', 'V3/3'], 20, 2, 'B0 V3/3 -> A0 L5/5; B1 V3/3 -> A0 L5/5'],
];
describe('the computer blocks keyword attackers sensibly', () => {
  for (const [name, a, b, l, o, want] of cases) it(name, () => { expect(blocks(a, b, l, o)).toBe(want); });
});
