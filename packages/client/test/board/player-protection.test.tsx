/**
 * Lasting "can't" effects on a player are shown on that player's panel to every player, with the source and how long they last (board/lasting.ts
 * #playerRestrictionMarkers, CR 611.2): Angel's Grace, Silence, Teferi's Protection. The target prompt names a player who can't be chosen and why (Leyline of
 * Sanctity, CR 702.11b). Real engine games; real wordings.
 */
import { render, screen } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type ChooseTargetsDecision, type GameState, type OracleCard, type PlayerId } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { playerRestrictionMarkers } from '../../src/board/lasting';
import { ChooseTargetsPrompt } from '../../src/prompts/ChoicePrompts';
import { act, castAuto, find, passBoth, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const DEFS = [
  card("Angel's Grace", 'Instant', "Split second (As long as this spell is on the stack, players can't cast spells or activate abilities that aren't mana abilities.)\nYou can't lose the game this turn and your opponents can't win the game this turn. Until end of turn, damage that would reduce your life total to less than 1 reduces it to 1 instead."),
  card('Silence', 'Instant', "Your opponents can't cast spells this turn."),
  card("Teferi's Protection", 'Instant', "Until your next turn, your life total can't change and you gain protection from everything. All permanents you control phase out. (While they're phased out, they're treated as though they don't exist. They phase in before you untap during your untap step.)\nExile Teferi's Protection."),
  card('Leyline of Sanctity', 'Enchantment', "If this card is in your opening hand, you may begin the game with it on the battlefield.\nYou have hexproof. (You can't be the target of spells or abilities your opponents control.)"),
  card('Lightning Bolt', 'Instant', 'Lightning Bolt deals 3 damage to any target.'),
];
const cast = (name: string): GameState => passBoth(castAuto(scenario([], { p1: { hand: [name] }, defs: DEFS }), name));
const on = (s: GameState, p: PlayerId, viewer: PlayerId): string[] => playerRestrictionMarkers(viewFor(s, viewer), p).map((m) => m.text);

describe('protections and restrictions on a player', () => {
  it("Angel's Grace: Alice can't lose, Bob can't win, until end of turn; both players see it", () => {
    const s = cast("Angel's Grace");
    for (const viewer of ['p1', 'p2'] as const) {
      expect(on(s, 'p1', viewer)).toEqual(["Can't lose the game until end of turn (Angel's Grace)"]);
      expect(on(s, 'p2', viewer)).toEqual(["Can't win the game until end of turn (Angel's Grace)"]);
    }
  });
  it("Silence: the opponent can't cast spells this turn", () => {
    const s = cast('Silence');
    expect(on(s, 'p2', 'p2')).toEqual(["Can't cast spells until end of turn (Silence)"]);
    expect(on(s, 'p1', 'p2')).toEqual([]);
  });
  it("Teferi's Protection: one line with the life total and the protection, until Alice's next turn", () => {
    const s = cast("Teferi's Protection");
    const [line] = on(s, 'p1', 'p2');
    expect(line).toMatch(/^Life total can't change, .*can't be targeted.* until Alice's next turn \(Teferi's Protection\)$/);
    expect(on(s, 'p1', 'p1')[0]).toContain('until your next turn');
    expect(on(s, 'p2', 'p2')).toEqual([]);
  });
  it('the effect is gone at end of turn', () => {
    let s = cast('Silence');
    for (let i = 0; i < 40 && s.turn.number === 1; i++) s = passBoth(s);
    expect(on(s, 'p2', 'p2')).toEqual([]);
  });
  it('Leyline of Sanctity: the Lightning Bolt prompt says why Alice is not offered', () => {
    let s = scenario([], { p1: { battlefield: ['Leyline of Sanctity'] }, p2: { hand: ['Lightning Bolt'] }, defs: DEFS });
    s = act(s, { type: 'pass', player: 'p1' });
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Lightning Bolt', 'hand', 'p2') });
    const view = viewFor(s, 'p2');
    const d = view.pending as ChooseTargetsDecision;
    render(<ChooseTargetsPrompt d={d} view={view} legal={[]} answer={() => {}} act={() => {}} busy={false} />);
    expect(screen.getByLabelText("Can't be chosen").textContent).toBe('Can\'t be chosen: Alice (Leyline of Sanctity: "You have hexproof.").');
  });
});
