/**
 * Two umbra armor Auras on the computer's creature (CR 702.89a, 616.1; cites from memory, unverified): it chooses which one applies, and the one applied is
 * destroyed. It gives up the cheaper Aura and keeps the better one.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState, type ObjectId, type OracleCard } from '@openmtg/engine';
import { findAll, pass, put, scenario } from '../../engine/test/m3/scenario';
import { cast } from '../../engine/test/cloud/cmd3/helpers';
import { chooseAction } from '../src/index';

const C = (name: string, cost: string, type: string, text: string, p?: string, t?: string): CardDef =>
  compileCard({ layout: 'normal', colors: [], name, mana_cost: cost, type_line: type, oracle_text: text, ...(p ? { power: p, toughness: t } : {}) } as OracleCard);
const UA = 'Umbra armor (If enchanted creature would be destroyed, instead remove all damage from it and destroy this Aura.)';
const DEFS = [
  C('Hyena Umbra', '{W}', 'Enchantment — Aura', `Enchant creature\nEnchanted creature gets +1/+1 and has first strike.\n${UA}`),
  C('Snake Umbra', '{2}{G}', 'Enchantment — Aura', `Enchant creature\nEnchanted creature gets +1/+1 and has "Whenever this creature deals damage to an opponent, you may draw a card."\n${UA}`),
  C('Murder', '{1}{B}{B}', 'Instant', 'Destroy target creature.'),
  C('Grizzly Bears', '{1}{G}', 'Creature — Bear', '', '2', '2'),
];
function attach(s: GameState, aura: string, host: ObjectId): ObjectId {
  const a = put(s, 'p2', 'battlefield', aura);
  (s.objects[a] as { attachedTo?: ObjectId }).attachedTo = host;
  return a;
}

describe('the computer chooses which umbra armor applies', () => {
  for (const order of [['Hyena Umbra', 'Snake Umbra'], ['Snake Umbra', 'Hyena Umbra']] as const) {
    it(`gives up Hyena Umbra and keeps Snake Umbra (attached in the order ${order.join(', ')})`, () => {
      let s = scenario(['Swamp', 'Swamp', 'Swamp'], { p1: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Grizzly Bears'] }, defs: DEFS });
      const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p2')[0]!;
      const ids = Object.fromEntries(order.map((n) => [n, attach(s, n, bears)]));
      s = cast(s, 'Murder', { targets: [{ kind: 'object', id: bears }] });
      for (let i = 0; i < 6 && s.pending?.kind === 'priority'; i++) s = pass(s);
      expect(s.pending?.kind).toBe('chooseReplacement');
      const v = viewFor(s, 'p2');
      const a = chooseAction(v, v.pending!, 'umbras');
      if (a.type !== 'answer' || a.answer.kind !== 'chooseReplacement') throw new Error('not an answer');
      expect(a.answer.id).toContain(ids['Hyena Umbra']!);
    });
  }
});
