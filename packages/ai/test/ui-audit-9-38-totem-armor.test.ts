/**
 * Umbra armor (CR 702.89a: "If enchanted creature would be destroyed, instead remove all damage from it and destroy this Aura"): the computer counts it.
 *  - a destroy spell or lethal damage aimed at a creature wearing an umbra only destroys the umbra: it takes an equal creature that would really die;
 *  - a blocker that would "trade" with an umbra-wearing attacker dies alone, so it does not block it.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type CardDef, type GameState, type ObjectId, type OracleCard } from '@openmtg/engine';
import { findAll, put, scenario } from '../../engine/test/m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../engine/test/m4/helpers';
import { chooseAction } from '../src/index';

const C = (name: string, cost: string, type: string, text: string, p?: string, t?: string): CardDef =>
  compileCard({ layout: 'normal', colors: [], name, mana_cost: cost, type_line: type, oracle_text: text, ...(p ? { power: p, toughness: t } : {}) } as OracleCard);
const UA = 'Umbra armor (If enchanted creature would be destroyed, instead remove all damage from it and destroy this Aura.)';
const DEFS = [
  C('Hyena Umbra', '{W}', 'Enchantment — Aura', `Enchant creature\nEnchanted creature gets +1/+1 and has first strike.\n${UA}`),
  C('Spider Umbra', '{G}', 'Enchantment — Aura', `Enchant creature\nEnchanted creature gets +1/+1 and has reach. (It can block creatures with flying.)\n${UA}`),
  C('Murder', '{1}{B}{B}', 'Instant', 'Destroy target creature.'),
  C('Lightning Bolt', '{R}', 'Instant', 'Lightning Bolt deals 3 damage to any target.'),
  C('Grizzly Bears', '{1}{G}', 'Creature — Bear', '', '2', '2'),
  C('Hill Giant', '{3}{R}', 'Creature — Giant', '', '3', '3'),
];
const texts = (s: GameState): string[] => s.log.map((l) => (l as { text: string }).text);
function attach(s: GameState, aura: string, host: string, who: 'p1' | 'p2'): void {
  const a = put(s, who, 'battlefield', aura); const h = findAll(s, host, 'battlefield', who)[0]!;
  (s.objects[a] as { attachedTo?: ObjectId }).attachedTo = h;
}
function play(s: GameState): GameState {
  for (let n = 0; n < 400 && !s.result && s.turn.number <= 1; n++) {
    const d = s.pending!;
    const v = viewFor(s, d.player);
    s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player }).state;
  }
  return s;
}
describe('umbra armor (CR 702.89a)', () => {
  for (const [spell, lands] of [['Murder', ['Swamp', 'Swamp', 'Swamp']], ['Lightning Bolt', ['Mountain']]] as const) {
    it(`${spell} goes to the Hill Giant, not the Grizzly Bears wearing Hyena Umbra (which only the umbra would pay for)`, () => {
      const s = scenario(['Swamp', 'Mountain', 'Plains'], { p1: { hand: [spell], battlefield: [...lands] }, p2: { battlefield: ['Grizzly Bears', 'Hill Giant'] }, defs: DEFS });
      attach(s, 'Hyena Umbra', 'Grizzly Bears', 'p2');
      const log = texts(play(s));
      expect(log).toContain(`Alice casts ${spell} targeting Hill Giant.`);
      expect(log.some((t) => /Hill Giant is destroyed/.test(t))).toBe(true);
    });
  }
  it('Hill Giant does not block Grizzly Bears wearing Spider Umbra (3/3): the Giant would die and the Bears only lose the umbra', () => {
    const s0 = scenario(['Swamp', 'Mountain', 'Plains'], { p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] }, defs: DEFS, life: 20 });
    attach(s0, 'Spider Umbra', 'Grizzly Bears', 'p1');
    const ids = findAll(s0, 'Grizzly Bears', 'battlefield', 'p1');
    const s = passUntil(declareAttackers(toDeclareAttackers(s0), ids.map((x) => [x] as [ObjectId])), (x) => x.pending?.kind === 'declareBlockers', 'blk');
    const v = viewFor(s, 'p2');
    const a = chooseAction(v, v.pending!, 'umbra');
    if (a.type !== 'answer' || a.answer.kind !== 'declareBlockers') throw new Error('not a declaration');
    expect(a.answer.blocks).toEqual([]);
  });
});
