/**
 * The computer's answer to the commander-zone choice (CR 903.9a-b) when its commander would go to its hand: it keeps it there. A cast from the hand pays no
 * commander tax (CR 903.8 counts only casts from the command zone), so the command zone would only make the next cast cost {2} more. A commander that would
 * go to the library, a graveyard or exile still goes to the command zone.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState, type ObjectId } from '@openmtg/engine';
import { act, answer, answerUntilPriority, card, commanderScenario, find, forests, legend, pass, tweak } from '../../../engine/test/m11/rules/helpers';
import { castTax, makeCtx } from '../../src/context';
import { chooseAction } from '../../src/index';

const TITANIA = legend('Test Titania', '{G}', ['2', '2'], ['G']);
const BOB = legend('Test Bob Commander', '{G}', ['1', '1'], ['G']);
const BOUNCE = card('Test Bounce', '{G}', 'Instant', "Return target creature to its owner's hand.");
const TUCK = card('Test Tuck', '{G}', 'Instant', "Put target creature on top of its owner's library.");
const KILL = card('Test Kill', '{G}', 'Instant', 'Destroy target creature.');

function board(): GameState {
  const s = commanderScenario({
    p1Commanders: [TITANIA], p2Commanders: [BOB], defs: [BOUNCE, TUCK, KILL],
    p1: { battlefield: [...forests(3), 'Test Titania'], hand: ['Test Bounce', 'Test Tuck', 'Test Kill'] },
  });
  return tweak(s, (t) => {
    const id = titaniaOn(t);
    const rec = t.players[0]!.commanders![0]!;
    t.zones.command = t.zones.command.filter((x) => t.objects[x]!.defId !== TITANIA.id);
    for (const x of Object.keys(t.objects)) if (t.objects[x]!.defId === TITANIA.id && x !== id) delete t.objects[x];
    t.objects[id]!.cardId = rec.card;
    rec.casts = 1; // cast once from the command zone already: the next cast from there costs {2} more
  });
}
const titaniaOn = (s: GameState): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.defId === TITANIA.id)!;
const titania = (s: GameState): { id: ObjectId; zone: string } => { const o = Object.values(s.objects).find((x) => x.defId === TITANIA.id)!; return { id: o.id, zone: o.zone }; };

function castAt(s: GameState, spell: string): GameState {
  const t = answerUntilPriority(act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') }), [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: titaniaOn(s) }] }]);
  return pass(pass(t));
}
/** The computer answers the pending commander-zone choice for p1. */
function computerAnswers(s: GameState): GameState {
  const d = s.pending!;
  expect(d).toMatchObject({ kind: 'commanderZone', player: 'p1' });
  const a = chooseAction(viewFor(s, 'p1'), d, 'cmd-7-79');
  if (a.type !== 'answer') throw new Error('expected an answer');
  return answer(s, a.answer);
}

describe('the computer keeps a bounced commander in its hand (CR 903.9b, 903.8)', () => {
  it('bounced: it stays in the hand, and casting it from there pays no tax', () => {
    const s = castAt(board(), 'Test Bounce');
    expect(s.pending).toMatchObject({ kind: 'commanderZone', rule: '903.9b', zone: 'hand' });
    const t = computerAnswers(s);
    expect(titania(t).zone).toBe('hand');
    const v = viewFor(t, 'p1');
    expect(castTax(makeCtx(v, v.pending!, 'x'), titania(t).id)).toBe(0);
  });

  it('put into the library: it goes to the command zone', () => {
    const t = computerAnswers(castAt(board(), 'Test Tuck'));
    expect(titania(t).zone).toBe('command');
  });

  it('destroyed: it goes to the command zone', () => {
    const t = computerAnswers(castAt(board(), 'Test Kill'));
    expect(titania(t).zone).toBe('command');
  });
});
