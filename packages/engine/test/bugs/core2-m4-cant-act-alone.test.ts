/**
 * A creature that must attack (or block) but "can't attack alone" (or "can't block alone"): the restriction is always obeyed and the requirement only as far
 * as the restriction allows (CR 508.1c-d, 509.1b-c, 506.5).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard } from '../../src/index';
import { answer, find, put, reject, scenario } from '../m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers, tweak } from '../m4/helpers';

function card(name: string, type: string, text: string, pt: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], power: pt[0], toughness: pt[1] } as OracleCard);
}
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['3', '3']);
const GUARD = card('Test Guard', 'Creature — Soldier', "This creature can't block alone.\nThis creature blocks each combat if able.", ['1', '4']);
const DEFS = [BEAR, OGRE, GUARD];

const attack = (ids: ObjectId[]): DecisionAnswer => ({ kind: 'declareAttackers', attacks: ids.map((attacker) => ({ attacker, defender: 'p2' })) });
const block = (pairs: [ObjectId, ObjectId][]): DecisionAnswer => ({ kind: 'declareBlockers', blocks: pairs.map(([blocker, attacker]) => ({ blocker, attacker })) });

/** Raging Kronch ("can't attack alone") enchanted with Infectious Bloodlust ("attacks each combat if able"), at the declare attackers decision. */
function kronch(others: string[] = []): { s: GameState; kronch: ObjectId } {
  let s = scenario(['Raging Kronch', 'Infectious Bloodlust'], { p1: { battlefield: ['Raging Kronch', ...others] }, defs: DEFS });
  const k = find(s, 'Raging Kronch', 'battlefield');
  s = tweak(s, (t) => { t.objects[put(t, 'p1', 'battlefield', 'Infectious Bloodlust')]!.attachedTo = k; });
  return { s: toDeclareAttackers(s), kronch: k };
}

describe('must attack, but can\'t attack alone (CR 508.1c-d, 506.5)', () => {
  it('alone: the empty declaration is legal and the lone attack is refused', () => {
    const { s, kronch: k } = kronch();
    const d = s.pending!;
    if (d.kind !== 'declareAttackers') throw new Error('no declareAttackers');
    expect(d.mustObey).toBe(0);
    reject(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: attack([k]) });
    const t = answer(s, attack([]));
    expect(t.combat?.attackers ?? []).toEqual([]);
  });

  it('with another creature that can attack: it attacks together with it, never alone, and not attacking breaks the requirement', () => {
    const { s, kronch: k } = kronch(['Test Bear']);
    const bear = find(s, 'Test Bear', 'battlefield');
    const d = s.pending!;
    if (d.kind !== 'declareAttackers') throw new Error('no declareAttackers');
    expect(d.mustObey).toBe(1);
    reject(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: attack([k]) });
    reject(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: attack([]) });
    const t = answer(s, attack([k, bear]));
    expect(t.combat!.attackers.map((a) => a.id).sort()).toEqual([k, bear].sort());
  });
});

describe('must block, but can\'t block alone (CR 509.1b-c, 506.5)', () => {
  const toBlocks = (p2: string[]): { s: GameState; ogre: ObjectId } => {
    const base = scenario([], { p1: { battlefield: ['Test Ogre'] }, p2: { battlefield: p2 }, defs: DEFS });
    const ogre = find(base, 'Test Ogre', 'battlefield');
    return { s: passUntil(declareAttackers(toDeclareAttackers(base), [[ogre]]), (x) => x.pending?.kind === 'declareBlockers', 'blockers'), ogre };
  };

  it('alone: no block is legal and the lone block is refused', () => {
    const { s, ogre } = toBlocks(['Test Guard']);
    const guard = find(s, 'Test Guard', 'battlefield');
    const d = s.pending!;
    if (d.kind !== 'declareBlockers') throw new Error('no declareBlockers');
    expect(d.mustObey).toBe(0);
    reject(s, { type: 'answer', player: 'p2', decisionId: d.id, answer: block([[guard, ogre]]) });
    const t = answer(s, block([]));
    expect(t.combat!.attackers[0]!.blockedBy).toEqual([]);
  });

  it('with another creature that can block: it blocks together with it, never alone', () => {
    const { s, ogre } = toBlocks(['Test Guard', 'Test Bear']);
    const guard = find(s, 'Test Guard', 'battlefield');
    const bear = find(s, 'Test Bear', 'battlefield');
    const d = s.pending!;
    if (d.kind !== 'declareBlockers') throw new Error('no declareBlockers');
    expect(d.mustObey).toBe(1);
    reject(s, { type: 'answer', player: 'p2', decisionId: d.id, answer: block([[guard, ogre]]) });
    reject(s, { type: 'answer', player: 'p2', decisionId: d.id, answer: block([]) });
    const t = answer(s, block([[guard, ogre], [bear, ogre]]));
    expect(t.combat!.attackers[0]!.blockedBy.sort()).toEqual([guard, bear].sort());
  });
});
