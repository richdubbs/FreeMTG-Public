/**
 * Spent once-only abilities on the cards (board/onceUsed.ts, CR 602.5b): an exhaust ability (CR 702.177a) once activated says "Exhaust: used" for the
 * rest of the game, on both players' screens; a boast ability (CR 702.142a) says "Boast: used this turn" until the turn ends. Real card wordings.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { onceUsedMarkers } from '../../src/board/onceUsed';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, cost: string, type: string, text: string, pt: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard);
}
const DEFS = [
  card('Pacesetter Paragon', '{2}{R}', 'Creature — Human Pilot', 'Exhaust — {2}{R}: Put a +1/+1 counter on this creature. It gains double strike until end of turn. (Activate each exhaust ability only once.)', ['2', '2']),
  card('Usher of the Fallen', '{W}', 'Creature — Human Warrior', 'Boast — {1}{W}: Create a 1/1 white Human Warrior creature token. (Activate only if this creature attacked this turn and only once each turn.)', ['2', '1']),
];

const texts = (v: GameView, id: ObjectId): string[] => (v.objects[id] ? onceUsedMarkers(v, v.objects[id]).map((m) => m.text) : []);
function activate(s: GameState, name: string): GameState {
  const id = find(s, name, 'battlefield', 'p1');
  const a = legal(s, 'p1', 'activate').find((x) => (x.action as { source?: ObjectId }).source === id);
  if (!a) throw new Error(`no ability of ${name}`);
  let t = act(s, a.action);
  while (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
  return pass(pass(t));
}
function toStep(s: GameState, step: string, turn = s.turn.number): GameState {
  for (let i = 0; i < 60 && !(s.turn.number === turn && s.turn.step === step && s.pending?.kind === 'priority'); i++) {
    if (s.pending?.kind === 'declareAttackers') {
      const usher = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Usher of the Fallen' && s.objects[id]!.controller === s.pending!.player);
      s = answer(s, { kind: 'declareAttackers', attacks: usher ? [{ attacker: usher, defender: 'p2' }] : [] } as never);
    } else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] } as never);
    else s = pass(s);
  }
  return s;
}

describe('spent once-only abilities on the cards', () => {
  it('CR 702.177a: an exhaust ability says it is used, for both players, for the rest of the game', () => {
    let s = toStep(scenario(['Mountain'], { p1: { battlefield: ['Pacesetter Paragon', 'Mountain', 'Mountain', 'Mountain'] }, defs: DEFS }), 'main1');
    const id = find(s, 'Pacesetter Paragon', 'battlefield', 'p1');
    expect(texts(viewFor(s, 'p1'), id)).toEqual([]);
    s = activate(s, 'Pacesetter Paragon');
    expect(texts(viewFor(s, 'p1'), id)).toEqual(['Exhaust: used']);
    expect(texts(viewFor(s, 'p2'), id)).toEqual(['Exhaust: used']);
    // still used on a later turn
    s = toStep(s, 'main1', s.turn.number + 1);
    expect(texts(viewFor(s, 'p1'), id)).toEqual(['Exhaust: used']);
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(screen.getAllByText('Exhaust: used').length).toBeGreaterThan(0);
  });

  it('CR 702.142a: a boast ability says it is used this turn, and is back next turn', () => {
    let s = toStep(scenario([], { p1: { battlefield: ['Usher of the Fallen', 'Plains', 'Plains'] }, defs: DEFS }), 'main1');
    s = toStep(s, 'declareBlockers');
    const id = find(s, 'Usher of the Fallen', 'battlefield', 'p1');
    expect(texts(viewFor(s, 'p1'), id)).toEqual([]);
    s = activate(s, 'Usher of the Fallen');
    expect(texts(viewFor(s, 'p1'), id)).toEqual(['Boast: used this turn']);
    expect(texts(viewFor(s, 'p2'), id)).toEqual(['Boast: used this turn']);
    s = toStep(s, 'main1', s.turn.number + 1);
    expect(texts(viewFor(s, 'p1'), id)).toEqual([]);
  });
});
