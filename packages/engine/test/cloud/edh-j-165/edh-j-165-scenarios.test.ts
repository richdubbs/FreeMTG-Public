/**
 * edh-j-165: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). Each test is named after the
 * rule it checks, with its negative case. CR cites are from memory: unverified.
 *
 *   CR 608.2d, 701.16a, 401.3   "Each player chooses a card name. Then each player reveals the top card of their library. If the card a player revealed has the name they chose, that player puts it into their hand. If it doesn't, that player puts it on the bottom of their library." (Conundrum Sphinx)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, legal, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const LOG = process.env['EDHJ165_LOG'] === '1';

function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (LOG && p.kind !== 'priority') console.log(JSON.stringify(p).slice(0, 600));
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const hand = (s: GameState, p: PlayerId): string[] => s.zones.hand[p]!.map((id) => defOf(s, id)).sort();
const top = (s: GameState, p: PlayerId): string => defOf(s, s.zones.library[p]![0]!);
const bottom = (s: GameState, p: PlayerId): string => defOf(s, s.zones.library[p]!.at(-1)!);
const yard = (s: GameState, p: PlayerId): string[] => s.zones.graveyard[p]!.map((id) => defOf(s, id)).sort();
const field = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort();
const activate = (s: GameState, label: string, pl: PlayerId = 'p1'): GameState => act(s, legal(s, pl, 'activate').find((a) => a.label.includes(label))!.action);

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{3}{R}');
const WISP = card('Test Wisp', 'Creature — Spirit', '', ['1', '1'], '{1}');

describe('CR 608.2d, 701.16a, 401.3: "Each player chooses a card name. Then each player reveals the top card of their library. If the card a player revealed has the name they chose, that player puts it into their hand. If it doesn\'t, that player puts it on the bottom of their library."', () => {
  const SPHINX = card('Test Sphinx', 'Artifact', "{0}: Each player chooses a card name. Then each player reveals the top card of their library. If the card a player revealed has the name they chose, that player puts it into their hand. If it doesn't, that player puts it on the bottom of their library.");
  const run = (names: Record<PlayerId, string>, top1 = ['Test Bear', 'Test Ogre'], top2 = ['Test Ogre', 'Test Bear']): GameState => {
    const s0 = scenario([], { defs: [SPHINX, BEAR, OGRE], p1: { battlefield: ['Test Sphinx'], library: top1 }, p2: { library: top2 } });
    return drive(activate(s0, 'Test Sphinx'), (p) => (p.kind === 'chooseName' ? { kind: 'chooseName', name: names[p.player as PlayerId] } : undefined) as DecisionAnswer | undefined);
  };
  it('is full', () => expect(full(SPHINX)).toBe(true));
  it('a player whose top card has the name they chose puts it into their hand; the other puts theirs on the bottom of their library', () => {
    const s = run({ p1: 'Test Bear', p2: 'Test Bear' });
    expect(hand(s, 'p1')).toEqual(['Test Bear']);
    expect(top(s, 'p1')).toBe('Test Ogre');
    expect(hand(s, 'p2')).toEqual([]);
    expect(bottom(s, 'p2')).toBe('Test Ogre');
    expect(top(s, 'p2')).toBe('Test Bear');
  });
  it('each player\'s own name is compared with their own card: both right, both wrong', () => {
    const right = run({ p1: 'Test Bear', p2: 'Test Ogre' });
    expect(hand(right, 'p1')).toEqual(['Test Bear']);
    expect(hand(right, 'p2')).toEqual(['Test Ogre']);
    const wrong = run({ p1: 'Test Ogre', p2: 'Test Bear' });
    expect(hand(wrong, 'p1')).toEqual([]);
    expect(hand(wrong, 'p2')).toEqual([]);
    expect(bottom(wrong, 'p1')).toBe('Test Bear');
    expect(bottom(wrong, 'p2')).toBe('Test Ogre');
  });
});
