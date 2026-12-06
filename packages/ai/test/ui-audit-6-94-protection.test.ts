/**
 * Protection from a color in the computer's combat estimates (CR 702.16e-f): damage from a red source to a creature with protection from red is
 * prevented, and a red creature can't block a creature with protection from red. A "source of your choice" shield (Circle of Protection: Red,
 * CR 609.7a, 615.1) is used against a lethal attack and names the attacker that would deal the most.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type CardDef, type GameState, type ObjectId, type OracleCard } from '@openmtg/engine';
import { findAll, scenario } from '../../engine/test/m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../engine/test/m4/helpers';
import { chooseAction } from '../src/index';

const card = (name: string, text: string, p: string, t: string, cost: string, colors: string[]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: 'Creature — Beast', oracle_text: text, colors, power: p, toughness: t } as OracleCard);
const defs = [
  card('Red Ogre', '', '3', '3', '{2}{R}', ['R']), card('Red Bear', '', '2', '2', '{1}{R}', ['R']), card('Green Bear', '', '2', '2', '{1}{G}', ['G']),
  card('Warded Squire', 'Protection from red', '2', '2', '{1}{W}', ['W']), card('Warded Knight', 'Protection from red', '3', '3', '{2}{W}', ['W']),
];
const named = (s: GameState, id: ObjectId): string => s.objects[id]!.defId!;

function blocks(atk: string[], blk: string[]): string[] {
  const s0 = scenario([], { p1: { battlefield: atk }, p2: { battlefield: blk }, defs });
  const ids = [...new Set(atk)].flatMap((n) => findAll(s0, n, 'battlefield', 'p1'));
  const s = passUntil(declareAttackers(toDeclareAttackers(s0), ids.map((x) => [x] as [ObjectId])), (x) => x.pending?.kind === 'declareBlockers', 'blocks');
  const v = viewFor(s, 'p2');
  const a = chooseAction(v, v.pending!, 'ui-audit-6-94');
  if (a.type !== 'answer' || a.answer.kind !== 'declareBlockers') throw new Error('not a declaration');
  return a.answer.blocks.map((b) => `${named(s, b.blocker)} -> ${named(s, b.attacker)}`);
}

function attacks(atk: string[], blk: string[]): string[] {
  const s = toDeclareAttackers(scenario([], { p1: { battlefield: atk }, p2: { battlefield: blk }, defs }));
  const v = viewFor(s, 'p1');
  const a = chooseAction(v, v.pending!, 'ui-audit-6-94');
  if (a.type !== 'answer' || a.answer.kind !== 'declareAttackers') throw new Error('not a declaration');
  return a.answer.attacks.map((x) => named(s, x.attacker));
}

describe('the computer reads protection from a color in combat', () => {
  it('blocks a red 2/2 with its protection-from-red 2/2 (kills it, takes nothing), not with its green 2/2 (a trade)', () => {
    expect(blocks(['Red Bear'], ['Warded Squire', 'Green Bear'])).toEqual(['Warded Squire -> Red Bear']);
  });
  it('blocks a red 3/3 with its protection-from-red 2/2: no damage reaches it', () => {
    expect(blocks(['Red Ogre'], ['Warded Squire'])).toEqual(['Warded Squire -> Red Ogre']);
  });
  it('does not attack a red 3/3 into an untapped protection-from-red 3/3, which blocks it and kills it for free', () => {
    expect(attacks(['Red Ogre'], ['Warded Knight'])).toEqual([]);
  });
  it('does not attack a red 2/2 into an untapped protection-from-red 2/2', () => {
    expect(attacks(['Red Bear'], ['Warded Squire'])).toEqual([]);
  });
  it('attacks with its protection-from-red 2/2 when the only blocker is red: it cannot block it', () => {
    expect(attacks(['Warded Squire'], ['Red Ogre'])).toEqual(['Warded Squire']);
  });
});

describe('the computer uses Circle of Protection: Red against a lethal attack', () => {
  it('at 3 life against a red 3/3 and a red 2/2: one shield, on the 3/3, and it lives at 1', () => {
    let s: GameState = scenario(['Circle of Protection: Red'], {
      p1: { battlefield: ['Red Ogre', 'Red Bear'] }, p2: { battlefield: ['Circle of Protection: Red', 'Plains', 'Plains', 'Plains'] }, defs, life: 3,
    });
    let activations = 0;
    for (let i = 0; i < 200 && s.pending && s.turn.number === 1; i++) {
      const p = s.pending;
      const a: Action = p.kind === 'declareAttackers'
        ? { type: 'answer', player: 'p1', decisionId: p.id, answer: { kind: 'declareAttackers', attacks: s.zones.battlefield.filter((id) => named(s, id).startsWith('Red')).map((id) => ({ attacker: id, defender: 'p2' })) } }
        : chooseAction(viewFor(s, p.player), viewFor(s, p.player).pending!, 'ui-audit-6-94');
      if (a.type === 'activate' && a.player === 'p2') activations++;
      if (a.type === 'answer' && a.answer.kind === 'chooseObjects') expect(a.answer.ids.map((id) => named(s, id))).toEqual(['Red Ogre']);
      const r = applyAction(s, a);
      expect(r.error).toBeUndefined();
      s = r.state;
    }
    expect(activations).toBe(1);
    expect(s.players.find((x) => x.id === 'p2')!.life).toBe(1);
  });
});
