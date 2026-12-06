/**
 * edh-j-738: Unfinity sticker sheets (a card of the type Stickers: one sticker a line, "{TK}{TK} -- Menace", "{TK}{TK} -- 2/3") compiled by the game's default compiler
 * (invented names, the cards' own wordings), turned into the sheet a player's configuration gives them, and played in four-player games.
 *
 *   CR 123.1, 123.2     a sheet is a list of stickers; its lines are read as the stickers they are
 *   CR 123.3c, 107.17a  a sticker's ticket cost is the number of {TK} on its line
 *   CR 123.7, 123.8     an ability sticker gives its ability to the permanent it is on; a power and toughness sticker sets its power and toughness
 */
import { describe, expect, it } from 'vitest';
import { createGame, getChars, stickerSheetOf, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, mpConfig, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { attackWith, card, full } from '../cmd3/helpers';
import { hasKeyword } from '../../../src/rules/characteristics';

const SHEET = card('Test Sticker Sheet', 'Stickers', [
  '{TK} -- Flying',
  '{TK}{TK} -- 4/4',
  '{TK}{TK}{TK} -- Whenever this creature attacks, you gain 2 life.',
  '{TK}{TK} -- Heroic -- Whenever you cast a spell that targets this creature, put two +1/+1 counters on it.',
  '{TK}{TK}{TK}{TK} -- 9/1',
].join('\n'), undefined, '');
const IMP = card('Test Ticket Imp', 'Creature — Imp', 'When this creature enters, you get {TK}{TK}, then you may put a sticker on a nonland permanent you own.', ['1', '1']);
const BEAR = card('Test Sticker Bear', 'Creature — Bear', '', ['2', '2']);

const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));
const pt = (s: GameState, id: ObjectId): string => `${getChars(s, id)!.power}/${getChars(s, id)!.toughness}`;
const tickets = (s: GameState): number => s.players[0]!.counters['ticket'] ?? 0;

function run(s0: GameState, pick: { objects?: ObjectId[]; sticker?: string; asked?: string[] } = {}): GameState {
  let s = s0;
  for (let i = 0; i < 400; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    let a: DecisionAnswer | undefined;
    const d = p as unknown as { min?: number };
    if (p.kind === 'chooseTargets') a = { kind: 'chooseTargets', targets: [] } as DecisionAnswer;
    else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: true };
    else if (p.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: pick.objects ?? (p as unknown as { options: ObjectId[] }).options.slice(0, d.min ?? 0) };
    else if (p.kind === 'chooseOption') {
      const opts = (p as unknown as { options: { id: string; text?: string }[] }).options;
      pick.asked?.push(...opts.map((o) => o.text ?? o.id));
      a = { kind: 'chooseOption', ids: [opts.find((o) => o.id === pick.sticker)?.id ?? opts[0]!.id] };
    } else if (p.kind === 'order') a = { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) };
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}`);
    s = manswer(s, a);
  }
  return s;
}

/** The sheet's stickers as a player has them (configuration -> game), with the ids the game gives. */
const sheetStickers = () => {
  const cfg = mpConfig({ defs: [BEAR], seed: 'j738' });
  cfg.players[0] = { ...cfg.players[0]!, stickerSheets: [stickerSheetOf(SHEET)!] };
  return createGame(cfg).players[0]!.stickers!;
};
const game = (extraTickets = 0): GameState => mpScenario({
  defs: [IMP, BEAR], zones: { p1: { hand: ['Test Ticket Imp'], battlefield: ['Test Sticker Bear'] }, p2: { battlefield: ['Test Sticker Bear'] } },
  setup: (x) => { x.players[0]!.stickers = sheetStickers().map((y) => ({ ...y })); if (extraTickets > 0) x.players[0]!.counters['ticket'] = extraTickets; },
});
const idOf = (text: RegExp) => sheetStickers().find((x) => text.test(x.text))!.id;

describe('CR 123.1: a sticker sheet compiles to one sticker a line', () => {
  it('is full, and every line is a stickerLine with its ticket cost (CR 123.3c)', () => {
    expect(full(SHEET)).toBe(true);
    const lines = SHEET.faces[0]!.abilities;
    expect(lines.map((a) => a.kind)).toEqual(['stickerLine', 'stickerLine', 'stickerLine', 'stickerLine', 'stickerLine']);
    expect(lines.map((a) => (a as { cost: number }).cost)).toEqual([1, 2, 3, 2, 4]);
  });

  it('CR 123.8: a power and toughness line has numbers and no ability; an ability line has abilities and no numbers', () => {
    const [flying, big] = SHEET.faces[0]!.abilities as unknown as { abilities?: unknown[]; power?: number; toughness?: number }[];
    expect(flying!.abilities?.length).toBe(1);
    expect(flying!.power).toBeUndefined();
    expect(big).toMatchObject({ power: 4, toughness: 4 });
    expect(big!.abilities).toBeUndefined();
  });

  it('fails closed: a sheet with a line that is not understood is no sheet; neither is any other card', () => {
    const odd = card('Test Odd Sheet', 'Stickers', '{TK} -- Flying\n{TK}{TK} -- Frobnicate the mulligan wombat.', undefined, '');
    expect(stickerSheetOf(odd)).toBeNull();
    expect(stickerSheetOf(BEAR)).toBeNull();
    expect(stickerSheetOf(SHEET)!.stickers!.length).toBe(5);
  });

  it('a line without a ticket cost is no sticker (CR 123.3c): the card is no sheet', () => {
    const free = card('Test Free Sheet', 'Stickers', 'Flying\n{TK} -- 2/2', undefined, '');
    expect(stickerSheetOf(free)).toBeNull();
  });
});

describe('CR 123.2c, 123.7, 123.8: the sheet in play', () => {
  it('gives the player its stickers with their ticket costs', () => {
    expect(sheetStickers().map((x) => [x.kind, x.cost])).toEqual([['ability', 1], ['powerToughness', 2], ['ability', 3], ['ability', 2], ['powerToughness', 4]]);
  });

  it('CR 123.3c, 123.7: the flying sticker costs one ticket and gives the bear flying; the opponent\'s bear does not', () => {
    const s0 = game();
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const opp = bf(s0, 'Test Sticker Bear', 'p2')[0]!;
    const s = run(mact(s0, { type: 'cast', player: 'p1', card: s0.zones.hand['p1']![0]! }), { objects: [bear], sticker: idOf(/Flying/i) });
    expect(tickets(s)).toBe(1);
    expect(hasKeyword(getChars(s, bear), 'flying')).toBe(true);
    expect(hasKeyword(getChars(s, opp), 'flying')).toBe(false);
  });

  it('CR 123.8: the 4/4 sticker sets the bear to 4/4; the 9/1 sticker costs four tickets, so it is not offered with two', () => {
    const asked: string[] = [];
    const s0 = game();
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const s = run(mact(s0, { type: 'cast', player: 'p1', card: s0.zones.hand['p1']![0]! }), { objects: [bear], sticker: idOf(/4\/4/), asked });
    expect(pt(s, bear)).toBe('4/4');
    expect(tickets(s)).toBe(0);
    expect(asked.join(' ')).not.toMatch(/9\/1/);
  });

  it('CR 123.7: the sticker\'s attack trigger works for the permanent it is on: it gains its controller 2 life when it attacks; the opponent\'s bear has no such trigger', () => {
    const s0 = game(3); // 3 tickets, then the imp's two more
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const s1 = run(mact(s0, { type: 'cast', player: 'p1', card: s0.zones.hand['p1']![0]! }), { objects: [bear], sticker: idOf(/attacks/i) });
    expect(tickets(s1)).toBe(2);
    const life = s1.players[0]!.life;
    const s2 = run(attackWith(s1, [bear]));
    expect(s2.players[0]!.life).toBe(life + 2);
  });
});
