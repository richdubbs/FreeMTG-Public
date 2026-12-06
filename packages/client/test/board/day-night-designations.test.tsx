/**
 * Game-wide and player designations on the board: day or night with what the next untap step does to it (CR 502.2, 732.2: the spells the active player
 * cast this turn), the rules of the monarch, the initiative and the city's blessing on the player's disc (CR 726, 727, 702.131c), and an emblem's text in
 * the command pile (CR 114).
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { dayNightOutlook } from '../../src/board/PhaseBar';
import { advanceTo, answer, castAuto, passBoth, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const CATHAR = 'Brutal Cathar // Moonrage Brute';
const SENTINELS = card('Palace Sentinels', 'Creature — Human Soldier', 'When Palace Sentinels enters, you become the monarch.', ['2', '4']);
const ADVENTURER = card('Test Adventurer', 'Creature — Human', 'When Test Adventurer enters, you take the initiative.', ['2', '2']);
const EMBLEM = card('Test Emblem Maker', 'Sorcery', 'You get an emblem with "Creatures you control get +1/+1."');
const OPT = card('Test Opt', 'Instant', 'Draw a card.');

/** Casts `name` from p1's hand and resolves it with everything it puts on the stack (an empty search for Undercity's first room). */
function resolve(s: GameState, name: string): GameState {
  s = castAuto(s, name);
  for (let i = 0; i < 12 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
    s = s.pending && s.pending.kind !== 'priority' ? answer(s, { kind: 'chooseObjects', ids: [] } as DecisionAnswer) : passBoth(s);
  }
  return s;
}
const hintOf = (s: GameState, viewer: 'p1' | 'p2') => {
  const { container, unmount } = render(<GameBoard view={viewFor(s, viewer)} />);
  const el = container.querySelector('.phase-daynight-next');
  const out = el ? { hint: el.textContent, text: el.getAttribute('aria-label') } : null;
  unmount();
  return out;
};

describe('day and night: what the next untap step does (CR 502.2, 732.2)', () => {
  it('day with no spell cast by the active player this turn: it is about to become night, and the engine agrees', () => {
    const s = scenario([CATHAR], { p1: { battlefield: [CATHAR] } });
    expect(s.designations.dayNight).toBe('day');
    expect(hintOf(s, 'p1')).toEqual({ hint: '→ night', text: "It's day. You have cast no spells this turn. If you cast no spell this turn, it becomes night next turn." });
    expect(hintOf(s, 'p2')?.text).toBe("It's day. Alice has cast no spells this turn. If Alice casts no spell this turn, it becomes night next turn.");
    expect(advanceTo(s, 2, 'upkeep').designations.dayNight).toBe('night');
  }, 120_000);
  it('one spell keeps it day', () => {
    const s = resolve(scenario([CATHAR], { p1: { battlefield: [CATHAR], hand: ['Test Opt'] }, defs: [OPT] }), 'Test Opt');
    expect(hintOf(s, 'p1')).toEqual({ hint: 'stays day', text: "It's day. You have cast 1 spell this turn. It stays day next turn." });
    expect(advanceTo(s, 2, 'upkeep').designations.dayNight).toBe('day');
  }, 120_000);
  it('night: counts toward the two spells that make it day', () => {
    let s = scenario([CATHAR], { p1: { battlefield: [CATHAR], hand: ['Test Opt', 'Test Opt'] }, defs: [OPT] });
    s.designations.dayNight = 'night';
    expect(dayNightOutlook(viewFor(s, 'p2'))).toEqual({ hint: 'day at 2 spells', text: "It's night. Alice has cast no spells this turn. If Alice casts two spells this turn, it becomes day next turn." });
    s = resolve(s, 'Test Opt');
    expect(dayNightOutlook(viewFor(s, 'p1'))?.hint).toBe('day at 1 more spell');
    s = resolve(s, 'Test Opt');
    expect(dayNightOutlook(viewFor(s, 'p1'))).toEqual({ hint: '→ day', text: "It's night. You have cast 2 spells this turn. It becomes day next turn." });
    expect(advanceTo(s, 2, 'upkeep').designations.dayNight).toBe('day');
  });
  it('nothing before the game has day or night (CR 732.2c)', () => {
    expect(hintOf(scenario([]), 'p1')).toBeNull();
  });
});

describe('player designations and emblems, shown to every player with their rules', () => {
  const s = resolve(resolve(resolve(scenario([], { p1: { hand: ['Palace Sentinels', 'Test Adventurer', 'Test Emblem Maker'] }, defs: [SENTINELS, ADVENTURER, EMBLEM] }), 'Palace Sentinels'), 'Test Adventurer'), 'Test Emblem Maker');
  it('the monarch and the initiative say what they do (CR 726, 727)', () => {
    for (const viewer of ['p1', 'p2'] as const) {
      const { unmount } = render(<GameBoard view={viewFor(s, viewer)} />);
      expect(screen.getByText('Monarch').getAttribute('title')).toContain("at the beginning of the monarch's end step, they draw a card");
      expect(screen.getByText('Initiative').getAttribute('title')).toContain('venture into Undercity');
      expect(screen.getByText('Secret Entrance').closest('.stat-dungeon')?.getAttribute('title')).toContain('Undercity, Secret Entrance: Search your library for a basic land card');
      unmount();
    }
  });
  it("the opponent can open the command pile and read the emblem's text (CR 114)", () => {
    render(<GameBoard view={viewFor(s, 'p2')} />);
    fireEvent.click(screen.getByRole('button', { name: /Alice's command/ }));
    expect(within(screen.getByRole('dialog')).getAllByText(/Creatures you control get \+1\/\+1\./).length).toBeGreaterThan(0);
  });
  it('rad counters on a player say what they do (CR 729)', () => {
    const t = scenario([]);
    t.players.find((p) => p.id === 'p2')!.counters['rad'] = 3;
    render(<GameBoard view={viewFor(t, 'p1')} />);
    expect(screen.getByText('rad 3').getAttribute('title')).toContain('they mill that many cards; for each nonland card milled, they lose 1 life');
  });
});
