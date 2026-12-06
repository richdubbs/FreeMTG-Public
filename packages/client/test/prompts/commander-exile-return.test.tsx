/**
 * The 903.9a question for a commander in exile says when an effect will bring it back (Oblivion Ring's linked return, CR 607.2a; Banishing Light's
 * "until this leaves the battlefield", CR 610.3), so leaving it in exile is a choice the player can read; and the holder's zoom line counts one card as one.
 * Driven with the real engine; the decision is built for the exiled card as the engine asks it of a commander's owner.
 */
import { cleanup, render, screen } from '@testing-library/react';
import type { CardDef, CommanderZoneDecision, DecisionAnswer, GameState, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameBoard } from '../../src/board';
import { lastingMarkers } from '../../src/board/lasting';
import { CommanderZonePrompt, exileReturnNote } from '../../src/prompts/CommanderPrompts';
import { act, answer, find, findAll, legal, pass, scenario } from '../../../engine/test/m3/scenario';

afterEach(cleanup);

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
function ask(s: GameState, object: ObjectId): void {
  const d = { kind: 'commanderZone', id: 'd-cz', player: 'p2', prompt: '', rules: ['CR 903.9a'], object, card: s.objects[object]!.cardId!, rule: '903.9a', zone: 'exile' } as CommanderZoneDecision;
  const v = viewFor(s, 'p2');
  render(<GameBoard view={v} prompt={<CommanderZonePrompt d={d} view={v} legal={[]} answer={vi.fn()} act={vi.fn()} busy={false} />} />);
}

describe('903.9a: a commander exiled by an effect that returns it', () => {
  it('Oblivion Ring: the question says it comes back when Oblivion Ring leaves the battlefield', () => {
    let s = start(['Oblivion Ring']);
    s = play(s, 'Cast Oblivion Ring', [find(s, 'Test Bear', 'battlefield', 'p2')]);
    const exiled = find(s, 'Test Bear', 'exile', 'p2');
    const note = 'If you leave it in exile, it can come back: exiled by Oblivion Ring; returns when it leaves the battlefield.';
    expect(exileReturnNote(viewFor(s, 'p2'), exiled)).toBe(note);
    ask(s, exiled);
    expect(screen.getAllByText(`Test Bear was put into exile. You may put it into the command zone. ${note}`).length).toBe(2);
  });
  it('Banishing Light: "until Banishing Light leaves the battlefield"; an exile with no way back adds nothing', () => {
    let s = start(['Banishing Light', 'Test Exiler'], ['Test Bear', 'Test Bear']);
    s = play(s, 'Cast Banishing Light', [find(s, 'Test Bear', 'battlefield', 'p2')]);
    const banished = find(s, 'Test Bear', 'exile', 'p2');
    expect(exileReturnNote(viewFor(s, 'p2'), banished)).toBe('If you leave it in exile, it can come back: exiled until Banishing Light leaves the battlefield.');
    s = play(s, 'Cast Test Exiler', [find(s, 'Test Bear', 'battlefield', 'p2')]);
    const gone = findAll(s, 'Test Bear', 'exile', 'p2').find((id) => id !== banished)!;
    expect(exileReturnNote(viewFor(s, 'p2'), gone)).toBeNull();
    ask(s, gone);
    expect(screen.getAllByText('Test Bear was put into exile. You may put it into the command zone.').length).toBe(2);
  });
  it('the holder\'s line counts one held card as one: "It returns", and "They return" for two', () => {
    let s = start(['Oblivion Ring', 'Banishing Light'], ['Test Bear', 'Test Bear']);
    s = play(s, 'Cast Oblivion Ring', [find(s, 'Test Bear', 'battlefield', 'p2')]);
    s = play(s, 'Cast Banishing Light', [find(s, 'Test Bear', 'battlefield', 'p2')]);
    const v = viewFor(s, 'p2');
    const rules = (name: string): string[] => lastingMarkers(v, v.objects[find(s, name, 'battlefield', 'p1')]!).map((m) => m.rule ?? '');
    expect(rules('Oblivion Ring')).toEqual(['It returns to the battlefield when this permanent leaves the battlefield']);
    expect(rules('Banishing Light')).toEqual(['It returns when that happens (CR 610.3)']); // the board shows the marker's rule without its citation
  });
  it('Detention Sphere holding two cards: "They return"', () => {
    let s = start(['Detention Sphere'], ['Test Bear', 'Test Bear']);
    s = play(s, 'Cast Detention Sphere', [find(s, 'Test Bear', 'battlefield', 'p2')]);
    const v = viewFor(s, 'p2');
    expect(lastingMarkers(v, v.objects[find(s, 'Detention Sphere', 'battlefield', 'p1')]!).map((m) => m.rule)).toEqual(['They return to the battlefield when this permanent leaves the battlefield']);
  });
});
