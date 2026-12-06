/**
 * edh-k-1010: "Whenever a spell or ability you control causes one or more cards to be exiled from an opponent's library, you may play those cards until the end of your next turn."
 * (The Madcap Jester), played through the engine with synthetic cards (design 6.10). CR cites from memory: unverified.
 *
 *   CR 400.3, 406.3, 603.2c, 608.2, 109.5, 611.2a
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { legalActions } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => s.objects[id]!.defId).sort();
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const playable = (s: GameState, id: ObjectId): boolean => legalActions(s, 'p1').some((a) => a.object === id && (a.kind === 'cast' || a.kind === 'playLand'));

describe('CR 603.2c, 608.2, 109.5: "Whenever a spell or ability you control causes one or more cards to be exiled from an opponent\'s library, you may play those cards until the end of your next turn."', () => {
  const JESTER = card('Test Jester', 'Enchantment', "Whenever a spell or ability you control causes one or more cards to be exiled from an opponent's library, you may play those cards until the end of your next turn. Mana of any type can be spent to cast spells this way.", undefined, '{0}');
  const PEEK = card('Test Peek', 'Instant', 'Each opponent exiles the top card of their library.', undefined, '{0}');
  const SELFPEEK = card('Test SelfPeek', 'Instant', 'Exile the top card of your library.', undefined, '{0}');
  const MILL = card('Test Mill', 'Instant', 'Target player mills two cards.', undefined, '{0}');
  const A = card('Test Alpha', 'Artifact', '', undefined, '{0}');
  const B = card('Test Beta', 'Artifact', '', undefined, '{0}');
  const C = card('Test Gamma', 'Artifact', '', undefined, '{0}');
  const TWO = card('Test Two', 'Instant', 'Each opponent exiles the top two cards of their library.', undefined, '{0}');
  const defs = [TWO, JESTER, PEEK, SELFPEEK, MILL, A, B, C];
  it('is full', () => expect(full(JESTER)).toBe(true));
  it('your spell makes an opponent exile the top card of their library: you may play it', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Jester'], hand: ['Test Peek'] }, p2: { library: ['Test Alpha', 'Test Beta'] } });
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Peek', 'hand', 'p1') }));
    expect(exiled(s)).toContain('Test Alpha');
    const id = find(s, 'Test Alpha', 'exile');
    expect(playable(s, id)).toBe(true);
    expect(playable(s, find(s, 'Test Beta', 'library'))).toBe(false);
  });
  it('an opponent\'s own spell exiling their library gives you nothing; neither does your own library', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Jester'], hand: ['Test SelfPeek'], library: ['Test Gamma'] }, p2: { library: ['Test Alpha'] } });
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test SelfPeek', 'hand', 'p1') }));
    expect(exiled(s)).toContain('Test Gamma');
    expect(playable(s, find(s, 'Test Gamma', 'exile'))).toBe(false);
  });
  it('a mill (to the graveyard) is no exile', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Jester'], hand: ['Test Mill'] }, p2: { library: ['Test Alpha', 'Test Beta'] } });
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Mill', 'hand', 'p1') }), (p) => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer : undefined));
    expect(exiled(s)).toEqual([]);
  });
  it('one spell exiling two cards: both can be played', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Jester'], hand: ['Test Two'] }, p2: { library: ['Test Alpha', 'Test Beta', 'Test Gamma'] } });
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Two', 'hand', 'p1') }));
    expect(exiled(s)).toEqual(['Test Alpha', 'Test Beta']);
    expect(playable(s, find(s, 'Test Alpha', 'exile'))).toBe(true);
    expect(playable(s, find(s, 'Test Beta', 'exile'))).toBe(true);
  });
  it("an opponent's spell exiling their own library is no spell of yours: nothing to play", () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Jester'] }, p2: { hand: ['Test SelfPeek'], library: ['Test Alpha'] } });
    const s1 = pass(s0);
    expect(s1.pending?.player).toBe('p2');
    const s = drive(act(s1, { type: 'cast', player: 'p2', card: find(s1, 'Test SelfPeek', 'hand', 'p2') }));
    expect(exiled(s)).toContain('Test Alpha');
    expect(playable(s, find(s, 'Test Alpha', 'exile'))).toBe(false);
  });
});
