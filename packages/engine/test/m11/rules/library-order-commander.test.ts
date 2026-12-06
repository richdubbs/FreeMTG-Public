/**
 * CR 401.4, 903.9b, 616.1: a commander among cards put into a library together. The owner arranges the cards before they move, and the command zone
 * replacement is offered as the commander would move, so the order question says the commander may still go to the command zone.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, type DecisionAnswer, type GameState } from '../../../src/index';
import { act, answerUntilPriority, card, commanderScenario, find, forests, legend, pass } from './helpers';

const TITANIA = legend('Test Titania', '{G}', ['2', '2'], ['G']);
const BOB = legend('Test Bob Commander', '{G}', ['1', '1'], ['G']);
const WIPE = card('Test Terminus', '{G}', 'Sorcery', "Put all creatures on the bottom of their owners' libraries.");
const BEAR = card('Test Bear', '{G}', 'Creature — Bear', '', ['2', '2']);

function board(): GameState {
  return commanderScenario({
    p1Commanders: [TITANIA], p2Commanders: [BOB], defs: [WIPE, BEAR],
    p1: { battlefield: [...forests(3), 'Test Titania', 'Test Bear'], hand: ['Test Terminus'] },
    p2: { battlefield: [] },
  });
}
function withTitania(s: GameState): GameState {
  const t = structuredClone(s);
  const id = t.zones.battlefield.find((x) => t.objects[x]!.defId === TITANIA.id)!;
  t.zones.command = t.zones.command.filter((x) => t.objects[x]!.defId !== TITANIA.id);
  for (const x of Object.keys(t.objects)) if (t.objects[x]!.defId === TITANIA.id && x !== id) delete t.objects[x];
  t.objects[id]!.cardId = t.players[0]!.commanders![0]!.card;
  return t;
}
const answer = (s: GameState, a: DecisionAnswer): GameState => {
  const r = applyAction(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer: a });
  if (r.error) throw new Error(r.error.message);
  return r.state;
};

describe('CR 401.4 with CR 903.9b: a commander among cards put on the bottom of a library together', () => {
  it('the order question names the commander and says the command zone question comes next; the others keep their order', () => {
    const start = withTitania(board());
    let s = answerUntilPriority(act(start, { type: 'cast', player: 'p1', card: find(start, 'Test Terminus', 'hand', 'p1') }));
    s = pass(pass(s));
    expect(s.pending?.kind).toBe('order');
    const d = s.pending as Extract<NonNullable<GameState['pending']>, { kind: 'order' }>;
    expect(d.prompt).toMatch(/Test Titania/);
    expect(d.prompt).toBe('Test Terminus: these cards go on the bottom of your library: put them in order, the first one nearest the top (the last one ends up at the very bottom). Test Titania is your commander: next you may put it into the command zone instead, and the other cards keep this order.');
    s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
    expect(s.pending?.kind).toBe('commanderZone');
    s = answer(s, { kind: 'commanderZone', command: true } as DecisionAnswer);
    const lib = s.zones.library['p1']!.map((id) => s.objects[id]!.defId);
    expect(lib).toContain(BEAR.id);
    expect(lib).not.toContain(TITANIA.id);
  });
});
