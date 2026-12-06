/**
 * State that lives on objects and players, shown on the board: the Ring-bearer designation on its permanent and the number of temptations on its player's
 * disc (CR 701.54), what each player chose for an "each player chooses" permanent (CR 608.2d, Archangel of Strife), and the counters of a card off the
 * battlefield in its zoom (time counters on a suspended card in exile, CR 122.1, 702.62a).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { statusLines } from '../../src/cards/objectStatus';
import { answer, castAuto, find, passBoth, scenario } from '../../../engine/test/m3/scenario';
import { ALICE, editable, playGame } from './fixtures';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const RINGER = card('Test Ringer', 'Creature — Human', 'When Test Ringer enters, the Ring tempts you.', ['1', '1']);
const STRIFE = card('Archangel of Strife', 'Artifact', 'As Archangel of Strife enters, each player chooses war or peace.\nCreatures controlled by players who chose war get +3/+0.');

/** Casts `name` from p1's hand and resolves it, answering each option choice with `pick(player)`. */
function enter(defs: CardDef[], name: string, pick: (player: string) => string = () => ''): GameState {
  let s = passBoth(castAuto(scenario([], { p1: { hand: [name] }, defs }), name));
  for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
    const p = s.pending as { kind: string; player: string; options?: { id: string }[] };
    s = answer(s, { kind: 'chooseOption', ids: [pick(p.player) || p.options![0]!.id] } as DecisionAnswer);
  }
  for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = passBoth(s);
  return s;
}
const lines = (s: GameState, viewer: 'p1' | 'p2', id: string) => statusLines(viewFor(s, viewer), viewFor(s, viewer).objects[id]!).map((l) => l.text);

describe('the Ring-bearer and the Ring (CR 701.54)', () => {
  it('the chosen creature says it is the Ring-bearer, to every player', () => {
    const s = enter([RINGER], 'Test Ringer');
    const id = find(s, 'Test Ringer', 'battlefield', 'p1');
    expect(s.designations.ring?.['p1']?.bearer).toBe(id);
    expect(lines(s, 'p1', id)).toContain('Your Ring-bearer');
    const alice = viewFor(s, 'p2').players.find((p) => p.id === 'p1')!.name;
    expect(lines(s, 'p2', id)).toContain(`${alice}'s Ring-bearer`);
  });
  it('the tempted player\'s disc shows how many of The Ring\'s abilities they have', () => {
    const s = enter([RINGER], 'Test Ringer');
    render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.getByText('The Ring 1/4').getAttribute('title')).toMatch(/tempted .* 1 time;/);
  });
});

describe('CR 608.2d: "each player chooses" names who chose what', () => {
  it('Archangel of Strife: war for one player, peace for the other', () => {
    const s = enter([STRIFE], 'Archangel of Strife', (p) => (p === 'p1' ? 'war' : 'peace'));
    const id = find(s, 'Archangel of Strife', 'battlefield', 'p1');
    const bob = viewFor(s, 'p1').players.find((p) => p.id === 'p2')!.name;
    expect(lines(s, 'p1', id)).toContain(`Chosen: war (you), peace (${bob})`);
  });
});

describe('CR 122.1, 702.62a: the zoom of a card off the battlefield shows its counters', () => {
  it('a card in exile with time counters', () => {
    const game = playGame(2);
    const c = game.captured.filter((x) => x.view.viewer === ALICE && x.view.zones.hand[ALICE]!.length > 0).pop()!;
    const v = editable(c.view);
    const id = v.zones.hand[ALICE]![0]!;
    v.zones.hand[ALICE] = v.zones.hand[ALICE]!.filter((x) => x !== id);
    v.zones.exile = [...v.zones.exile, id];
    v.objects[id] = { ...v.objects[id]!, zone: 'exile', counters: { time: 3 } };
    const { container } = render(<GameBoard view={v} />);
    fireEvent.click(screen.getByRole('button', { name: /^Alice's exile/ }));
    const el = screen.getByRole('dialog').querySelector<HTMLElement>(`[data-object-id="${id}"]`)!;
    fireEvent.mouseEnter(el);
    const zoom = container.querySelector('.zoom:not(.zoom-empty)')!;
    expect(zoom.querySelector('.zoom-card .card-counter[data-counter="time"]')?.textContent).toContain('3');
  });
});
