/**
 * Protections on a player (CR 115.1, 702.11b, 702.16b, 104.3b, 104.2b): a target prompt names a player who can't be chosen and why (Leyline of Sanctity:
 * "You have hexproof."; Teferi's Protection: "you gain protection from everything"), and "can't lose the game" / "can't win the game" lines name the card
 * that stops it (Platinum Angel: "You can't lose the game and your opponents can't win the game.").
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, castAuto, passBoth, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Leyline of Sanctity', 'Enchantment', "If this card is in your opening hand, you may begin the game with it on the battlefield.\nYou have hexproof. (You can't be the target of spells or abilities your opponents control.)"),
  card("Teferi's Protection", 'Instant', "Until your next turn, your life total can't change and you gain protection from everything. All permanents you control phase out. (While they're phased out, they're treated as though they don't exist. They phase in before you untap during your untap step.)\nExile Teferi's Protection."),
  card('Platinum Angel', 'Artifact Creature — Angel', "Flying\nYou can't lose the game and your opponents can't win the game.", ['4', '4']),
  card('Lightning Bolt', 'Instant', 'Lightning Bolt deals 3 damage to any target.'),
  card('Test Win', 'Sorcery', 'You win the game.'),
];
type Untargetable = { untargetable?: { id: string; why: string }[]; players: string[] };
const bolt = (s: GameState): Untargetable => castAuto(act(s, { type: 'pass', player: 'p1' }), 'Lightning Bolt', { player: 'p2' }).pending as unknown as Untargetable;

describe('protections on a player', () => {
  it('CR 702.11b: Leyline of Sanctity: the target prompt says why its controller is not offered', () => {
    const d = bolt(scenario([], { p1: { battlefield: ['Leyline of Sanctity'] }, p2: { hand: ['Lightning Bolt'] }, defs: DEFS }));
    expect(d.players).toEqual(['p2']);
    expect(d.untargetable).toEqual([{ id: 'p1', why: 'Leyline of Sanctity: "You have hexproof."' }]);
  });
  it("CR 702.16b: Teferi's Protection: the target prompt names the effect", () => {
    let s = scenario([], { p1: { hand: ["Teferi's Protection"] }, p2: { hand: ['Lightning Bolt'] }, defs: DEFS });
    s = passBoth(castAuto(s, "Teferi's Protection"));
    const d = bolt(s);
    expect(d.players).toEqual(['p2']);
    expect(d.untargetable?.map((u) => u.id)).toEqual(['p1']);
    expect(d.untargetable![0]!.why).toContain("Teferi's Protection");
  });
  it('a player who can be targeted is not listed', () => {
    const d = bolt(scenario([], { p2: { hand: ['Lightning Bolt'] }, defs: DEFS }));
    expect(d.untargetable).toBeUndefined();
  });
  it("CR 104.2b, 104.3b: Platinum Angel: the log names the card that stops the win and the loss", () => {
    let s = scenario([], { p1: { battlefield: ['Platinum Angel'], hand: ['Test Win'] }, p2: { battlefield: ['Platinum Angel'] }, defs: DEFS });
    s = passBoth(castAuto(s, 'Test Win'));
    const lines = s.log.map((l) => l.text);
    expect(lines).toContain('Test Win resolves: Alice can\'t win the game: "You can\'t lose the game and your opponents can\'t win the game." (Platinum Angel).');
    expect(s.result).toBeFalsy();
  });
});
