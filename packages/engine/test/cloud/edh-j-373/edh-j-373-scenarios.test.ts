/**
 * edh-j-373 (Commander replacement worker): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names; the
 * wordings are the real cards'). CR cites are from memory and listed as unverified in the record.
 *
 *   CR 121.1, 406.1, 608.2c, 608.2h, 111.2, 707.2   "{T}: Target player draws a card, then exiles a card from their hand. If a creature card is exiled this way, that player creates a token
 *                                                   that's a copy of that card." (Arcane Artisan)
 *   CR 607.2a, 603.7, 513.1, 406.2                   "When this creature leaves the battlefield, exile all tokens created with it at the beginning of the next end step." (Arcane Artisan)
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState, type ObjectId, type TargetChoice } from '../../../src/index';
import { act, find, scenario } from '../../m3/scenario';
import { toStep } from '../../m4/helpers';
import { card, cast, full, resolveAll, tokens } from '../cmd3/helpers';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const ARTISAN = card('Test Artisan', 'Creature — Human Wizard', "{T}: Target player draws a card, then exiles a card from their hand. If a creature card is exiled this way, that player creates a token that's a copy of that card.\nWhen this creature leaves the battlefield, exile all tokens created with it at the beginning of the next end step.", ['1', '1']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const ROCK = card('Test Rock', 'Artifact', '');
const SLAY = card('Test Slay', 'Instant', 'Destroy target creature.');
const MUSTER = card('Test Muster', 'Sorcery', 'Create a 1/1 white Soldier creature token.');

function activate(s: GameState, targetPlayer: 'p1' | 'p2', picks: ObjectId[]): GameState {
  const a = legalActions(s, 'p1').find((x) => x.kind === 'activate');
  if (!a) throw new Error('no ability');
  return resolveAll(act(s, a.action), { targets: [{ kind: 'player', id: targetPlayer }], objects: picks });
}

describe('Arcane Artisan: draws, then exiles a card from their hand', () => {
  it('is automated', () => expect(full(ARTISAN)).toBe(true));
  it('a creature card exiled from the hand: its owner gets a token copy of it', () => {
    let s = scenario([], { defs: [ARTISAN, BEAR, ROCK], p1: { hand: ['Test Bear'], library: ['Test Rock', 'Test Rock'], battlefield: ['Test Artisan'] } });
    s = activate(s, 'p1', [find(s, 'Test Bear', 'hand')]);
    expect(s.zones.exile.length).toBe(1);
    expect(tokens(s)).toHaveLength(1);
    expect(s.defs[s.objects[tokens(s)[0]!]!.defId]!.name).toBe('Test Bear');
  });
  it('the negative case: a noncreature card exiled makes no token', () => {
    let s = scenario([], { defs: [ARTISAN, BEAR, ROCK], p1: { hand: [], library: ['Test Rock', 'Test Rock'], battlefield: ['Test Artisan'] } });
    s = activate(s, 'p1', []);
    expect(s.zones.exile.length).toBe(1);
    expect(tokens(s)).toHaveLength(0);
  });
  it('aimed at the opponent, the opponent creates the token', () => {
    let s = scenario([], { defs: [ARTISAN, BEAR], p1: { battlefield: ['Test Artisan'] }, p2: { library: ['Test Bear', 'Test Bear'] } });
    s = activate(s, 'p2', []);
    expect(tokens(s, 'p2')).toHaveLength(1);
    expect(tokens(s, 'p1')).toHaveLength(0);
  });
});

describe('Arcane Artisan: exile all tokens created with it at the beginning of the next end step', () => {
  it('after it leaves, its token is exiled at the next end step; a token made by something else stays', () => {
    let s = scenario([], { defs: [ARTISAN, BEAR, SLAY, MUSTER], p1: { hand: ['Test Bear', 'Test Slay', 'Test Muster'], library: ['Test Muster', 'Test Muster'], battlefield: ['Test Artisan'] } });
    s = resolveAll(cast(s, 'Test Muster'));
    const other = tokens(s)[0]!;
    s = activate(s, 'p1', [find(s, 'Test Bear', 'hand')]);
    expect(tokens(s)).toHaveLength(2);
    s = resolveAll(cast(s, 'Test Slay', { targets: [obj(find(s, 'Test Artisan', 'battlefield'))] }));
    expect(tokens(s)).toHaveLength(2); // not yet: the end step
    s = resolveAll(toStep(s, 'end')); // the delayed trigger waits on the stack at the beginning of the end step
    expect(tokens(s)).toEqual([other]);
  });
  it('the negative case: while it stays, the token stays through the end step', () => {
    let s = scenario([], { defs: [ARTISAN, BEAR], p1: { hand: ['Test Bear'], library: ['Test Bear', 'Test Bear'], battlefield: ['Test Artisan'] } });
    s = activate(s, 'p1', [find(s, 'Test Bear', 'hand')]);
    s = toStep(s, 'end');
    expect(tokens(s)).toHaveLength(1);
  });
});
