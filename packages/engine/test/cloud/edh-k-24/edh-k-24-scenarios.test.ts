/**
 * Commander worker edh-k-24: the round's readings played through the engine with synthetic cards (invented names), compiled by the game's default compiler.
 * CR cites are from memory: unverified.
 *
 *   CR 605.3b, 603.7, 202.3, 406.1, 601.2   "{4}, {T}: Add {W}{U}{B}{R}{G}. When you next cast a spell this turn, exile cards from the top of your library until you exile an instant or
 *                                            sorcery card with lesser mana value. Until end of turn, you may cast that card without paying its mana cost. Put each other card exiled this way
 *                                            on the bottom of your library in a random order." (Codie, Vociferous Codex)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, find, legal, pass, pool, scenario } from '../../m3/scenario';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const activateOf = (s: GameState, name: string) => legal(s, 'p1', 'activate').find((a) => a.object !== undefined && nameOf(s, a.object) === name);
const libNames = (s: GameState): string[] => s.zones.library['p1']!.map((id) => nameOf(s, id));
const exiledNames = (s: GameState): string[] => s.zones.exile.filter((id) => s.objects[id]!.owner === 'p1').map((id) => nameOf(s, id));

const CODEX = card('Test Codex', 'Artifact', '{4}, {T}: Add {W}{U}{B}{R}{G}. When you next cast a spell this turn, exile cards from the top of your library until you exile an instant or sorcery card with lesser mana value. Until end of turn, you may cast that card without paying its mana cost. Put each other card exiled this way on the bottom of your library in a random order.');
const SPELL3 = card('Test Spell Three', 'Sorcery', 'You gain 1 life.', undefined, '{1}{W}{U}');
const BIG = card('Test Big Sorcery', 'Sorcery', 'You gain 5 life.', undefined, '{4}{R}');
const SMALL = card('Test Small Instant', 'Instant', 'You gain 3 life.', undefined, '{U}');
const EQUAL = card('Test Equal Instant', 'Instant', 'You gain 2 life.', undefined, '{1}{R}{B}');
const BEAR = card('Test Library Bear', 'Creature — Bear', '', ['1', '1'], '{1}');
const SPELL3B = card('Test Spell Three B', 'Sorcery', 'You gain 1 life.', undefined, '{1}{B}{R}');

const board = (library: string[], extraHand: string[] = []): GameState =>
  scenario(['Forest'], {
    defs: [CODEX, SPELL3, SPELL3B, BIG, SMALL, EQUAL, BEAR],
    p1: { hand: ['Test Spell Three', ...extraHand], battlefield: ['Test Codex', 'Forest', 'Forest', 'Forest', 'Forest'], library },
  });
const activated = (s0: GameState): GameState => settle(act(s0, activateOf(s0, 'Test Codex')!.action));

describe('CR 605.3b, 603.7, 202.3, 406.1: "{4}, {T}: Add {W}{U}{B}{R}{G}. When you next cast a spell this turn, exile cards ... until you exile an instant or sorcery card with lesser mana value ..." (Codie, Vociferous Codex)', () => {
  it('the card is fully automated and its activation is a mana ability', () => {
    expect(full(CODEX), JSON.stringify(CODEX.automation)).toBe(true);
    const s = board([]);
    expect(activateOf(s, 'Test Codex')?.isMana).toBe(true);
  });
  it('the next spell (mana value 3): cards are exiled until an instant or sorcery with mana value below 3 (not 3, not 5); that card may be cast free, every other exiled card goes to the bottom', () => {
    const s0 = board(['Test Library Bear', 'Test Big Sorcery', 'Test Equal Instant', 'Test Small Instant', 'Test Library Bear'].concat([]));
    let s = activated(s0);
    expect(pool(s, 'p1')).toBe('BGRUW');
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Spell Three', 'hand') }));
    s = settle(s);
    // the delayed trigger is on the stack above the spell; let it resolve
    expect(s.zones.stack.length).toBe(2);
    s = settle(pass(s));
    s = settle(pass(s));
    expect(exiledNames(s)).toEqual(['Test Small Instant']);
    const lib = libNames(s);
    // the card after the one the exile stopped at stays on top; the three cards exiled before it are at the bottom
    expect(lib[0]).toBe('Test Library Bear');
    expect(lib.slice(-3).sort()).toEqual(['Test Big Sorcery', 'Test Equal Instant', 'Test Library Bear']);
    expect(lib.slice(1, lib.length - 3).every((n) => n === 'Plains')).toBe(true);
    // the free cast of the card (the Threefold spell resolves first, then the card is cast without paying)
    s = resolveAll(s);
    const castSmall = legal(s, 'p1', 'cast').find((a) => a.object !== undefined && nameOf(s, a.object) === 'Test Small Instant');
    expect(castSmall).toBeDefined();
    const before = s.players.find((p) => p.id === 'p1')!.life;
    s = resolveAll(act(s, castSmall!.action));
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(before + 3);
    expect(exiledNames(s)).toEqual([]);
  });
  it('negative: it is used up by the first spell; a second spell cast the same turn exiles nothing', () => {
    const s0 = board(['Test Small Instant', 'Test Library Bear'], ['Test Spell Three B']);
    let s = activated(s0);
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Spell Three', 'hand') })));
    const libAfterFirst = libNames(s).length;
    expect(exiledNames(s)).toEqual(['Test Small Instant']);
    // cast the second spell with leftover mana: no new exile
    for (const m of ['B', 'R', 'G']) s.players[0]!.manaPool.push({ type: m } as never);
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Spell Three B', 'hand') })));
    expect(libNames(s).length).toBe(libAfterFirst);
    expect(exiledNames(s)).toEqual(['Test Small Instant']);
  });
  it('negative: a library without an instant or sorcery with lesser mana value: every card is exiled, then all of them go back to the bottom (the library is the same size)', () => {
    const s0 = board(['Test Big Sorcery', 'Test Library Bear']);
    const total = s0.zones.library['p1']!.length;
    let s = activated(s0);
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Spell Three', 'hand') })));
    expect(exiledNames(s)).toEqual([]);
    expect(libNames(s).length).toBe(total);
  });
  it('negative: the mana ability alone, with no spell cast, exiles nothing', () => {
    const s0 = board(['Test Small Instant']);
    const total = s0.zones.library['p1']!.length;
    const s = activated(s0);
    expect(exiledNames(s)).toEqual([]);
    expect(libNames(s).length).toBe(total);
  });
});

// ---- Long List of the Ents -----------------------------------------------------------------------------------------------------------------------------------
import { answer } from '../../m3/scenario';

const LONGLIST = card('Test Longlist', 'Artifact', "{0}: Note a creature type that hasn't been noted for this artifact. When you next cast a creature spell of that type this turn, that creature enters with an additional +1/+1 counter on it.");
const ELF = card('Test Elf Scout', 'Creature — Elf Scout', '', ['1', '1'], '{0}');
const ELF2 = card('Test Elf Archer', 'Creature — Elf Archer', '', ['1', '1'], '{0}');
const GOBLIN = card('Test Goblin Scout', 'Creature — Goblin Scout', '', ['1', '1'], '{0}');
const CHANGELING = card('Test Shapeshifter', 'Creature — Shapeshifter', 'Changeling', ['1', '1'], '{0}');
const SORCERY = card('Test Elf Song', 'Sorcery', 'You gain 1 life.', undefined, '{0}');

const listBoard = (hand: string[]): GameState => scenario([], { defs: [LONGLIST, ELF, ELF2, GOBLIN, CHANGELING, SORCERY], p1: { hand, battlefield: ['Test Longlist'] } });
/** Activate the artifact and note this creature type; the chosen name must be one of the options offered. */
function note(s0: GameState, type: string): GameState {
  let s = act(s0, activateOf(s0, 'Test Longlist')!.action);
  s = settle(s);
  for (let guard = 0; guard < 6 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; guard++) s = pass(s); // both players pass: the activated ability resolves
  const d = s.pending as unknown as { kind: string; options?: string[] } | null;
  expect(d?.kind).toBe('chooseName');
  expect(d?.options).toContain(type);
  return resolveAll(answer(s, { kind: 'chooseName', name: type } as never));
}
const bearCounters = (s: GameState, name: string): number => s.objects[find(s, name, 'battlefield')]!.counters['+1/+1'] ?? 0;

describe('CR 205.3m, 607.2d, 603.7: "Note a creature type that hasn\'t been noted for this Saga. When you next cast a creature spell of that type this turn, that creature enters with an additional +1/+1 counter on it." (Long List of the Ents)', () => {
  it('the card is fully automated', () => expect(full(LONGLIST), JSON.stringify(LONGLIST.automation)).toBe(true));
  it('the next creature spell of the noted type enters with an additional +1/+1 counter; a creature of another type cast before it does not use it up', () => {
    let s = note(listBoard(['Test Goblin Scout', 'Test Elf Scout']), 'Elf');
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Goblin Scout', 'hand') })));
    expect(bearCounters(s, 'Test Goblin Scout')).toBe(0);
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Elf Scout', 'hand') })));
    expect(bearCounters(s, 'Test Elf Scout')).toBe(1);
  });
  it('negative: it is used up by the first matching spell (a second Elf gets nothing); a non-creature spell with the type in its name does not count', () => {
    let s = note(listBoard(['Test Elf Song', 'Test Elf Scout', 'Test Elf Archer']), 'Elf');
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Elf Song', 'hand') })));
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Elf Scout', 'hand') })));
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Elf Archer', 'hand') })));
    expect(bearCounters(s, 'Test Elf Scout')).toBe(1);
    expect(bearCounters(s, 'Test Elf Archer')).toBe(0);
  });
  it('a changeling has every creature type, so it is a creature spell of the noted type', () => {
    let s = note(listBoard(['Test Shapeshifter']), 'Goblin');
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Shapeshifter', 'hand') })));
    expect(bearCounters(s, 'Test Shapeshifter')).toBe(1);
  });
  it('a type already noted for this artifact is not offered again, and each note keeps its own type (two notes in one turn: an Elf and a Goblin each get a counter, once)', () => {
    let s = note(listBoard(['Test Elf Scout', 'Test Goblin Scout', 'Test Elf Archer']), 'Elf');
    let s1 = settle(act(s, activateOf(s, 'Test Longlist')!.action));
    for (let guard = 0; guard < 6 && s1.pending?.kind === 'priority' && s1.zones.stack.length > 0; guard++) s1 = pass(s1);
    const d = s1.pending as unknown as { kind: string; options?: string[] };
    expect(d.kind).toBe('chooseName');
    expect(d.options).not.toContain('Elf');
    expect(d.options).toContain('Goblin');
    s = resolveAll(answer(s1, { kind: 'chooseName', name: 'Goblin' } as never));
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Elf Scout', 'hand') })));
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Goblin Scout', 'hand') })));
    expect(bearCounters(s, 'Test Elf Scout')).toBe(1);
    expect(bearCounters(s, 'Test Goblin Scout')).toBe(1);
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Elf Archer', 'hand') })));
    expect(bearCounters(s, 'Test Elf Archer')).toBe(0);
  });
});

describe('CR 603.7c: a delayed trigger keeps the type chosen when it was created (plain choice used twice in a turn)', () => {
  const PICK = card('Test Picker', 'Artifact', '{0}: Choose a creature type. When you next cast a creature spell of that type this turn, that creature enters with an additional +1/+1 counter on it.');
  it('an Elf chosen first and a Goblin second: each creature gets exactly one counter', () => {
    const s0 = scenario([], { defs: [PICK, ELF, GOBLIN], p1: { hand: ['Test Elf Scout', 'Test Goblin Scout'], battlefield: ['Test Picker'] } });
    const choose = (s: GameState, t: string): GameState => {
      let x = settle(act(s, activateOf(s, 'Test Picker')!.action));
      for (let g = 0; g < 6 && x.pending?.kind === 'priority' && x.zones.stack.length > 0; g++) x = pass(x);
      return resolveAll(answer(x, { kind: 'chooseName', name: t } as never));
    };
    let s = choose(choose(s0, 'Elf'), 'Goblin');
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Elf Scout', 'hand') })));
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Goblin Scout', 'hand') })));
    expect(bearCounters(s, 'Test Elf Scout')).toBe(1);
    expect(bearCounters(s, 'Test Goblin Scout')).toBe(1);
  });
});
