/**
 * The computer's own protection tricks on its turn (CR 702.16f: a creature can't block an attacker with protection from one of its qualities): Mother
 * of Runes, Giver of Runes and Gods Willing are used before attackers are declared when the protection leaves the opponent no creature that can block
 * the attack and it is lethal; otherwise they are kept.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard>): CardDef => compileCard({ layout: 'normal', colors: [], ...o } as OracleCard);
const beast = (name: string, p: string, t: string, cost: string, colors: string[]): CardDef =>
  card({ name, mana_cost: cost, type_line: 'Creature — Beast', colors, power: p, toughness: t, oracle_text: '' });
const MOTHER = card({ name: 'Mother of Runes', mana_cost: '{W}', type_line: 'Creature — Human Cleric', colors: ['W'], power: '1', toughness: '1', oracle_text: '{T}: Target creature you control gains protection from the color of your choice until end of turn.' });
const GIVER = card({ name: 'Giver of Runes', mana_cost: '{W}', type_line: 'Creature — Kor Cleric', colors: ['W'], power: '1', toughness: '2', oracle_text: '{T}: Another target creature you control gains protection from colorless or from the color of your choice until end of turn.' });
const GODS_WILLING = card({ name: 'Gods Willing', mana_cost: '{W}', type_line: 'Instant', colors: ['W'], oracle_text: "Target creature you control gains protection from the color of your choice until end of turn. (It can't be blocked, targeted, dealt damage, enchanted, or equipped by anything of that color.)\nScry 1." });
const defs = [MOTHER, GIVER, GODS_WILLING, beast('Red Ogre', '3', '3', '{2}{R}', ['R']), beast('Green Bear', '2', '2', '{1}{G}', ['G']), beast('Black Bear', '2', '2', '{1}{B}', ['B'])];

/** Whether the line matching `what` comes before the attack is declared (a trick kept for after blocks comes later). */
const beforeAttack = (s: GameState, what: RegExp): boolean => {
  const l = s.log.map((e) => e.text);
  const i = l.findIndex((x) => what.test(x));
  const j = l.findIndex((x) => /^Alice attacks/.test(x));
  return i >= 0 && (j < 0 || i < j);
};
const named = (s: GameState, name: string): string => s.zones.battlefield.find((id) => s.objects[id]!.defId === name)!;

/** Plays the computer's (p1's) first turn, every decision of both players by the computer. */
function turn(p1: { battlefield: string[]; hand?: string[] }, p2: string[], oppLife: number): { s: GameState; actions: Action[] } {
  let s = scenario([], { p1, p2: { battlefield: p2 }, defs });
  s.players.find((p) => p.id === 'p2')!.life = oppLife;
  const actions: Action[] = [];
  for (let n = 0; n < 400 && !s.result && s.turn.number === 1; n++) {
    const d = s.pending!; const v = viewFor(s, d.player);
    const a = chooseAction(v, v.pending!, 'ui-audit-7-21');
    if (d.player === 'p1') actions.push(a);
    const r = applyAction(s, a);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return { s, actions };
}

describe('the computer uses its protection trick to push a lethal attack through', () => {
  it('Mother of Runes: the red 3/3 gets protection from green before attacks, the green 2/2 cannot block, and the opponent at 3 dies', () => {
    const { s } = turn({ battlefield: ['Mother of Runes', 'Red Ogre'] }, ['Green Bear'], 3);
    expect(s.result?.winner).toBe('p1');
  });
  it('Giver of Runes: the same', () => {
    const { s } = turn({ battlefield: ['Giver of Runes', 'Red Ogre'] }, ['Green Bear'], 3);
    expect(s.result?.winner).toBe('p1');
  });
  it('Gods Willing: cast before attacks on the red 3/3, naming green', () => {
    const { s, actions } = turn({ battlefield: ['Plains', 'Red Ogre'], hand: ['Gods Willing'] }, ['Green Bear'], 3);
    expect(actions.some((a) => a.type === 'answer' && a.answer.kind === 'chooseColor' && a.answer.color === 'G')).toBe(true);
    expect(s.result?.winner).toBe('p1');
  });
});

describe('the computer keeps its protection trick when it would not win', () => {
  it('Mother of Runes stays untapped when the opponent is at 20', () => {
    const { s } = turn({ battlefield: ['Mother of Runes', 'Red Ogre'] }, ['Green Bear'], 20);
    expect(s.objects[named(s, 'Mother of Runes')]!.tapped).toBe(false);
  });
  it('Mother of Runes stays untapped before the attack when one color cannot stop both blockers (green and black)', () => {
    const { s } = turn({ battlefield: ['Mother of Runes', 'Red Ogre'] }, ['Green Bear', 'Black Bear'], 3);
    expect(beforeAttack(s, /activates Mother of Runes/)).toBe(false);
  });
  it('Mother of Runes is not used when the attack is lethal without it (no blocker)', () => {
    const { s, actions } = turn({ battlefield: ['Mother of Runes', 'Red Ogre'] }, [], 3);
    expect(s.result?.winner).toBe('p1');
    expect(actions.some((a) => a.type === 'activate')).toBe(false);
  });
  it('Gods Willing stays in hand when the opponent is at 20', () => {
    const { s } = turn({ battlefield: ['Plains', 'Red Ogre'], hand: ['Gods Willing'] }, ['Green Bear'], 20);
    expect(s.zones.hand.p1!.some((id) => s.objects[id]!.defId === 'Gods Willing')).toBe(true);
  });
});
