/**
 * A 4-player Free-for-All (CR 806): the monarch (CR 726) and the initiative (CR 727) change hands by combat damage. Bianca is the monarch (as after her
 * Palace Sentinels, "When Palace Sentinels enters, you become the monarch.") and Carol has the initiative (as after "When this creature enters, you take
 * the initiative."). Alice's two Bears hit Bianca and Carol. The steal triggers are controlled by the old holders (CR 726.2, 727.2), so the stack names the
 * player who takes the designation; the log says how and from whom; the end-step draw names the monarch who draws; every seat shows who holds what.
 */
import { render, screen, within, cleanup } from '@testing-library/react';
import { GameSession, applyAction, viewFor, type Action, type DecisionAnswer, type GameState, type PlayerId } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { GameBoard, stackItems } from '../../src/board';
import { config, DEFS } from '../m12-board/fixtures';
import { inStack } from './stack-zoom';

const BEAR = DEFS.find((d) => d.name === 'Test Bear')!;

function act(s: GameState, a: Action): GameState {
  const r = applyAction(s, a);
  if (r.error) throw new Error(r.error.message);
  return r.state;
}
const answer = (s: GameState, a: DecisionAnswer): GameState => act(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer: a });

/** Pass priority (answering a library search with nothing) until `done` holds. */
function passUntil(s: GameState, done: (s: GameState) => boolean): GameState {
  for (let i = 0; i < 300 && !done(s); i++) {
    if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [] } as DecisionAnswer);
    else if (s.pending?.kind === 'order') s = answer(s, { kind: 'order', ids: s.pending.items.map((x) => x.id) });
    else s = act(s, { type: 'pass', player: s.pending!.player });
  }
  return s;
}

/** Alice attacks Bianca (the monarch) and Carol (the initiative) with one Bear each; combat damage is dealt and the two steal triggers are on the stack. */
function stealBoth(): GameState {
  const cfg = config(4, 'mp-designations');
  for (const p of cfg.players) p.stops = { fullControl: true };
  let s = structuredClone(new GameSession(cfg).state) as GameState;
  const lib = s.zones.library['p1']!;
  for (const defId of [BEAR.id, BEAR.id]) {
    const oid = lib.shift()!;
    Object.assign(s.objects[oid]!, { defId, zone: 'battlefield', controller: 'p1', controlledSinceTurn: 0 });
    s.zones.battlefield.push(oid);
  }
  s.designations.monarch = 'p2';
  s.designations.initiative = 'p3';
  s = passUntil(s, (x) => x.pending?.kind === 'declareAttackers');
  const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
  s = answer(s, { kind: 'declareAttackers', attacks: mine.map((attacker, i) => ({ attacker, defender: `p${i + 2}` })) });
  return passUntil(s, (x) => x.zones.stack.length === 2);
}

const forLines = () => {
  expect(screen.getByRole('region', { name: /^Stack \(/ })).toBeTruthy();
  return inStack('.stack-event').map((e) => e.textContent).filter((t) => t?.startsWith('For: ')).sort();
};

afterEach(cleanup);

describe('multiplayer: the monarch and the initiative change hands', () => {
  it('the steal triggers (controlled by the old holders) name the player who takes the designation, for every seat', () => {
    const s = stealBoth();
    const items = stackItems(viewFor(s, 'p4'));
    expect(items.map((i) => [i.name, i.controller, i.designation?.player])).toEqual(expect.arrayContaining([['The monarch', 'p2', 'p1'], ['The initiative', 'p3', 'p1']]));
    render(<GameBoard view={viewFor(s, 'p4')} cardsMayOverlap />);
    expect(forLines()).toEqual(['For: Alice becomes the monarch', 'For: Alice takes the initiative']);
    cleanup();
    render(<GameBoard view={viewFor(s, 'p1')} cardsMayOverlap />);
    expect(forLines()).toEqual(['For: you become the monarch', 'For: you take the initiative']);
  });

  it('the log says whose creature hit whom, and from whom the designation moves', () => {
    let s = stealBoth();
    const texts = () => s.log.map((l) => l.text);
    expect(texts()).toContain("The monarch's triggered ability triggers: Whenever a creature deals combat damage to the monarch, its controller becomes the monarch. (Alice's Test Bear dealt combat damage to Bianca: Alice becomes the monarch)");
    expect(texts().some((t) => t.endsWith("(Alice's creatures dealt combat damage to Carol: Alice takes the initiative)"))).toBe(true);
    expect(s.log.find((l) => l.text.startsWith("The initiative's triggered ability triggers"))?.rules).toEqual(['CR 727.2']);
    s = passUntil(s, (x) => x.designations.monarch === 'p1' && x.zones.stack.length === 0);
    expect(texts()).toContain('Alice takes the initiative from Carol.');
    expect(texts()).toContain('Alice becomes the monarch (Bianca no longer is).');
    expect(texts()).toContain("The initiative's triggered ability triggers: Whenever a player takes the initiative, that player ventures into Undercity. (Alice ventures into Undercity)");
  });

  it('every seat shows the new holders; the end-step draw names the monarch who draws', () => {
    let s = passUntil(stealBoth(), (x) => x.designations.monarch === 'p1' && x.zones.stack.length === 0);
    for (const viewer of ['p1', 'p2', 'p3', 'p4'] as PlayerId[]) {
      render(<GameBoard view={viewFor(s, viewer)} cardsMayOverlap />);
      const seat = (id: string) => document.querySelector(`.player-panel[data-player-id="${id}"]`) as HTMLElement;
      expect(within(seat('p1')).getByText('Monarch')).toBeTruthy();
      expect(within(seat('p1')).getByText('Initiative')).toBeTruthy();
      for (const other of ['p2', 'p3', 'p4']) {
        expect(within(seat(other)).queryByText('Monarch')).toBeNull();
        expect(within(seat(other)).queryByText('Initiative')).toBeNull();
      }
      cleanup();
    }
    s = passUntil(s, (x) => x.turn.step === 'end' && x.zones.stack.length === 1);
    expect(s.log.map((l) => l.text)).toContain("The monarch's triggered ability triggers: At the beginning of the monarch's end step, that player draws a card. (Alice is the monarch and draws a card)");
    render(<GameBoard view={viewFor(s, 'p3')} cardsMayOverlap />);
    expect(forLines()).toEqual(['For: Alice draws a card']);
  });
});
