/**
 * edh-j-422: "As this permanent transforms into ~, attach it to a player." (CR 712.20, 303.4, 701.3a; Curse of Leeches), played with synthetic cards compiled by the
 * game's default compiler. CR cites from memory, unverified.
 *   - the controller picks the player as the permanent transforms and the Curse is attached to that player (any player, an opponent or themselves)
 *   - before the transform the front face is attached to nothing; a transform that never happens attaches nothing
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { find } from '../../m3/scenario';
import { act } from '../../m3/scenario';
import { concede, mpScenario, resolveStack } from '../../m12/rules/helpers';
import { settle } from '../cmd3/helpers';

const face = (name: string, type: string, text: string, cost: string, pt?: [string, string]) => ({ name, mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) });
const LEECH: CardDef = compileCard({
  name: 'Test Leech // Test Curse', layout: 'transform', type_line: 'Creature — Horror // Enchantment — Aura Curse', colors: [],
  card_faces: [
    face('Test Leech', 'Creature — Horror', 'Test Leech has no abilities.', '{0}', ['1', '1']),
    face('Test Curse', 'Enchantment — Aura Curse', 'Enchant player\nAs this permanent transforms into Test Curse, attach it to a player.\nAt the beginning of enchanted player\'s upkeep, they lose 1 life and you gain 1 life.', ''),
  ],
} as unknown as OracleCard);
const TWIST: CardDef = compileCard({ name: 'Test Twist', mana_cost: '{0}', type_line: 'Instant', oracle_text: 'Transform target permanent you control.', colors: [] } as unknown as OracleCard);
const DEFS = [LEECH, TWIST];

const start = (): GameState => mpScenario({ defs: DEFS, cards: [], zones: { p1: { battlefield: ['Test Leech // Test Curse'], hand: ['Test Twist'] } } });
const flip = (s: GameState, pick: string): GameState => {
  const leech = find(s, 'Test Leech // Test Curse', 'battlefield', 'p1');
  const t = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Twist', 'hand', 'p1') }), { targets: [{ kind: 'object', id: leech }] });
  return resolveStack(t, [{ kind: 'chooseOption', ids: [pick] }]);
};

describe('CR 712.20, 303.4, 701.3a: "As this permanent transforms into ~, attach it to a player."', () => {
  it('compiles to a replacement of the transform with a choice and an attachment', () => {
    expect(JSON.stringify(LEECH)).toContain('"what":"transformed"');
    expect(JSON.stringify(LEECH)).toContain('"op":"attach"');
  });
  it('the front face is attached to nothing before it transforms (negative)', () => {
    const s = start();
    const leech = find(s, 'Test Leech // Test Curse', 'battlefield', 'p1');
    expect(s.objects[leech]!.attachedTo ?? null).toBeNull();
    expect(s.objects[leech]!.face ?? 0).toBe(0);
  });
  it('transforming it attaches the Curse to the player the controller picked (an opponent)', () => {
    const s = flip(start(), 'p2');
    const leech = find(s, 'Test Leech // Test Curse', 'battlefield', 'p1');
    expect(s.objects[leech]!.face).toBe(1);
    expect(s.objects[leech]!.attachedTo).toBe('p2');
  });
  it('the controller may pick themselves, and the Curse then follows that player, not the first one (negative)', () => {
    const s = flip(start(), 'p1');
    const leech = find(s, 'Test Leech // Test Curse', 'battlefield', 'p1');
    expect(s.objects[leech]!.attachedTo).toBe('p1');
    expect(s.objects[leech]!.attachedTo).not.toBe('p2');
  });
  it('the Curse falls off when the enchanted player leaves the game (state-based action, CR 704.5m)', () => {
    let s = flip(start(), 'p2');
    s = resolveStack(concede(s, 'p2').state);
    const leech = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]?.name === 'Test Leech // Test Curse');
    expect(leech).toBeUndefined(); // an Aura attached to nothing goes to the graveyard (CR 704.5m)
  });
});
