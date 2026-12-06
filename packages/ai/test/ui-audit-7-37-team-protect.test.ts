/**
 * The computer's protection tricks for a group of its creatures on its own turn (CR 702.16f: a creature can't block an attacker with protection from
 * one of its qualities): Brave the Elements, Akroma's Will (its protection mode, CR 700.2) and Benevolent Bodyguard are used before attackers are
 * declared when the protection leaves the opponent no creature that can block the attack and it is lethal; otherwise they are kept.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard>): CardDef => compileCard({ layout: 'normal', colors: [], ...o } as OracleCard);
const beast = (name: string, p: string, t: string, cost: string, colors: string[]): CardDef =>
  card({ name, mana_cost: cost, type_line: 'Creature — Beast', colors, power: p, toughness: t, oracle_text: '' });
const BRAVE = card({ name: 'Brave the Elements', mana_cost: '{W}', type_line: 'Instant', colors: ['W'], oracle_text: 'Choose a color. White creatures you control gain protection from the chosen color until end of turn.' });
const AKROMA = card({ name: "Akroma's Will", mana_cost: '{3}{W}', type_line: 'Instant', colors: ['W'], oracle_text: "Choose one. If you control a commander as you cast this spell, you may choose both instead.\n• Creatures you control gain flying, vigilance, and double strike until end of turn.\n• Creatures you control gain lifelink, indestructible, and protection from each color until end of turn." });
const BODYGUARD = card({ name: 'Benevolent Bodyguard', mana_cost: '{W}', type_line: 'Creature — Human Cleric', colors: ['W'], power: '1', toughness: '1', oracle_text: 'Sacrifice Benevolent Bodyguard: Target creature you control gains protection from the color of your choice until end of turn.' });
const defs = [BRAVE, AKROMA, BODYGUARD, beast('White Lion', '2', '2', '{1}{W}', ['W']), beast('White Bull', '2', '2', '{1}{W}', ['W']), beast('Red Ogre', '3', '3', '{2}{R}', ['R']),
  beast('Green Bear', '2', '2', '{1}{G}', ['G']), beast('Green Wolf', '2', '2', '{1}{G}', ['G']), beast('Black Bear', '2', '2', '{1}{B}', ['B'])];

const named = (s: GameState, name: string): string | undefined => s.zones.battlefield.find((id) => s.objects[id]!.defId === name);
/** Whether the line matching `what` comes before the attack is declared (a trick kept for after blocks comes later). */
const beforeAttack = (s: GameState, what: RegExp): boolean => {
  const l = s.log.map((e) => e.text);
  const i = l.findIndex((x) => what.test(x));
  const j = l.findIndex((x) => /^Alice attacks/.test(x));
  return i >= 0 && (j < 0 || i < j);
};
const inHand = (s: GameState, name: string): boolean => s.zones.hand.p1!.some((id) => s.objects[id]!.defId === name);

/** Plays the computer's (p1's) first turn, every decision of both players by the computer. */
function turn(p1: { battlefield: string[]; hand?: string[] }, p2: string[], oppLife: number): { s: GameState; actions: Action[] } {
  let s = scenario([], { p1, p2: { battlefield: p2 }, defs });
  s.players.find((p) => p.id === 'p2')!.life = oppLife;
  const actions: Action[] = [];
  for (let n = 0; n < 400 && !s.result && s.turn.number === 1; n++) {
    const d = s.pending!; const v = viewFor(s, d.player);
    const a = chooseAction(v, v.pending!, 'ui-audit-7-37');
    if (d.player === 'p1') actions.push(a);
    const r = applyAction(s, a);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return { s, actions };
}

const WHITE_TEAM = ['Plains', 'White Lion', 'White Bull'];

describe('the computer uses team protection to push a lethal attack through', () => {
  it('Brave the Elements: two white 2/2s gain protection from green, the two green 2/2s cannot block, the opponent at 4 dies', () => {
    const { s, actions } = turn({ battlefield: WHITE_TEAM, hand: ['Brave the Elements'] }, ['Green Bear', 'Green Wolf'], 4);
    expect(actions.some((a) => a.type === 'answer' && a.answer.kind === 'chooseColor' && a.answer.color === 'G')).toBe(true);
    expect(s.result?.winner).toBe('p1');
  });
  it("Akroma's Will: the protection mode, the opponent's green and black 2/2s cannot block, the opponent at 4 dies", () => {
    const { s } = turn({ battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'White Lion', 'Red Ogre'], hand: ["Akroma's Will"] }, ['Green Bear', 'Black Bear'], 5);
    expect(s.result?.winner).toBe('p1');
  });
  it('Benevolent Bodyguard: sacrificed to give the red 3/3 protection from green, the opponent at 3 dies', () => {
    const { s } = turn({ battlefield: ['Benevolent Bodyguard', 'Red Ogre'] }, ['Green Bear'], 3);
    expect(s.result?.winner).toBe('p1');
  });
});

describe('the computer keeps team protection when it would not win', () => {
  it('Brave the Elements is not cast before the attack when the opponent is at 20 (it may still win a blocked fight)', () => {
    const { s } = turn({ battlefield: WHITE_TEAM, hand: ['Brave the Elements'] }, ['Green Bear', 'Green Wolf'], 20);
    expect(beforeAttack(s, /casts Brave the Elements/)).toBe(false);
  });
  it('Brave the Elements is not cast before the attack when one color cannot stop both blockers (green and black)', () => {
    const { s } = turn({ battlefield: WHITE_TEAM, hand: ['Brave the Elements'] }, ['Green Bear', 'Black Bear'], 4);
    expect(beforeAttack(s, /casts Brave the Elements/)).toBe(false);
  });
  it('Brave the Elements stays in hand when the attackers are not white (the red 3/3 alone)', () => {
    const { s } = turn({ battlefield: ['Plains', 'Red Ogre'], hand: ['Brave the Elements'] }, ['Green Bear'], 3);
    expect(inHand(s, 'Brave the Elements')).toBe(true);
  });
  it("Akroma's Will's protection mode is not spent when the opponent is at 20", () => {
    const { s } = turn({ battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'White Lion', 'Red Ogre'], hand: ["Akroma's Will"] }, ['Green Bear', 'Black Bear'], 20);
    // its other mode may still be cast after blocks as a combat trick (double strike on the unblocked attacker)
    expect(s.log.some((e) => /casts Akroma's Will \(mode: [^)]*protection/.test(e.text))).toBe(false);
  });
  it('a second Brave the Elements stays in hand: the first one already pushes the attack through', () => {
    const { s } = turn({ battlefield: [...WHITE_TEAM, 'Plains'], hand: ['Brave the Elements', 'Brave the Elements'] }, ['Green Bear', 'Green Wolf'], 4);
    expect(s.result?.winner).toBe('p1');
    expect(inHand(s, 'Brave the Elements')).toBe(true);
  });
  it('Benevolent Bodyguard stays when the opponent is at 20', () => {
    const { s } = turn({ battlefield: ['Benevolent Bodyguard', 'Red Ogre'] }, ['Green Bear'], 20);
    expect(named(s, 'Benevolent Bodyguard')).toBeDefined();
  });
});
