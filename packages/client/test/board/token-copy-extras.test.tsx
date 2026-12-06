/**
 * A token copy is drawn with the copied card's picture (CR 111.10, 707.2), so the exceptions of the copy effect (CR 707.9a, 707.9b) are named on the token,
 * for both players: Heat Shimmer's haste and "At the beginning of the end step, exile this token.", Feldon of the Third Path's "it's an artifact in addition
 * to its other types", Kiki-Jiki's haste. A copy without exceptions (Quasiduplicate) gets no such line. Real Oracle wordings.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { layoutMarkers } from '../../src/board/Markers';
import { act, answer, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Heat Shimmer', 'Sorcery', 'Create a token that\'s a copy of target creature, except it has haste and "At the beginning of the end step, exile this token."'),
  card('Feldon of the Third Path', 'Legendary Creature — Human Artificer', "{2}{R}, {T}: Create a token that's a copy of target creature card in your graveyard, except it's an artifact in addition to its other types. It gains haste. Sacrifice it at the beginning of the next end step.", ['2', '3']),
  card('Kiki-Jiki, Mirror Breaker', 'Legendary Creature — Goblin Shaman', "Haste\n{T}: Create a token that's a copy of target nonlegendary creature you control, except it has haste. Sacrifice it at the beginning of the next end step.", ['2', '2']),
  card('Quasiduplicate', 'Sorcery', "Create a token that's a copy of target creature you control.\nJump-start (You may cast this card from your graveyard by discarding a card in addition to paying its other costs. Then exile this card.)"),
  card('Test Bird', 'Creature — Bird', 'Flying\nWhen Test Bird enters, you gain 1 life.', ['1', '1']),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
];

function play(s: GameState, label: string, target: ObjectId): GameState {
  s = act(s, legal(s, 'p1').find((a) => a.label.includes(label))!.action);
  for (let i = 0; i < 20; i++) {
    const d = s.pending;
    if (d?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } as DecisionAnswer);
    else if (s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return s;
}
const named = (s: GameState, name: string, kind: 'card' | 'token'): ObjectId =>
  s.zones.battlefield.find((id) => s.objects[id]!.kind === kind && DEFS.find((d) => d.id === s.objects[id]!.defId || s.objects[id]!.defId.startsWith(`copy:${name}:`))?.name === name)!;
const token = (s: GameState): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
const extras = (s: GameState, who: 'p1' | 'p2'): string[] => {
  const v = viewFor(s, who);
  return layoutMarkers(v, v.objects[token(s)]!).filter((m) => m.key === 'l:copy-extras').map((m) => m.text);
};

describe('token copies name the exceptions their picture does not show', () => {
  it('Heat Shimmer: haste and its own "exile this token" ability, on the board for both players', () => {
    let s = scenario([], { p1: { battlefield: ['Test Bear'], hand: ['Heat Shimmer'] }, p2: { battlefield: ['Test Bird'] }, defs: DEFS });
    s = play(s, 'Heat Shimmer', named(s, 'Test Bird', 'card'));
    const text = 'Copy exception: has Haste; has "At the beginning of the end step, exile this token."';
    expect(extras(s, 'p1')).toEqual([text]);
    expect(extras(s, 'p2')).toEqual([text]);
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(screen.getAllByText(text).length).toBeGreaterThan(0);
  });
  it('Feldon of the Third Path: the copy is also an artifact', () => {
    let s = scenario(['Mountain'], { p1: { battlefield: ['Feldon of the Third Path', 'Mountain', 'Mountain', 'Mountain'], graveyard: ['Test Bear'] }, defs: DEFS });
    s = play(s, 'Feldon', s.zones.graveyard.p1![0]!);
    expect(extras(s, 'p1')).toEqual(['Copy exception: also Artifact']);
    expect(extras(s, 'p2')).toEqual(['Copy exception: also Artifact']);
  });
  it('Kiki-Jiki on a creature with its own text: only the added haste is named', () => {
    let s = scenario([], { p1: { battlefield: ['Kiki-Jiki, Mirror Breaker', 'Test Bird'] }, defs: DEFS });
    s = play(s, 'Kiki-Jiki', named(s, 'Test Bird', 'card'));
    expect(extras(s, 'p2')).toEqual(['Copy exception: has Haste']);
  });
  it('Quasiduplicate: a copy without exceptions gets no line', () => {
    let s = scenario([], { p1: { battlefield: ['Test Bird'], hand: ['Quasiduplicate'] }, defs: DEFS });
    s = play(s, 'Cast Quasiduplicate', named(s, 'Test Bird', 'card'));
    expect(s.zones.battlefield.some((id) => s.objects[id]!.kind === 'token')).toBe(true);
    expect(extras(s, 'p1')).toEqual([]);
  });
});
