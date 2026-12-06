/**
 * The older werewolves ("At the beginning of each upkeep, if no spells were cast last turn, transform ~."): the turn panel says what the spells of this
 * turn, by every player, will make them do in the next upkeep, and names the cards, as the day/night hint does.
 */
import { readFileSync } from 'node:fs';
import { render } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { werewolfOutlook } from '../../src/board/PhaseBar';
import { act, advanceTo, castAuto, passBoth, scenario } from '../../../engine/test/m3/scenario';

const WAIF = 'Reckless Waif // Merciless Predator';
const WAIF_DEF = compileCard(JSON.parse(readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').find((l) => l.includes(`"name":"${WAIF}"`))!) as OracleCard);
const OPT = compileCard({ name: 'Test Opt', layout: 'normal', mana_cost: '{0}', type_line: 'Instant', oracle_text: 'Draw a card.', colors: [], keywords: [] } as OracleCard);
const faceOf = (s: GameState, name: string): string => {
  const id = s.zones.battlefield.find((x) => s.defs[s.objects[x]!.defId]!.name === name)!;
  return s.defs[s.objects[id]!.defId]!.faces[s.objects[id]!.face]!.name;
};
/** `player` casts Test Opt in Alice's main phase (Bob once Alice passes to him) and it resolves. */
const cast = (s: GameState, player: 'p1' | 'p2'): GameState => passBoth(castAuto(player === 'p2' ? act(s, { type: 'pass', player: 'p1' }) : s, 'Test Opt', { player }));

describe('older werewolves: what the next upkeep does (9-11)', () => {
  it('Reckless Waif with no spell cast: it will transform; the board shows it to both players, and the engine agrees', () => {
    const s = scenario([], { p1: { battlefield: [WAIF] }, defs: [WAIF_DEF, OPT as CardDef] });
    const text = 'No spells have been cast this turn. If none is cast, Reckless Waif transforms next upkeep.';
    expect(werewolfOutlook(viewFor(s, 'p1'))).toEqual({ hint: 'werewolves flip at 0 spells', text });
    const { container } = render(<GameBoard view={viewFor(s, 'p2')} />);
    const el = container.querySelector('.phase-werewolf-next');
    expect(el?.textContent).toBe('werewolves flip at 0 spells');
    expect(el?.getAttribute('aria-label')).toBe(text);
    expect(faceOf(advanceTo(s, 2, 'draw'), WAIF)).toBe('Merciless Predator');
  }, 120_000);
  it("one spell by the other player counts too: Reckless Waif stays", () => {
    let s = scenario([], { p1: { battlefield: [WAIF] }, p2: { hand: ['Test Opt'] }, defs: [WAIF_DEF, OPT as CardDef] });
    s = cast(s, 'p2');
    expect(werewolfOutlook(viewFor(s, 'p1'))).toEqual({ hint: 'werewolves stay', text: '1 spell has been cast this turn. Reckless Waif stays as it is next upkeep.' });
    expect(faceOf(advanceTo(s, 2, 'draw'), WAIF)).toBe('Reckless Waif');
  }, 120_000);
  it('Merciless Predator: one spell each by two players is not enough; two by one player turns it back', () => {
    let s = scenario([], { p1: { battlefield: [{ name: WAIF, face: 1 }], hand: ['Test Opt', 'Test Opt', 'Test Opt'] }, p2: { hand: ['Test Opt'] }, defs: [WAIF_DEF, OPT as CardDef] });
    expect(werewolfOutlook(viewFor(s, 'p2'))?.hint).toBe('werewolves flip back at 2 spells by one player');
    s = cast(s, 'p1');
    expect(werewolfOutlook(viewFor(s, 'p2'))?.text).toBe('1 spell has been cast this turn. If a player casts a second spell this turn, Merciless Predator transforms back next upkeep.');
    s = cast(s, 'p2');
    expect(werewolfOutlook(viewFor(s, 'p2'))).toEqual({
      hint: 'werewolves flip back at a 2nd spell by one player',
      text: '2 spells have been cast this turn, no more than one by any player. If a player casts a second spell this turn, Merciless Predator transforms back next upkeep.',
    });
    expect(faceOf(advanceTo(s, 2, 'draw'), WAIF)).toBe('Merciless Predator');
    s = cast(advanceTo(s, 3, 'main1'), 'p1');
    s = cast(s, 'p1');
    expect(werewolfOutlook(viewFor(s, 'p2'))).toEqual({ hint: 'werewolves flip back', text: '2 spells have been cast this turn. Merciless Predator transforms back next upkeep.' });
    expect(faceOf(advanceTo(s, 4, 'draw'), WAIF)).toBe('Reckless Waif');
  }, 120_000);
  it('two of one name, one on each side: the hint counts them and the verb agrees (10-30)', () => {
    const s = scenario([], { p1: { battlefield: [{ name: WAIF, face: 1 }] }, p2: { battlefield: [{ name: WAIF, face: 1 }] }, defs: [WAIF_DEF, OPT as CardDef] });
    expect(werewolfOutlook(viewFor(s, 'p1'))?.text).toBe('No spells have been cast this turn. If a player casts two spells this turn, Merciless Predator (2) transform back next upkeep.');
    const one = scenario([], { p1: { battlefield: [WAIF, WAIF] }, defs: [WAIF_DEF, OPT as CardDef] });
    expect(werewolfOutlook(viewFor(one, 'p1'))?.text).toBe('No spells have been cast this turn. If none is cast, Reckless Waif (2) transform next upkeep.');
  }, 120_000);
  it('no older werewolf: nothing shown', () => {
    expect(werewolfOutlook(viewFor(scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } }), 'p1'))).toBeNull();
  });
});
