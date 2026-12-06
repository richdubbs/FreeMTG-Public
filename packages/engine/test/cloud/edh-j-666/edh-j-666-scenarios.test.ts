/**
 * edh-j-666: the round's readings played through the engine with synthetic cards (invented names; Done for the Day's wordings), compiled by the default compiler. CR cites from memory, unverified.
 *
 *   CR 608.2d, 101.4         "you may get {TK} or create a Treasure token": the first option, the second, or neither
 *   CR 603.4, 608.2c         "If you control all three, ...": every one of the three the intervening "if" names, not any one of them
 *   CR 107.17, 122.1         "you get {TK}{TK}{TK}": three ticket counters
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full, tokens } from '../cmd3/helpers';
import type { PlayerSticker } from '../../../src/types/state';

const tickets = (s: GameState): number => s.players[0]!.counters['ticket'] ?? 0;
const inHand = (s: GameState, name: string, p: PlayerId = 'p1'): ObjectId => (s.zones.hand[p] ?? []).find((id) => s.objects[id]!.defId === name)!;
const treasures = (s: GameState): number => tokens(s).filter((id) => /Treasure/.test(s.objects[id]!.defId)).length;

interface Script { labels?: string[]; pick?: 'first' | 'second' | 'none'; sticker?: boolean; asked?: string[] }
function run(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  for (let i = 0; i < 300; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    const d = p as unknown as { min?: number; prompt: string; options?: { id: string }[] };
    let a: DecisionAnswer;
    if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'yesNo') { sc.asked?.push(`yesNo:${d.prompt}`); a = { kind: 'yesNo', yes: p.prompt.includes('sticker') || p.prompt.includes('optional') ? (sc.sticker ?? false) : sc.pick !== 'none' }; }
    else if (p.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: (p as unknown as { options: ObjectId[] }).options.slice(0, d.min ?? 0) };
    else if (p.kind === 'chooseOption') {
      sc.asked?.push(`option:${d.options!.map((o) => o.id).join(',')}`);
      sc.labels?.push(...(d.options as unknown as { label: string }[]).map((o) => o.label));
      const ids = d.options!.map((o) => o.id);
      a = { kind: 'chooseOption', ids: ids.includes('first') ? (sc.pick === 'none' ? [] : [sc.pick ?? 'first']) : [ids[0]!] };
    } else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
    s = manswer(s, a);
  }
  return s;
}
const cast = (s: GameState, name: string, sc: Script = {}): GameState => run(mact(s, { type: 'cast', player: 'p1', card: inHand(s, name) }), sc);

const TEXT = 'When this creature enters, if you control an Elf, a Dwarf, or a Gnome, you may get {TK} or create a Treasure token. If you control all three, you may put a sticker on a nonland permanent you own.';
const IDOL = card('Test Idol', 'Creature — Imp', TEXT, ['1', '1']);
const ELF = card('Test Elf', 'Creature — Elf', '', ['1', '1']);
const DWARF = card('Test Dwarf', 'Creature — Dwarf', '', ['1', '1']);
const GNOME = card('Test Gnome', 'Creature — Gnome', '', ['1', '1']);
const SQUIRE = card('Test Squire', 'Creature — Imp', 'When this creature enters, you get {TK}{TK}{TK}.', ['1', '1']);
const ART: PlayerSticker = { id: 'art', text: 'A cat', kind: 'art', cost: 0 };

const game = (battlefield: string[]): GameState => mpScenario({
  defs: [IDOL, ELF, DWARF, GNOME, SQUIRE], zones: { p1: { hand: ['Test Idol', 'Test Squire'], battlefield } },
  setup: (x) => { x.players[0]!.stickers = [{ ...ART }]; },
});

describe('the readings are automated', () => {
  it('the synthetic cards and Done for the Day play fully', async () => {
    for (const d of [IDOL, SQUIRE]) expect(full(d), d.name).toBe(true);
    const { compiledDefs } = await import('../../fixtures');
    for (const d of compiledDefs(['Done for the Day'])) expect(full(d), d.name).toBe(true);
  });
});

describe('CR 608.2d, 101.4: "you may get {TK} or create a Treasure token"', () => {
  it('the first option gives one ticket counter and no Treasure', () => {
    const s = cast(game(['Test Elf']), 'Test Idol', { pick: 'first' });
    expect(tickets(s)).toBe(1);
    expect(treasures(s)).toBe(0);
  });
  it('the second option gives a Treasure and no ticket counter', () => {
    const s = cast(game(['Test Elf']), 'Test Idol', { pick: 'second' });
    expect(tickets(s)).toBe(0);
    expect(treasures(s)).toBe(1);
  });
  it('the two options are told apart by what they do', () => {
    const labels: string[] = [];
    cast(game(['Test Elf']), 'Test Idol', { pick: 'first', labels });
    expect(labels).toEqual(['Get 1 ticket counter', 'Create a Treasure token']);
  });
  it('neither option: nothing happens', () => {
    const s = cast(game(['Test Elf']), 'Test Idol', { pick: 'none' });
    expect(tickets(s)).toBe(0);
    expect(treasures(s)).toBe(0);
  });
  it('CR 603.4: the intervening "if" is checked as it triggers; with none of the three the trigger does nothing and asks nothing', () => {
    const asked: string[] = [];
    const s = cast(game([]), 'Test Idol', { pick: 'first', asked });
    expect(tickets(s)).toBe(0);
    expect(treasures(s)).toBe(0);
    expect(asked).toEqual([]);
  });
});

describe('CR 603.4, 608.2c: "If you control all three, you may put a sticker on a nonland permanent you own."', () => {
  it('with all three, the sticker is offered and goes on a permanent', () => {
    const s = cast(game(['Test Elf', 'Test Dwarf', 'Test Gnome']), 'Test Idol', { pick: 'first', sticker: true });
    const placed = s.zones.battlefield.some((id) => (s.objects[id]!.kindStickers ?? []).length > 0);
    expect(placed).toBe(true);
  });
  it('with only two of the three, no sticker is offered (the first sentence still happens)', () => {
    const asked: string[] = [];
    const s = cast(game(['Test Elf', 'Test Dwarf']), 'Test Idol', { pick: 'first', sticker: true, asked });
    expect(tickets(s)).toBe(1);
    expect(s.zones.battlefield.some((id) => (s.objects[id]!.kindStickers ?? []).length > 0)).toBe(false);
    expect(asked.some((x) => x.startsWith('yesNo:') && /sticker/i.test(x))).toBe(false);
  });
  it('all three, declining the sticker: none is placed', () => {
    const s = cast(game(['Test Elf', 'Test Dwarf', 'Test Gnome']), 'Test Idol', { pick: 'first', sticker: false });
    expect(s.zones.battlefield.some((id) => (s.objects[id]!.kindStickers ?? []).length > 0)).toBe(false);
  });
});

describe('CR 107.17, 122.1: "you get {TK}{TK}{TK}"', () => {
  it('three ticket counters at once', () => {
    expect(tickets(cast(game([]), 'Test Squire'))).toBe(3);
  });
});
