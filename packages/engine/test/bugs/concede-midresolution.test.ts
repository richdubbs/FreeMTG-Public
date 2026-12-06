/**
 * CR 104.3a, 800.4a: a concession made while a spell resolves applies to the game as it is at that moment: the choices already made in the resolution
 * (a split into piles, a vote) stay made, nothing that already happened is done again, and the log keeps what happened in the order it happened. A player
 * who concedes while holding priority passes it on (CR 800.4a): the players who have not passed yet still get it before the top of the stack resolves.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, answer, concede, drive, find, lifeOf, logHas, mpScenario, pass, playerOf } from '../m12/rules/helpers';
import { card } from '../cloud/cmd3/helpers';

const FACT = card('Test Fact', 'Instant', 'Reveal the top five cards of your library. An opponent separates those cards into two piles. Put one pile into your hand and the other into your graveyard.');
const names = (s: GameState, ids: readonly string[]) => ids.map((id) => s.defs[s.objects[id]!.defId]!.name);
const texts = (s: GameState) => s.log.map((l) => l.text);

/** Alice casts the Fact; everyone passes; she chooses Bob, who is asked to split the five cards revealed (`split` puts the first one alone in the first pile). */
function factSplitByBob(): GameState {
  let s = mpScenario({ cards: ['Grizzly Bears', 'Hill Giant'], defs: [FACT],
    zones: { p1: { hand: ['Test Fact'], library: ['Hill Giant', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] } } });
  s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Fact', 'hand', 'p1') }));
  for (let i = 0; i < 8 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  s = answer(s, { kind: 'chooseOption', ids: ['p2'] });
  expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p2' });
  return s;
}
const split = (s: GameState): GameState => answer(s, { kind: 'chooseObjects', ids: [(s.pending as { options: string[] }).options[0]!] });
const pickPile = (s: GameState): GameState => answer(s, { kind: 'chooseOption', ids: ['pile1'] });
/** The card names of a pile, as its option reads ("Pile 1: Grizzly Bears, Plains"). */
const pileNames = (s: GameState, id: string): string[] => {
  const label = (s.pending as { options: { id: string; label: string }[] }).options.find((o) => o.id === id)!.label;
  return label.slice(label.indexOf(':') + 1).split(',').map((x) => x.trim()).filter((x) => x !== '').sort();
};
/** The names of the cards that are in `after`'s zone and were not in `before`'s. */
const added = (before: readonly string[], after: GameState, ids: readonly string[]): string[] => names(after, ids.filter((id) => !before.includes(id))).sort();

describe('CR 800.4a: a concession while Fact or Fiction resolves keeps the piles that were made', () => {
  it('Bob, who split the piles, concedes while Alice picks one: Alice still picks from those piles, nobody splits again', () => {
    const s = split(factSplitByBob());
    expect(s.pending).toMatchObject({ kind: 'chooseOption', player: 'p1', prompt: 'Test Fact: choose a pile.' });
    const piles = (s.pending as { options: unknown }).options;
    const t = concede(s, 'p2').state;
    expect(playerOf(t, 'p2').left).toBeDefined();
    expect(t.pending).toMatchObject({ kind: 'chooseOption', player: 'p1', prompt: 'Test Fact: choose a pile.' });
    expect((t.pending as { options: unknown }).options).toEqual(piles);
    expect(logHas(t, /starts resolving again|asked again|taken back/)).toBe(false);
    expect(texts(t).filter((x) => /reveals/.test(x))).toHaveLength(1);
    const [chosen, other] = [pileNames(t, 'pile1'), pileNames(t, 'pile2')];
    const [hand, yard] = [[...t.zones.hand['p1']!], [...t.zones.graveyard['p1']!]];
    const u = pickPile(t);
    expect(added(hand, u, u.zones.hand['p1']!)).toEqual(chosen);
    expect(added(yard, u, u.zones.graveyard['p1']!)).toEqual([...other, 'Test Fact'].sort());
    expect(u.zones.stack).toEqual([]);
    expect(u.pending).toMatchObject({ kind: 'priority' });
  });

  it('Dan concedes while Bob splits, then Bob concedes while Alice picks: the split and the pick stand, no priority in the middle of the resolution', () => {
    let s = factSplitByBob();
    s = concede(s, 'p4').state;
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p2' });
    expect(logHas(s, /starts resolving again|asked again|taken back/)).toBe(false);
    s = split(s);
    expect(s.pending).toMatchObject({ kind: 'chooseOption', player: 'p1', prompt: 'Test Fact: choose a pile.' });
    const piles = (s.pending as { options: unknown }).options;
    const t = concede(s, 'p2').state;
    expect([playerOf(t, 'p2').left, playerOf(t, 'p4').left].every((x) => x !== undefined)).toBe(true);
    expect(t.pending).toMatchObject({ kind: 'chooseOption', player: 'p1', prompt: 'Test Fact: choose a pile.' });
    expect((t.pending as { options: unknown }).options).toEqual(piles);
    expect(logHas(t, /starts resolving again|asked again|taken back|Priority passes to/)).toBe(false);
    expect(texts(t).filter((x) => /reveals/.test(x))).toHaveLength(1);
    expect(texts(t).filter((x) => /casts Test Fact/.test(x))).toHaveLength(1);
    const [chosen, other] = [pileNames(t, 'pile1'), pileNames(t, 'pile2')];
    const [hand, yard] = [[...t.zones.hand['p1']!], [...t.zones.graveyard['p1']!]];
    const u = pickPile(t);
    expect(added(hand, u, u.zones.hand['p1']!)).toEqual(chosen);
    expect(added(yard, u, u.zones.graveyard['p1']!)).toEqual([...other, 'Test Fact'].sort());
    // the Fact resolved once: it is not back on the stack and nobody was given priority with it there
    expect(u.zones.stack).toEqual([]);
    expect(texts(u).filter((x) => /reveals/.test(x))).toHaveLength(1);
    expect(u.pending).toMatchObject({ kind: 'priority' });
  });
});

/** Alice casts Council's Judgment; everyone passes (Dan last); the vote begins with Alice. */
function judgment(): GameState {
  let s = mpScenario({ cards: ["Council's Judgment", 'Grizzly Bears', 'Hill Giant', 'Plains'],
    zones: { p1: { hand: ["Council's Judgment"], battlefield: ['Plains', 'Plains', 'Plains'] }, p3: { battlefield: ['Grizzly Bears'] }, p4: { battlefield: ['Hill Giant'] } } });
  s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, "Council's Judgment", 'hand', 'p1') }));
  for (let i = 0; i < 8 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1' });
  return s;
}
const exiled = (s: GameState) => names(s, s.zones.exile).sort();

describe("CR 800.4a, 701.38a: a concession during Council's Judgment's vote keeps the votes already cast", () => {
  it('Bob voted for the Bears and concedes while Carol votes: his vote still counts, the 2-2 tie exiles both', () => {
    let s = judgment();
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p3');
    const giant = find(s, 'Hill Giant', 'battlefield', 'p4');
    s = answer(s, { kind: 'chooseObjects', ids: [bears] });
    s = answer(s, { kind: 'chooseObjects', ids: [bears] });
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p3' });
    const t = concede(s, 'p2').state;
    expect(t.pending).toMatchObject({ kind: 'chooseObjects', player: 'p3' });
    expect(logHas(t, /starts resolving again|asked again|taken back/)).toBe(false);
    let u = answer(t, { kind: 'chooseObjects', ids: [giant] });
    u = answer(u, { kind: 'chooseObjects', ids: [giant] });
    expect(exiled(u)).toEqual(['Grizzly Bears', 'Hill Giant']);
  });

  it('Dan, who passed last, concedes during Bob\'s vote: the log keeps his pass and Alice\'s vote before the concession, with no priority line', () => {
    let s = judgment();
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p3');
    s = answer(s, { kind: 'chooseObjects', ids: [bears] });
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p2' });
    expect(s.suspended?.action).toMatchObject({ type: 'pass', player: 'p4' });
    const before = texts(s);
    const t = concede(s, 'p4').state;
    expect(texts(t).slice(0, before.length)).toEqual(before); // nothing already logged is rewritten
    expect(texts(t).slice(before.length)[0]).toBe('Dan concedes.');
    expect(logHas(t, /Priority passes to/)).toBe(false);
    expect(t.pending).toMatchObject({ kind: 'chooseObjects', player: 'p2' });
    let u = answer(t, { kind: 'chooseObjects', ids: [bears] });
    expect(u.pending).toMatchObject({ kind: 'chooseObjects', player: 'p3' });
    u = answer(u, { kind: 'chooseObjects', ids: [bears] });
    expect(u.pending).toMatchObject({ kind: 'priority' }); // Dan does not vote
    expect(exiled(u)).toEqual(['Grizzly Bears']);
  });
});

describe('CR 603.3d, 800.4a: a trigger already on the stack keeps its target when another player concedes', () => {
  it('Alice\'s Blood Artist trigger aims at Bob; Bob concedes while choosing his own trigger\'s target: Alice is not asked again, her trigger does nothing', () => {
    let s = mpScenario({ cards: ['Lightning Bolt', 'Mountain', 'Blood Artist'],
      zones: { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Blood Artist'] }, p2: { battlefield: ['Blood Artist'] }, p4: { battlefield: ['Blood Artist'] } } });
    const artist = find(s, 'Blood Artist', 'battlefield', 'p2');
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') }), [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: artist }] }]);
    for (let i = 0; i < 8 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.pending).toMatchObject({ kind: 'chooseTargets', player: 'p1' });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    expect(s.pending).toMatchObject({ kind: 'chooseTargets', player: 'p2' });
    const t = concede(s, 'p2').state;
    expect(logHas(t, /asked again|starts resolving again|taken back/)).toBe(false);
    expect(t.pending).toMatchObject({ kind: 'chooseTargets', player: 'p4' });
    let u = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p3' }] });
    for (let i = 0; i < 12 && u.zones.stack.length > 0 && u.pending?.kind === 'priority'; i++) u = pass(u);
    expect(u.zones.stack).toEqual([]);
    expect([lifeOf(u, 'p1'), lifeOf(u, 'p3'), lifeOf(u, 'p4')]).toEqual([20, 19, 21]); // Alice's trigger had no legal target left (CR 608.2b)
  });
});

/** Alice casts Shock at `target`; it waits on the stack with Alice holding priority. */
function shockAt(target: string): GameState {
  const s = mpScenario({ cards: ['Shock', 'Mountain'], zones: { p1: { hand: ['Shock'], battlefield: ['Mountain'] } } });
  return drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Shock', 'hand', 'p1') }), [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: target }] }]);
}
const holder = (s: GameState): string | undefined => (s.pending?.kind === 'priority' ? s.pending.player : undefined);

describe('CR 800.4a, 117.3d, 117.4: the player holding priority over a spell concedes', () => {
  it('Alice and Bob passed, Carol concedes holding priority: Dan, who has not passed, still gets priority before the Shock resolves', () => {
    let s = pass(pass(shockAt('p2')));
    expect(holder(s)).toBe('p3');
    s = concede(s, 'p3').state;
    expect(s.zones.stack).toHaveLength(1);
    expect(holder(s)).toBe('p4');
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(logHas(s, /Priority passes to Dan/, 'CR 800.4a')).toBe(true);
    s = pass(s); // Alice, Bob and Dan have now passed in succession (CR 117.4)
    expect(s.zones.stack).toEqual([]);
    expect(lifeOf(s, 'p2')).toBe(18);
  });

  it('Alice passed, Bob concedes holding priority: Carol and then Dan each get priority before the Shock resolves', () => {
    let s = pass(shockAt('p3'));
    expect(holder(s)).toBe('p2');
    s = concede(s, 'p2').state;
    expect(holder(s)).toBe('p3');
    s = pass(s);
    expect(s.zones.stack).toHaveLength(1);
    expect(holder(s)).toBe('p4');
    s = pass(s);
    expect(s.zones.stack).toEqual([]);
    expect(lifeOf(s, 'p3')).toBe(18);
  });

  it('Alice, Bob and Carol passed, Dan concedes holding priority: the Shock resolves at once and the log does not claim Alice got priority', () => {
    let s = pass(pass(pass(shockAt('p2'))));
    expect(holder(s)).toBe('p4');
    s = concede(s, 'p4').state;
    expect(s.zones.stack).toEqual([]);
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(logHas(s, /Priority passes to/)).toBe(false);
    expect(logHas(s, /Every player still in the game has passed in succession/, 'CR 117.4')).toBe(true);
    expect(holder(s)).toBe('p1'); // CR 117.3b: after the resolution, the active player receives priority
  });
});
