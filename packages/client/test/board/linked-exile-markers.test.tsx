/**
 * A card an Oblivion Ring-like permanent exiled is marked with what holds it and when it returns, and the permanent names what it holds (board/lasting.ts,
 * CR 607.2a: the "When ~ leaves the battlefield, return the exiled card" ability reads the card the enter ability exiled). Driven with the real engine and the
 * Oracle texts of Oblivion Ring, Journey to Nowhere, Fiend Hunter, Detention Sphere and Banishing Light.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { HIDDEN_DEF, compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { lastingMarkers } from '../../src/board/lasting';
import { act, answer, find, findAll, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const RETURN = 'When this enchantment leaves the battlefield, return the exiled card to the battlefield under its owner\'s control.';
const DEFS = [
  card('Oblivion Ring', 'Enchantment', `When this enchantment enters, exile another target nonland permanent.\n${RETURN}`),
  card('Journey to Nowhere', 'Enchantment', `When this enchantment enters, exile target creature.\n${RETURN}`),
  card('Fiend Hunter', 'Creature — Human Cleric', 'When this creature enters, you may exile another target creature.\nWhen this creature leaves the battlefield, return the exiled card to the battlefield under its owner\'s control.', ['1', '3']),
  card('Detention Sphere', 'Enchantment', 'When this enchantment enters, you may exile target nonland permanent not named Detention Sphere and all other permanents with the same name as that permanent.\nWhen this enchantment leaves the battlefield, return the exiled cards to the battlefield under their owner\'s control.'),
  card('Banishing Light', 'Enchantment', 'When this enchantment enters, exile target nonland permanent an opponent controls until this enchantment leaves the battlefield.'),
  card('Test Exiler', 'Enchantment', 'When this enchantment enters, exile target creature.'),
  card('Test Shatter', 'Instant', 'Destroy target nonland permanent.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
];

let picks: ObjectId[] = [];
function settle(s: GameState): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: picks.shift()! }] } as DecisionAnswer);
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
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
function start(hand: string[], theirs: string[] = ['Test Bear']): GameState {
  let s = scenario([], { p1: { hand: [...hand, 'Test Shatter'] }, p2: { battlefield: theirs }, defs: DEFS });
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const texts = (v: GameView, id: ObjectId): string[] => lastingMarkers(v, v.objects[id]!).map((m) => m.text);

describe('Oblivion Ring-like linked exile on both cards', () => {
  for (const ring of ['Oblivion Ring', 'Journey to Nowhere', 'Fiend Hunter']) {
    it(`CR 607.2a: the card ${ring} exiled says what holds it, and ${ring} names it, for both players; both go once it returns`, () => {
      let s = start([ring]);
      s = play(s, `Cast ${ring}`, [find(s, 'Test Bear', 'battlefield', 'p2')]);
      const holder = find(s, ring, 'battlefield', 'p1');
      const exiled = find(s, 'Test Bear', 'exile', 'p2');
      for (const p of ['p1', 'p2'] as const) {
        const v = viewFor(s, p);
        expect(texts(v, exiled)).toEqual([`Exiled by ${ring}; returns when it leaves the battlefield`]);
        expect(texts(v, holder)).toEqual(['Holds Test Bear']);
      }
      render(<GameBoard view={viewFor(s, 'p2')} />);
      expect(screen.getAllByText('Holds Test Bear').length).toBeGreaterThan(0);
      s = play(s, 'Cast Test Shatter', [holder]);
      const back = find(s, 'Test Bear', 'battlefield', 'p2');
      expect(texts(viewFor(s, 'p2'), back)).toEqual([]);
    });
  }
  it('CR 607.2a: Detention Sphere names every card it exiled', () => {
    let s = start(['Detention Sphere'], ['Test Bear', 'Test Bear']);
    s = play(s, 'Cast Detention Sphere', [find(s, 'Test Bear', 'battlefield', 'p2')]);
    const v = viewFor(s, 'p2');
    const exiled = findAll(s, 'Test Bear', 'exile', 'p2');
    expect(exiled).toHaveLength(2);
    for (const id of exiled) expect(texts(v, id)).toEqual(['Exiled by Detention Sphere; returns when it leaves the battlefield']);
    expect(texts(v, find(s, 'Detention Sphere', 'battlefield', 'p1'))).toEqual(['Holds Test Bear, Test Bear']);
  });
  it('an "until ~ leaves the battlefield" exile keeps its one marker, and an exile with no return ability gets none', () => {
    let s = start(['Banishing Light', 'Test Exiler'], ['Test Bear', 'Test Bear']);
    s = play(s, 'Cast Banishing Light', [find(s, 'Test Bear', 'battlefield', 'p2')]);
    const banished = find(s, 'Test Bear', 'exile', 'p2');
    expect(texts(viewFor(s, 'p2'), banished)).toEqual(['Exiled until Banishing Light leaves the battlefield']);
    s = play(s, 'Cast Test Exiler', [find(s, 'Test Bear', 'battlefield', 'p2')]);
    const gone = findAll(s, 'Test Bear', 'exile', 'p2').find((id) => id !== banished)!;
    const v = viewFor(s, 'p2');
    expect(texts(v, gone)).toEqual([]);
    expect(texts(v, find(s, 'Test Exiler', 'battlefield', 'p1'))).toEqual([]);
  });
  it('CR 400.2: a held card the viewer can\'t see is not named on the permanent', () => {
    let s = start(['Oblivion Ring']);
    s = play(s, 'Cast Oblivion Ring', [find(s, 'Test Bear', 'battlefield', 'p2')]);
    const v = viewFor(s, 'p1');
    const exiled = find(s, 'Test Bear', 'exile', 'p2');
    const hidden: GameView = { ...v, objects: { ...v.objects, [exiled]: { ...v.objects[exiled]!, defId: HIDDEN_DEF, faceDown: true } } };
    expect(texts(hidden, find(s, 'Oblivion Ring', 'battlefield', 'p1'))).toEqual(['Holds Face-down permanent']);
  });
});
