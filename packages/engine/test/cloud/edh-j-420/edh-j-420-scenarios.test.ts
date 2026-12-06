/**
 * Commander round edh-j-420: "If ~ would die, return it to its owner's hand instead. Until that player's next turn, that player plays with that card revealed in their hand and can't
 * play it." played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler. CR cites are from memory: unverified.
 *
 *   CR 614.1a, 700.4, 400.3   the replacement of the object's own death by a return to its owner's hand
 *   CR 402.3                  the card is revealed in its owner's hand until that player's next turn
 *   CR 601.3, 305.1           it can be neither cast nor played until then; a different copy in the hand is free to be played (Scryfall ruling 2009-10-01)
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState, type ObjectId } from '../../../src/index';
import { canSee } from '../../../src/core/view';
import { advanceTo, act, answer, find, put, scenario } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';
import { card, cast, full, resolveAll } from '../cmd3/helpers';

const FOWL = card('Test Cinder Fowl', 'Creature — Bird', 'Flying\nIf this creature would die, return it to its owner\'s hand instead. Until that player\'s next turn, that player plays with that card revealed in their hand and can\'t play it.', ['2', '2']);
const PLAIN = card('Test Plain Ogre', 'Creature — Ogre', '', ['2', '2']);
const SMITE = card('Test Smite', 'Sorcery', 'Destroy target creature.');
const castable = (s: GameState, id: ObjectId, player = 'p1'): boolean => legalActions(s, player).some((a) => a.kind === 'cast' && a.object === id);

const game = (): { s: GameState; fowl: ObjectId; ogre: ObjectId } => {
  let fowl = '', ogre = '';
  const s = tweak(scenario([], { defs: [FOWL, PLAIN, SMITE], p1: { hand: [SMITE.name] } }), (t) => {
    fowl = put(t, 'p1', 'battlefield', 'Test Cinder Fowl'); ogre = put(t, 'p1', 'battlefield', 'Test Plain Ogre');
  });
  return { s, fowl, ogre };
};
const handOf = (s: GameState, defId: string): ObjectId[] => (s.zones.hand['p1'] ?? []).filter((id) => s.objects[id]!.defId === defId);

describe('CR 614.1a, 402.3, 601.3: Firestorm Phoenix\'s reading', () => {
  it('is full', () => { expect(full(FOWL)).toBe(true); });
  it('it returns to its owner\'s hand instead of dying, revealed to every player, and cannot be cast until its owner\'s next turn begins', () => {
    const g = game();
    const s1 = resolveAll(cast(g.s, 'Test Smite', { targets: [{ kind: 'object', id: g.fowl }] }));
    const back = handOf(s1, 'Test Cinder Fowl');
    expect(back).toHaveLength(1);
    expect((s1.zones.graveyard['p1'] ?? []).some((id) => s1.objects[id]!.defId === 'Test Cinder Fowl')).toBe(false);
    expect(s1.objects[back[0]!]!.revealHold).toBe('p1');
    expect(canSee(s1, s1.objects[back[0]!]!, 'p2')).toBe(true); // revealed to the opponent
    expect(castable(s1, back[0]!)).toBe(false); // can't be played now
    const s2 = advanceTo(s1, s1.turn.number + 1, 'main1'); // the opponent's turn: still held
    expect(s2.objects[back[0]!]!.revealHold).toBe('p1');
    expect(canSee(s2, s2.objects[back[0]!]!, 'p2')).toBe(true);
    const s3 = advanceTo(s2, s2.turn.number + 1, 'main1'); // its owner's next turn: the hold has ended
    expect(s3.objects[back[0]!]!.revealHold).toBeUndefined();
    expect(canSee(s3, s3.objects[back[0]!]!, 'p2')).toBe(true); // no longer held revealed, but the opponent saw it go into that hand and still knows it
    expect(castable(s3, back[0]!)).toBe(true);
  });
  it('negative: a different copy in the hand can still be cast (the hold is on that card only)', () => {
    const g = game();
    const withSecond = tweak(g.s, (t) => { put(t, 'p1', 'hand', 'Test Cinder Fowl'); });
    const spare = handOf(withSecond, 'Test Cinder Fowl')[0]!;
    const s1 = resolveAll(cast(withSecond, 'Test Smite', { targets: [{ kind: 'object', id: g.fowl }] }));
    const [a, b] = handOf(s1, 'Test Cinder Fowl');
    const held = s1.objects[a!]!.revealHold !== undefined ? a! : b!;
    expect(handOf(s1, 'Test Cinder Fowl')).toHaveLength(2);
    expect(held).not.toBe(spare);
    expect(castable(s1, held)).toBe(false);
    expect(castable(s1, spare)).toBe(true);
    expect(canSee(s1, s1.objects[spare]!, 'p2')).toBe(false);
  });
  it('negative: a creature without the ability dies normally and is not held', () => {
    const g = game();
    const s1 = resolveAll(cast(g.s, 'Test Smite', { targets: [{ kind: 'object', id: g.ogre }] }));
    expect(handOf(s1, 'Test Plain Ogre')).toHaveLength(0);
    expect((s1.zones.graveyard['p1'] ?? []).some((id) => s1.objects[id]!.defId === 'Test Plain Ogre')).toBe(true);
  });
});

describe('CR 701.23a-b, 701.20a, 701.24a: "Target player searches their library and/or graveyard for a card named X, reveals it, and puts it into their hand. If they search their library this way, they shuffle."', () => {
  const HUNT = card('Test Hunt Cry', 'Sorcery', 'Choose one or both --\n• Return target creature to its owner\'s hand.\n• Target player searches their library and/or graveyard for a card named Test Plain Ogre, reveals it, and puts it into their hand. If they search their library this way, they shuffle.');
  const ogres = (s: GameState, zone: 'hand' | 'library' | 'graveyard', p: string): ObjectId[] => (s.zones[zone][p] ?? []).filter((id) => s.objects[id]!.defId === 'Test Plain Ogre');
  const setup = (): GameState => tweak(scenario([], { defs: [HUNT, PLAIN, FOWL], p1: { hand: [HUNT.name] } }), (t) => {
    put(t, 'p2', 'library', 'Test Plain Ogre'); put(t, 'p2', 'graveyard', 'Test Plain Ogre'); put(t, 'p2', 'library', 'Test Cinder Fowl');
  });
  it('is full', () => { expect(full(HUNT)).toBe(true); });
  /** Cast the spell choosing the search mode and p2 as the target, then pass until done; p2 searches the zones `zones` and picks the card `pick` (or none). */
  const run = (s0: GameState, zones: string[], pick: ObjectId | null): { s: GameState; shuffled: boolean } => {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Hunt Cry', 'hand', 'p1') });
    for (let guard = 0; guard < 40 && s.pending; guard++) {
      const d = s.pending as unknown as { kind: string; player: string; options?: { id: string }[] };
      if (d.kind === 'chooseOption' && d.options!.some((o) => o.id === 'library')) s = answer(s, { kind: 'chooseOption', ids: zones });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: ['1'] });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: pick === null ? [] : [pick] });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: d.player }); } else break;
    }
    return { s, shuffled: s.log.some((l) => /Bob shuffles/.test(l.text)) };
  };
  it('the targeted player finds the named card in their graveyard and puts it into their hand; no library was searched, so no shuffle', () => {
    const s0 = setup();
    const wanted = ogres(s0, 'graveyard', 'p2')[0]!;
    const r = run(s0, ['graveyard'], wanted);
    expect(ogres(r.s, 'hand', 'p2')).toHaveLength(1); // a new object (CR 400.7): the graveyard card
    expect(ogres(r.s, 'graveyard', 'p2')).toHaveLength(0);
    expect(ogres(r.s, 'hand', 'p1')).toHaveLength(0); // not the caster's hand
    expect(ogres(r.s, 'library', 'p2')).toHaveLength(1); // the copy in the library stayed there
    expect(r.shuffled).toBe(false);
  });
  it('a card found in their library goes to their hand and that library is shuffled (they shuffle, not the caster)', () => {
    const s0 = setup();
    const wanted = ogres(s0, 'library', 'p2')[0]!;
    const r = run(s0, ['library', 'graveyard'], wanted);
    expect(ogres(r.s, 'hand', 'p2')).toHaveLength(1);
    expect(ogres(r.s, 'library', 'p2')).toHaveLength(0); // the library card was the one found
    expect(ogres(r.s, 'graveyard', 'p2')).toHaveLength(1);
    expect(r.shuffled).toBe(true);
    expect(r.s.log.some((l) => /Alice shuffles/.test(l.text))).toBe(false);
  });
  it('negative: only a card with that name can be found (the other card of their library cannot be picked)', () => {
    const s0 = setup();
    const fowl = (s0.zones.library['p2'] ?? []).find((id) => s0.objects[id]!.defId === 'Test Cinder Fowl')!;
    expect(() => run(s0, ['library'], fowl)).toThrow(/not a legal choice/);
  });
});
