/**
 * edh-j-185: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). Each test is named after the
 * rule it checks, with its negative case. CR cites are from memory: unverified.
 *
 *   CR 608.2d, 400.3, 110.2   "Choose a creature card in an opponent's graveyard, then that player chooses a creature card in your graveyard. You may return those cards to the battlefield under their owners' control." (Dawnbreak Reclaimer)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, PlayerId } from '../../../src/index';
import { act, answer, find, legal, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const LOG = process.env['EDHJ185_LOG'] === '1';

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
const field = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).filter((n) => n !== 'Plains' && n !== 'Test Reclaimer').sort();
const yard = (s: GameState, p: PlayerId): string[] => s.zones.graveyard[p]!.map((id) => defOf(s, id)).sort();
const activate = (s: GameState, pl: PlayerId = 'p1'): GameState => act(s, legal(s, pl, 'activate')[0]!.action);

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{3}{R}');
const WISP = card('Test Wisp', 'Creature — Spirit', '', ['1', '1'], '{1}');
const RING = card('Test Ring', 'Artifact', "{0}: Choose a creature card in an opponent's graveyard, then that player chooses a creature card in your graveyard. You may return those cards to the battlefield under their owners' control.");
const OTHER = [RING, BEAR, OGRE, WISP];

describe('CR 608.2d, 400.3, 110.2: "Choose a creature card in an opponent\'s graveyard, then that player chooses a creature card in your graveyard. You may return those cards to the battlefield under their owners\' control."', () => {
  const run = (yes: boolean, mine: string[], theirs: string[], pick?: { p1?: string; p2?: string }): GameState => {
    const s0 = scenario([], { defs: OTHER, p1: { battlefield: ['Test Ring'], graveyard: mine }, p2: { graveyard: theirs } });
    return drive(activate(s0), (p, s) => {
      if (p.kind === 'yesNo') return { kind: 'yesNo', yes };
      if (p.kind === 'chooseObjects') {
        const want = pick?.[p.player as 'p1' | 'p2'];
        const id = want === undefined ? undefined : p.options.find((o) => defOf(s, o as ObjectId) === want);
        return { kind: 'chooseObjects', ids: id === undefined ? p.options.slice(0, p.min) : [id] } as DecisionAnswer;
      }
      return undefined;
    });
  };
  it('is full', () => expect(full(RING)).toBe(true));
  it('yes: the opponent\'s card returns under the opponent\'s control, mine returns under mine', () => {
    const s = run(true, ['Test Bear'], ['Test Ogre']);
    expect(field(s, 'p1')).toEqual(['Test Bear', 'Test Ring']);
    expect(field(s, 'p2')).toEqual(['Test Ogre']);
    expect(yard(s, 'p1')).toEqual([]);
    expect(yard(s, 'p2')).toEqual([]);
  });
  it('the opponent picks which of my cards comes back; I pick theirs', () => {
    const s = run(true, ['Test Bear', 'Test Wisp'], ['Test Ogre', 'Test Wisp'], { p1: 'Test Ogre', p2: 'Test Wisp' });
    expect(field(s, 'p2')).toEqual(['Test Ogre']);
    expect(field(s, 'p1')).toEqual(['Test Ring', 'Test Wisp']);
    expect(yard(s, 'p1')).toEqual(['Test Bear']);
    expect(yard(s, 'p2')).toEqual(['Test Wisp']);
  });
  it('no (negative): nothing returns', () => {
    const s = run(false, ['Test Bear'], ['Test Ogre']);
    expect(field(s, 'p2')).toEqual([]);
    expect(yard(s, 'p1')).toEqual(['Test Bear']);
    expect(yard(s, 'p2')).toEqual(['Test Ogre']);
  });
  it('no creature card in any opponent\'s graveyard: I choose an opponent, who chooses a card in my graveyard, and I may still return it', () => {
    const s = run(true, ['Test Bear', 'Test Wisp'], [], { p2: 'Test Wisp' });
    expect(field(s, 'p1')).toEqual(['Test Ring', 'Test Wisp']);
    expect(yard(s, 'p1')).toEqual(['Test Bear']);
  });
  it('no (negative), with no creature card in an opponent\'s graveyard: nothing returns', () => {
    const s = run(false, ['Test Bear'], []);
    expect(field(s, 'p1')).toEqual(['Test Ring']);
    expect(yard(s, 'p1')).toEqual(['Test Bear']);
  });
});
