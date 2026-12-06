/**
 * Lasting effects and delayed triggered abilities that name a card are shown on it (board/lasting.ts, CR 611.2, 603.7, 610.3), and what waits for the viewer's
 * next spell is named above the prompt (board/NextSpellNotice.tsx, CR 601.2f, 611.2). Driven with the real engine: a Sneak Attack-like "put a creature onto the
 * battlefield, it gains haste, sacrifice it at the beginning of the next end step", a pump and a "can't block" until end of turn, a Banisher Priest-like
 * "exile ... until ~ leaves the battlefield", a flicker that returns the card at the beginning of the next end step, and "the next instant or sorcery spell you
 * cast this turn costs {1} less".
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { lastingMarkers } from '../../src/board/lasting';
import { grantedMarkers } from '../../src/board/Markers';
import { NextSpellNotice } from '../../src/board/NextSpellNotice';
import { act, answer, find, findAll, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Test Sneak', 'Enchantment', '{0}: You may put a creature card from your hand onto the battlefield. That creature gains haste. Sacrifice the creature at the beginning of the next end step.'),
  card('Test Growth', 'Instant', 'Target creature gets +3/+3 until end of turn.'),
  card('Test Haste', 'Instant', 'Target creature gains haste until end of turn.'),
  card('Test Falter', 'Instant', 'Target creature can\'t block this turn.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
  card('Test Priest', 'Creature — Human Cleric', 'When Test Priest enters, exile target creature an opponent controls until Test Priest leaves the battlefield.', ['2', '2']),
  card('Test Flicker', 'Instant', 'Exile target creature you control. Return that card to the battlefield under its owner\'s control at the beginning of the next end step.'),
  card('Test Next', 'Instant', 'The next instant or sorcery spell you cast this turn costs {1} less to cast.'),
];

let picks: ObjectId[] = [];
function settle(s: GameState): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: picks.shift()! }] } as DecisionAnswer);
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [picks.shift()!] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
}
function play(s: GameState, label: string, targets: ObjectId[] = []): GameState {
  picks = targets;
  s = settle(act(s, legal(s, 'p1').find((a) => a.label.includes(label))!.action));
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = settle(pass(s));
  return s;
}
function start(): GameState {
  let s = scenario([], { p1: { battlefield: ['Test Sneak', 'Test Bear'], hand: ['Test Bear', 'Test Growth', 'Test Haste', 'Test Falter', 'Test Flicker', 'Test Priest', 'Test Next'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const texts = (v: GameView, id: ObjectId): string[] => lastingMarkers(v, v.objects[id]!).map((m) => m.text);

describe('lasting effects and delayed triggers on the cards they name', () => {
  it('CR 603.7: the creature Sneak Attack put onto the battlefield shows it will be sacrificed at the next end step', () => {
    let s = start();
    s = play(s, 'Test Sneak', [find(s, 'Test Bear', 'hand', 'p1')]);
    const sneaked = findAll(s, 'Test Bear', 'battlefield', 'p1').find((id) => s.objects[id]!.controlledSinceTurn === s.turn.number)!;
    const v = viewFor(s, 'p1');
    expect(texts(v, sneaked)).toEqual(['Will be sacrificed at the beginning of the next end step (Test Sneak)']);
    render(<GameBoard view={v} />);
    expect(screen.getAllByText('Will be sacrificed at the beginning of the next end step (Test Sneak)').length).toBeGreaterThan(0);
  });
  it('CR 611.2a: a pump, a gained ability and "can\'t block" until end of turn say so, with their source', () => {
    let s = start();
    const mine = find(s, 'Test Bear', 'battlefield', 'p1');
    const theirs = find(s, 'Test Bear', 'battlefield', 'p2');
    s = play(s, 'Cast Test Growth', [mine]);
    s = play(s, 'Cast Test Haste', [mine]);
    s = play(s, 'Cast Test Falter', [theirs]);
    const v = viewFor(s, 'p1');
    expect(texts(v, mine)).toEqual(['+3/+3 until end of turn (Test Growth)']);
    expect(grantedMarkers(v, v.objects[mine]!).map((m) => m.text)).toEqual(['Has: Haste until end of turn']);
    expect(texts(v, theirs)).toEqual(['Can\'t block until end of turn (Test Falter)']);
    // the opponent sees the same public effects
    expect(texts(viewFor(s, 'p2'), theirs)).toEqual(['Can\'t block until end of turn (Test Falter)']);
  });
  it('CR 610.3: the card Banisher Priest exiled shows until when, and the Priest shows what it holds', () => {
    let s = start();
    const theirs = find(s, 'Test Bear', 'battlefield', 'p2');
    s = play(s, 'Cast Test Priest', [theirs]);
    const priest = find(s, 'Test Priest', 'battlefield', 'p1');
    const exiled = find(s, 'Test Bear', 'exile', 'p2');
    const v = viewFor(s, 'p2');
    expect(texts(v, exiled)).toEqual(['Exiled until Test Priest leaves the battlefield']);
    expect(texts(v, priest)).toEqual(['Holds Test Bear until it leaves the battlefield']);
  });
  it('CR 603.7: a flickered card in exile shows it returns at the next end step', () => {
    let s = start();
    s = play(s, 'Cast Test Flicker', [find(s, 'Test Bear', 'battlefield', 'p1')]);
    const exiled = find(s, 'Test Bear', 'exile', 'p1');
    expect(texts(viewFor(s, 'p1'), exiled)).toEqual(['Returns to the battlefield at the beginning of the next end step (Test Flicker)']);
  });
  it('CR 601.2f: "the next instant or sorcery spell you cast this turn costs {1} less" is named until a spell uses it', () => {
    let s = start();
    s = play(s, 'Cast Test Next');
    render(<GameBoard view={viewFor(s, 'p1')} prompt={<NextSpellNotice />} />);
    expect(screen.getByRole('status', { name: 'Your next spell this turn' }).textContent).toBe('Your next instant or sorcery spell this turn costs {1} less to cast (Test Next).');
    s = play(s, 'Cast Test Growth', [find(s, 'Test Bear', 'battlefield', 'p1')]);
    expect(viewFor(s, 'p1').turn.nextSpell ?? []).toEqual([]);
  });
});
