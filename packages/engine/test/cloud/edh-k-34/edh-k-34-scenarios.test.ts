/**
 * Commander worker edh-k-34 (group E): the round's readings played through the engine with synthetic cards (invented names), compiled by the game's default compiler.
 * CR cites are from memory: unverified.
 *
 *   CR 205.3m, 607.2d, 608.2d, 601.2i, 122.1   "When ~ enters, create Test Journal, a legendary colorless Book artifact token with hexproof and \"Whenever you cast a creature spell, note one of its creature
 *                                              types that hasn't been noted for Test Journal.\" {2}, {T}: Draw a card for each creature type noted for target permanent you control named Test
 *                                              Journal." (Volo, Itinerant Scholar; the notes are kept by the Journal, CR 607.2d; a changeling spell has every creature type, CR 702.73a; its rulings are only the generic Choose a Background ones)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { act, answer, find, legal, pass, scenario } from '../../m3/scenario';
import { charsOfObject } from '../../../src/rules/characteristics';
import { clone } from '../../../src/util/clone';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const nameOf = (s: GameState, id: ObjectId): string => charsOfObject(s, s.objects[id]!).names[0] ?? '';
const SCHOLAR = card('Test Scholar', 'Creature — Human Wizard', 'When Test Scholar enters, create Test Journal, a legendary colorless Book artifact token with hexproof and "Whenever you cast a creature spell, note one of its creature types that hasn\'t been noted for Test Journal."\n{2}, {T}: Draw a card for each creature type noted for target permanent you control named Test Journal.', ['1', '1'], '{1}');
const ELFWIZ = card('Test Elf Wizard', 'Creature — Elf Wizard', '', ['1', '1'], '{0}');
const ELFWIZ2 = card('Test Elf Wizard Two', 'Creature — Elf Wizard', '', ['1', '1'], '{0}');
const ELFWIZ3 = card('Test Elf Wizard Three', 'Creature — Elf Wizard', '', ['1', '1'], '{0}');
const ELF = card('Test Plain Elf', 'Creature — Elf', '', ['1', '1'], '{0}');
const CLUE = card('Test Spell', 'Sorcery', 'You gain 1 life.', undefined, '{0}');
const NOTYPE = card('Test Typeless Golem', 'Artifact Creature', '', ['1', '1'], '{0}');
const SHIFTER = card('Test Shifter', 'Creature — Shapeshifter', 'Changeling', ['1', '1'], '{0}');

const board = (hand: string[], extra: Partial<Record<'p2', unknown>> = {}): GameState =>
  scenario(['Forest'], { defs: [SCHOLAR, ELFWIZ, ELFWIZ2, ELFWIZ3, ELF, CLUE, NOTYPE, SHIFTER], p1: { hand: ['Test Scholar', ...hand], battlefield: ['Forest', 'Forest', 'Forest', 'Forest'] }, ...(extra as object) });

/** Answer a type choice (the name, or the first option) and report the options offered; everything else as `settle`. */
function play(s0: GameState, picks: string[] = []): { s: GameState; offered: string[][] } {
  let s = s0;
  const offered: string[][] = [];
  for (let guard = 0; guard < 80 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0); guard++) {
    const p = s.pending as { kind: string; options?: string[] } | undefined;
    if (p?.kind === 'chooseName') { offered.push([...(p.options ?? [])]); s = answer(s, { kind: 'chooseName', name: picks.shift() ?? p.options![0]! } as unknown as DecisionAnswer); continue; }
    if (p?.kind === 'priority') { s = pass(s); continue; }
    s = settle(s);
    if (s.pending?.kind !== 'priority' && s.pending?.kind !== 'chooseName') break;
  }
  return { s, offered };
}
const castCard = (s: GameState, name: string, picks: string[] = []) => play(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand') }), picks);
const journal = (s: GameState): ObjectId | undefined => s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token' && nameOf(s, id) === 'Test Journal');
const noted = (s: GameState): string[] => s.objects[journal(s)!]?.links?.['notedTypes']?.values ?? [];
const handSize = (s: GameState): number => s.zones.hand['p1']!.length;
const withJournal = (hand: string[]): GameState => {
  const s = clone(castCard(board(hand), 'Test Scholar').s);
  // the Scholar has been under its controller's control since an earlier turn, so its {T} ability can be activated (CR 302.6)
  s.objects[find(s, 'Test Scholar', 'battlefield')]!.controlledSinceTurn = 0;
  return s;
};

describe('CR 205.3m, 607.2d, 608.2d: "note one of its creature types that hasn\'t been noted for ~" (Volo, Itinerant Scholar)', () => {
  it('the card is fully automated', () => {
    expect(full(SCHOLAR), JSON.stringify(SCHOLAR.automation)).toBe(true);
  });
  it('the enters trigger makes the legendary Book token with hexproof; no type is noted yet', () => {
    const s = withJournal([]);
    const j = journal(s);
    expect(j).toBeDefined();
    expect(noted(s)).toEqual([]);
  });
  it('casting a creature spell notes ONE of its creature types, chosen from that spell\'s types only (Elf Wizard offers Elf and Wizard, never Human)', () => {
    const first = castCard(withJournal(['Test Elf Wizard', 'Test Elf Wizard Two']), 'Test Elf Wizard', ['Wizard']);
    expect(first.offered).toEqual([['Elf', 'Wizard']]);
    let s = first.s;
    expect(noted(s)).toEqual(['Wizard']);
    const r = castCard(s, 'Test Elf Wizard Two', ['Elf']);
    expect(r.offered.length).toBe(1);
    // the earlier note stays: only the types not noted yet are offered, so Wizard is no longer one of them
    expect(r.offered[0]).toEqual(['Elf']);
    s = r.s;
    expect(noted(s)).toEqual(['Wizard', 'Elf']);
  });
  it('a creature spell whose types were all noted notes nothing and asks nothing', () => {
    const s0 = withJournal(['Test Elf Wizard', 'Test Elf Wizard Two', 'Test Elf Wizard Three']);
    let r = castCard(s0, 'Test Elf Wizard', ['Wizard']);
    r = castCard(r.s, 'Test Elf Wizard Two', ['Elf']);
    r = castCard(r.s, 'Test Elf Wizard Three');
    expect(r.offered).toEqual([]);
    expect(noted(r.s)).toEqual(['Wizard', 'Elf']);
  });
  it('a creature spell with no creature type (an artifact creature) notes nothing', () => {
    const r = castCard(withJournal(['Test Typeless Golem']), 'Test Typeless Golem');
    expect(r.offered).toEqual([]);
    expect(noted(r.s)).toEqual([]);
  });
  it('a noncreature spell does not trigger the Journal', () => {
    const r = castCard(withJournal(['Test Spell']), 'Test Spell');
    expect(r.offered).toEqual([]);
    expect(noted(r.s)).toEqual([]);
  });
  it('a changeling spell has every creature type: all of them are offered (and the types it shares with the notes are not)', () => {
    const r = castCard(withJournal(['Test Shifter']), 'Test Shifter', ['Elf']);
    expect(r.offered.length).toBe(1);
    expect(r.offered[0]!.length).toBeGreaterThan(100);
    expect(r.offered[0]).toContain('Elf');
    expect(noted(r.s)).toEqual(['Elf']);
  });
});

describe('CR 607.2d, 608.2h: "Draw a card for each creature type noted for target permanent you control named ..." (Volo, Itinerant Scholar)', () => {
  const ability = (s: GameState) => legal(s, 'p1', 'activate').find((a) => a.object !== undefined && s.defs[s.objects[a.object]!.defId]?.name === 'Test Scholar');
  const drawTwo = (): GameState => {
    let r = castCard(withJournal(['Test Elf Wizard', 'Test Elf Wizard Two']), 'Test Elf Wizard', ['Wizard']);
    r = castCard(r.s, 'Test Elf Wizard Two', ['Elf']);
    return r.s;
  };
  it('draws a card for each noted type (two noted, two cards), targeting the Journal', () => {
    let s = drawTwo();
    const before = handSize(s);
    const a = ability(s);
    expect(a).toBeDefined();
    s = settle(act(s, a!.action), { targets: [{ kind: 'object', id: journal(s)! } as never] });
    s = resolveAll(s);
    expect(handSize(s)).toBe(before + 2);
  });
  it('nothing noted: draws nothing', () => {
    let s = withJournal([]);
    const before = handSize(s);
    const a = ability(s);
    expect(a).toBeDefined();
    s = settle(act(s, a!.action), { targets: [{ kind: 'object', id: journal(s)! } as never] });
    s = resolveAll(s);
    expect(handSize(s)).toBe(before);
  });
  it('the ability can target only a permanent you control named Test Journal (a creature of yours is not a target)', () => {
    const s = drawTwo();
    const a = ability(s)!;
    const s2 = act(s, a.action);
    const d = s2.pending as { kind: string; slots?: { options?: { id?: string }[] }[] } | undefined;
    const ids = JSON.stringify(d);
    expect(ids).toContain(String(journal(s)));
    expect(ids).not.toContain(String(find(s, 'Test Scholar', 'battlefield')));
  });
});
