/**
 * CR 903.9: the owner's `commanderZone` question says what moved the commander (the cause in words and the resolving spell with its controller) and,
 * for a library, where in it the commander would go, so the app can say so.
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { act, answerUntilPriority, card, commanderScenario, find, forests, legend, pass, tweak } from './helpers';

const TITANIA = legend('Test Titania', '{G}', ['2', '2'], ['G']);
const BOB = legend('Test Bob Commander', '{G}', ['1', '1'], ['G']);
const KILL = card('Test Kill', '{G}', 'Instant', 'Destroy target creature.');
const EXILE = card('Test Exile', '{G}', 'Instant', 'Exile target creature.');
const BOTTOM = card('Test Bottom', '{G}', 'Instant', "Put target creature on the bottom of its owner's library.");
const SHRINK = card('Test Shrink', '{G}', 'Instant', 'Target creature gets -5/-5 until end of turn.');
const BOLT = card('Test Bolt', '{G}', 'Instant', 'Test Bolt deals 3 damage to any target.');
const OBLATE = card('Test Oblate', '{G}', 'Instant', 'The owner of target nonland permanent shuffles it into their library, then draws two cards.');
const TOP = card('Test Top', '{G}', 'Instant', "Put target creature on top of its owner's library.");

function board(): GameState {
  const s = commanderScenario({
    p1Commanders: [TITANIA], p2Commanders: [BOB], defs: [KILL, EXILE, BOTTOM, SHRINK, BOLT, OBLATE, TOP],
    p1: { battlefield: [...forests(3), 'Test Titania'], hand: ['Test Kill', 'Test Exile', 'Test Bottom', 'Test Shrink', 'Test Bolt', 'Test Oblate', 'Test Top'] },
  });
  return tweak(s, (t) => {
    const id = t.zones.battlefield.find((x) => t.objects[x]!.defId === TITANIA.id)!;
    t.zones.command = t.zones.command.filter((x) => t.objects[x]!.defId !== TITANIA.id);
    for (const x of Object.keys(t.objects)) if (t.objects[x]!.defId === TITANIA.id && x !== id) delete t.objects[x];
    t.objects[id]!.cardId = t.players[0]!.commanders![0]!.card;
  });
}
const titaniaOn = (s: GameState): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.defId === TITANIA.id)!;
function castAt(s: GameState, spell: string): GameState {
  const t = answerUntilPriority(act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') }), [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: titaniaOn(s) }] }]);
  return pass(pass(t));
}

describe('CR 903.9: the commander question names what moved the commander', () => {
  it('903.9a destroyed: "destroyed" by the spell, with its controller', () => {
    const s = castAt(board(), 'Test Kill');
    expect(s.pending).toMatchObject({ kind: 'commanderZone', rule: '903.9a', zone: 'graveyard', how: 'destroyed' });
    expect((s.pending as { by?: string }).by).toBe(`Test Kill (${s.players[0]!.name})`);
  });

  it('903.9a exiled: names the exiling spell', () => {
    const s = castAt(board(), 'Test Exile');
    expect(s.pending).toMatchObject({ kind: 'commanderZone', rule: '903.9a', zone: 'exile' });
    expect((s.pending as { by?: string }).by).toMatch(/^Test Exile \(/);
  });

  it('903.9a toughness 0 after the spell resolved (a state-based action): the reason with what lowered the toughness, no spell', () => {
    const s = castAt(board(), 'Test Shrink');
    expect(s.pending).toMatchObject({ kind: 'commanderZone', rule: '903.9a', zone: 'graveyard', how: 'toughness 0 or less from Test Shrink' });
    expect((s.pending as { by?: string }).by).toBeUndefined();
    expect(s.objects[s.pending!.kind === 'commanderZone' ? s.pending!.object : '']?.commanderMovedWhy).toBeUndefined(); // used up by the question
  });

  it('903.9a lethal damage (a state-based action): the reason with the source of the damage', () => {
    const s = castAt(board(), 'Test Bolt');
    expect(s.pending).toMatchObject({ kind: 'commanderZone', rule: '903.9a', zone: 'graveyard', how: 'lethal damage from Test Bolt' });
    expect((s.pending as { by?: string }).by).toBeUndefined();
  });

  it('903.9b to the bottom of the library: where in the library, and by what', () => {
    const s = castAt(board(), 'Test Bottom');
    expect(s.pending).toMatchObject({ kind: 'commanderZone', rule: '903.9b', zone: 'library', libraryPlace: 'bottom' });
    expect((s.pending as { by?: string }).by).toMatch(/^Test Bottom \(/);
  });

  it('903.9b shuffled into the library (Oblation): no place in the library is named, not "on top"', () => {
    const s = castAt(board(), 'Test Oblate');
    expect(s.pending).toMatchObject({ kind: 'commanderZone', rule: '903.9b', zone: 'library' });
    expect((s.pending as { libraryPlace?: unknown }).libraryPlace).toBeUndefined();
  });

  it('903.9b on top of the library: "top"', () => {
    const s = castAt(board(), 'Test Top');
    expect(s.pending).toMatchObject({ kind: 'commanderZone', rule: '903.9b', zone: 'library', libraryPlace: 'top' });
  });
});
