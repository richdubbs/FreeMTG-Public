/**
 * edh-j-397 (Commander replacement worker, round edh-j-397): the round's readings played through the engine with synthetic cards (invented names, design 6.10).
 * CR cites from memory (unverified).
 *
 *   CR 701.20a, 608.2d, 701.14a  "Target opponent reveals the top three cards of their library, may put a creature card from among them onto the battlefield, then puts the rest into
 *                                their graveyard. You do the same with the top three cards of your library. If two creatures are put onto the battlefield this way, those creatures
 *                                fight each other." (Guild Feud; Scryfall ruling: if either player puts no creature onto the battlefield, nothing fights)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId, PlayerId } from '../../../src/index';
import { answer, card, find, full, passBoth, scenario } from '../r3-cost/support';
import { act } from '../../m3/scenario';

const TEXT = 'When this creature enters, target opponent reveals the top three cards of their library, may put a creature card from among them onto the battlefield, then puts the rest into their graveyard. You do the same with the top three cards of your library. If two creatures are put onto the battlefield this way, those creatures fight each other.';
const MAGE = card('Test Feud Mage', 'Creature — Wizard', TEXT, '{0}', ['1', '5']);
const MY_BEAR = card('Test Mine Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const MY_ELK = card('Test Mine Elk', 'Creature — Elk', '', '{0}', ['1', '1']);
const THEIR_OX = card('Test Their Ox', 'Creature — Ox', '', '{0}', ['3', '3']);
const THEIR_BOLT = card('Test Their Bolt', 'Instant', 'You gain 5 life.', '{0}');
const defs = [MAGE, MY_BEAR, MY_ELK, THEIR_OX, THEIR_BOLT];

const board = (p1Lib: string[], p2Lib: string[]): GameState =>
  scenario([], { defs, p1: { hand: ['Test Feud Mage'], library: p1Lib }, p2: { library: p2Lib } });
const lib = (s: GameState, p: PlayerId): string[] => s.zones.library[p]!.map((id) => s.objects[id]!.defId);
const gy = (s: GameState, p: PlayerId): string[] => s.zones.graveyard[p]!.map((id) => s.objects[id]!.defId);
const onField = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name);

/** Cast the mage and answer the decisions: `theirs` and `mine` are the creature names each player puts (undefined: none). Records who was asked. */
function play(s0: GameState, theirs: string | undefined, mine: string | undefined, asked: PlayerId[] = []): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Feud Mage', 'hand', 'p1') });
  for (let i = 0; i < 40 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
    const p = s.pending!;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    else if (p.kind === 'chooseObjects') {
      asked.push(p.player);
      const want = p.player === 'p2' ? theirs : mine;
      const ids = p.options.filter((o) => s.objects[o]!.defId === want);
      s = answer(s, { kind: 'chooseObjects', ids });
    } else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else s = passBoth(s);
  }
  return s;
}

describe('Guild Feud\'s three sentences', () => {
  it('is fully automated', () => expect(full(MAGE)).toBe(true));
  it('both creatures enter, the opponent chose theirs, the rest of each top three goes to its owner\'s graveyard, and the two creatures fight each other', () => {
    const asked: PlayerId[] = [];
    const s = play(board(['Test Mine Bear', 'Plains', 'Plains'], ['Test Their Ox', 'Test Their Bolt', 'Plains']), 'Test Their Ox', 'Test Mine Bear', asked);
    expect(asked).toEqual(['p2', 'p1']);
    const ox = onField(s, 'Test Their Ox')[0]!;
    expect(s.objects[ox]!.controller).toBe('p2');
    expect(s.objects[ox]!.damage).toBe(2); // the bear's power
    expect(onField(s, 'Test Mine Bear')).toEqual([]); // 3 damage kills the 2/2
    expect(gy(s, 'p2').sort()).toEqual(['Plains', 'Test Their Bolt']);
    expect(gy(s, 'p1').sort()).toEqual(['Plains', 'Plains', 'Test Mine Bear']);
    expect(lib(s, 'p2').length).toBe(20 - 0); // three cards left the library of each player
    expect(lib(s, 'p1').length).toBe(20);
  });
  it('the opponent puts nothing onto the battlefield (a creature among the cards but declined): nothing fights', () => {
    const s = play(board(['Test Mine Bear', 'Plains', 'Plains'], ['Test Their Ox', 'Plains', 'Plains']), undefined, 'Test Mine Bear');
    expect(onField(s, 'Test Their Ox')).toEqual([]);
    expect(gy(s, 'p2')).toContain('Test Their Ox');
    const bear = onField(s, 'Test Mine Bear')[0]!;
    expect(s.objects[bear]!.damage ?? 0).toBe(0);
  });
  it('you put nothing onto the battlefield: nothing fights, the opponent\'s creature stays undamaged', () => {
    const s = play(board(['Test Mine Bear', 'Plains', 'Plains'], ['Test Their Ox', 'Plains', 'Plains']), 'Test Their Ox', undefined);
    const ox = onField(s, 'Test Their Ox')[0]!;
    expect(s.objects[ox]!.damage ?? 0).toBe(0);
    expect(gy(s, 'p1')).toContain('Test Mine Bear');
  });
  it('no creature card among the opponent\'s top three: only your creature enters and nothing fights', () => {
    const s = play(board(['Test Mine Elk', 'Plains', 'Plains'], ['Test Their Bolt', 'Plains', 'Plains']), undefined, 'Test Mine Elk');
    expect(gy(s, 'p2').length).toBe(3);
    const elk = onField(s, 'Test Mine Elk')[0]!;
    expect(s.objects[elk]!.damage ?? 0).toBe(0);
  });
  it('a creature card that is not among the top three is never put onto the battlefield (it is the fourth card)', () => {
    const s = play(board(['Plains', 'Plains', 'Plains', 'Test Mine Bear'], ['Plains', 'Plains', 'Plains', 'Test Their Ox']), 'Test Their Ox', 'Test Mine Bear');
    expect(onField(s, 'Test Their Ox')).toEqual([]);
    expect(onField(s, 'Test Mine Bear')).toEqual([]);
    expect(lib(s, 'p2')[0]).toBe('Test Their Ox');
  });
});
