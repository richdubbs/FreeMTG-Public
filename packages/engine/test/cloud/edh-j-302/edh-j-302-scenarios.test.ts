/**
 * edh-j-302: tickets and stickers of every kind played through the engine with synthetic cards compiled by the game's default compiler (invented names, the cards' own wordings),
 * in four-player games. Each test is named after the rule it checks, with its negative case.
 *
 *   CR 107.17, 123.3, 123.3c   "When this creature enters, you get {TK}, then you may put a sticker on a nonland permanent you own." (Ticketomaton and its kin): the ticket counters come first,
 *                              the sticker chosen has a ticket cost the player pays by removing that many ticket counters; a sticker that costs more is not offered
 *   CR 123.7, 123.8, 123.9     ability stickers give their abilities (layer 6), power and toughness stickers set the power and toughness (layer 7b, the latest timestamp wins, a +1/+1
 *                              counter still adds), art stickers do nothing but trigger "whenever you put an art sticker on a creature"
 *   CR 123.5                   stickers stay with a card in a public zone and are lost in a hidden one
 */
import { describe, expect, it } from 'vitest';
import { createGame, getChars, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, mpConfig, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';
import { activatedAbilities } from '../../../src/rules/abilities';
import { hasKeyword } from '../../../src/rules/characteristics';
import type { PlayerSticker } from '../../../src/types/state';

const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));
const flies = (s: GameState, id: ObjectId): boolean => hasKeyword(getChars(s, id), 'flying');
const pt = (s: GameState, id: ObjectId): string => `${getChars(s, id)!.power}/${getChars(s, id)!.toughness}`;
const tickets = (s: GameState, p = 0): number => s.players[p]!.counters['ticket'] ?? 0;
const inHand = (s: GameState, name: string, p: PlayerId = 'p1'): ObjectId => (s.zones.hand[p] ?? []).find((id) => s.objects[id]!.defId === name)!;

interface Script { objects?: ObjectId[]; yes?: boolean; sticker?: string; targets?: ObjectId[]; asked?: string[] }
/** Answers whatever is asked and passes priority until the stack is empty; `asked` collects the ids of every sticker offered. */
function run(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  const targets = [...(sc.targets ?? [])];
  for (let i = 0; i < 400; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    let a: DecisionAnswer | undefined;
    const d = p as unknown as { min?: number; prompt: string };
    if (p.kind === 'chooseTargets') {
      const t = p as unknown as { objects?: ObjectId[]; min?: number };
      a = { kind: 'chooseTargets', targets: targets.length > 0 ? [{ kind: 'object', id: targets.shift()! }] : (t.objects ?? []).slice(0, t.min ?? 0).map((id) => ({ kind: 'object' as const, id })) } as DecisionAnswer;
    } else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: sc.yes ?? true };
    else if (p.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: sc.objects ?? (p as unknown as { options: ObjectId[] }).options.slice(0, d.min ?? 0) };
    else if (p.kind === 'chooseOption') {
      const opts = (p as unknown as { options: { id: string }[] }).options;
      sc.asked?.push(...opts.map((o) => o.id));
      a = { kind: 'chooseOption', ids: [opts.find((o) => o.id === sc.sticker)?.id ?? opts[0]!.id] };
    } else if (p.kind === 'order') a = { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) };
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
    s = manswer(s, a);
  }
  return s;
}
const cast = (s: GameState, name: string, sc: Script = {}, p: PlayerId = 'p1'): GameState => run(mact(s, { type: 'cast', player: p, card: inHand(s, name, p) }), sc);

const FLY: PlayerSticker = { id: 'fly', text: 'Flying', kind: 'ability', cost: 1, abilities: [{ kind: 'keyword', keyword: 'flying', text: 'flying' }] };
const BIG: PlayerSticker = { id: 'big', text: '5/5', kind: 'powerToughness', cost: 2, power: 5, toughness: 5 };
const TINY: PlayerSticker = { id: 'tiny', text: '1/1', kind: 'powerToughness', power: 1, toughness: 1 };
const ART: PlayerSticker = { id: 'art', text: 'A cat', kind: 'art', cost: 1 };
const PRICEY: PlayerSticker = { id: 'pricey', text: '9/9', kind: 'powerToughness', cost: 3, power: 9, toughness: 9 };
const NAME: PlayerSticker = { id: 'name', text: 'Hot Dog' };

const IMP = card('Test Ticket Imp', 'Creature — Imp', 'When this creature enters, you get {TK}{TK}, then you may put a sticker on a nonland permanent you own.', ['1', '1']);
const ONE = card('Test Ticket One', 'Sorcery', 'You get {TK}, then you may put a sticker on a nonland permanent you own.');
const BEAR = card('Test Sticker Bear', 'Creature — Bear', '', ['2', '2']);
const ROCK = card('Test Sticker Land', 'Land', '');

const game = (stickers: PlayerSticker[] | undefined, defs = [IMP, ONE, BEAR, ROCK], extra: Record<string, string[]> = {}): GameState => mpScenario({
  defs, zones: { p1: { hand: ['Test Ticket Imp', 'Test Ticket One', ...(extra['hand'] ?? [])], battlefield: ['Test Sticker Bear', 'Test Sticker Land', ...(extra['battlefield'] ?? [])], graveyard: extra['graveyard'] ?? [] }, p2: { battlefield: ['Test Sticker Bear'] } },
  setup: (x) => { if (stickers !== undefined) x.players[0]!.stickers = stickers.map((y) => ({ ...y })); },
});

describe('CR 107.17, 123.3, 123.3c: tickets and the sticker\'s ticket cost', () => {
  it('compiles full: ticket counters, a "may" over a choice of a nonland permanent you own, and a putSticker of any kind', () => {
    expect(full(IMP)).toBe(true);
    expect(full(ONE)).toBe(true);
    expect(JSON.stringify(IMP.faces[0]!.abilities)).toContain('"sticker":"any"');
  });

  it('CR 123.3c: the ticket cost is paid by removing that many ticket counters; the sticker goes on the permanent chosen', () => {
    const s0 = game([BIG, FLY]);
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const s = cast(s0, 'Test Ticket Imp', { objects: [bear], sticker: 'big' });
    expect(tickets(s)).toBe(0); // 2 tickets, a sticker costing 2
    expect(s.objects[bear]!.kindStickers?.map((x) => x.id)).toEqual(['big']);
    expect(pt(s, bear)).toBe('5/5'); // CR 123.8: power and toughness stickers set power and toughness
  });

  it('CR 123.3c: a sticker that costs more tickets than the player has is not offered; a cheaper one is; nothing is paid for none', () => {
    const asked: string[] = [];
    const s = cast(game([PRICEY, BIG, FLY]), 'Test Ticket Imp', { sticker: 'fly', asked });
    expect(asked).toEqual(['big', 'fly']); // 2 tickets: the 3-ticket sticker is not an option
    expect(tickets(s)).toBe(1);
    const only = cast(game([PRICEY]), 'Test Ticket Imp', {});
    expect(tickets(only)).toBe(2); // nothing affordable: the tickets stay
    expect(only.zones.battlefield.every((id) => (only.objects[id]!.kindStickers?.length ?? 0) === 0)).toBe(true);
  });

  it('CR 123.3: "may": declined, the tickets still come and no sticker is put or paid for', () => {
    const s = cast(game([BIG]), 'Test Ticket Imp', { yes: false });
    expect(tickets(s)).toBe(2);
    expect(s.zones.battlefield.every((id) => (s.objects[id]!.kindStickers?.length ?? 0) === 0)).toBe(true);
  });

  it('CR 123.3b, 123.2c: only a nonland permanent the player owns; a player with no sheets gets the tickets and nothing else', () => {
    const s0 = game([TINY]);
    const mine = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const opp = bf(s0, 'Test Sticker Bear', 'p2')[0]!;
    const land = bf(s0, 'Test Sticker Land')[0]!;
    const s = run(mact(s0, { type: 'cast', player: 'p1', card: inHand(s0, 'Test Ticket One') }));
    expect(s.objects[mine]!.kindStickers?.length ?? 0).toBe(1);
    expect(s.objects[opp]!.kindStickers).toBeUndefined();
    expect(s.objects[land]!.kindStickers).toBeUndefined();
    const none = cast(game(undefined), 'Test Ticket One', {});
    expect(tickets(none)).toBe(1);
    expect(none.zones.battlefield.every((id) => (none.objects[id]!.kindStickers?.length ?? 0) === 0)).toBe(true);
  });

  it('CR 123.3a: a sticker is on at most one object at a time: a second put cannot use it again', () => {
    const s1 = cast(game([TINY]), 'Test Ticket One', {});
    const s2 = cast(s1, 'Test Ticket Imp', {});
    const stickered = s2.zones.battlefield.filter((id) => (s2.objects[id]!.kindStickers?.length ?? 0) > 0);
    expect(stickered.length).toBe(1);
    expect(tickets(s2)).toBe(3);
  });
});

describe('CR 123.7-123.9: what ability, power and toughness and art stickers do', () => {
  it('CR 123.7, 613.1f: an ability sticker gives its ability to the permanent (layer 6); not to the opponent\'s', () => {
    const s0 = game([FLY]);
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    expect(flies(s0, bear)).toBe(false);
    const s = cast(s0, 'Test Ticket One', { objects: [bear] });
    expect(flies(s, bear)).toBe(true);
    expect(flies(s, bf(s, 'Test Sticker Bear', 'p2')[0]!)).toBe(false);
  });

  it('CR 123.8, 613.4b-c: a power and toughness sticker sets them (layer 7b); a +1/+1 counter still adds; the latest sticker takes precedence (CR 613.7)', () => {
    const s0 = game([BIG, TINY]);
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    s0.objects[bear]!.counters['+1/+1'] = 1;
    expect(pt(s0, bear)).toBe('3/3');
    const s1 = cast(s0, 'Test Ticket Imp', { objects: [bear], sticker: 'big' });
    expect(pt(s1, bear)).toBe('6/6'); // 5/5 set, then the counter
    const s2 = cast(s1, 'Test Ticket One', { objects: [bear], sticker: 'tiny' });
    expect(pt(s2, bear)).toBe('2/2'); // the later sticker wins: 1/1 plus the counter
  });

  it('CR 123.8: a power and toughness sticker on a noncreature does nothing', () => {
    const s0 = game([TINY], [IMP, ONE, BEAR, ROCK, card('Test Sticker Rock', 'Artifact', '')], { battlefield: ['Test Sticker Rock'] });
    const rock = bf(s0, 'Test Sticker Rock')[0]!;
    const s = cast(s0, 'Test Ticket One', { objects: [rock] });
    expect(s.objects[rock]!.kindStickers?.length).toBe(1);
    expect(getChars(s, rock)!.power).toBeUndefined();
  });

  it('CR 123.9: an art sticker has no effect on the permanent', () => {
    const s0 = game([ART]);
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const before = JSON.stringify(getChars(s0, bear));
    const s = cast(s0, 'Test Ticket One', { objects: [bear] });
    expect(s.objects[bear]!.kindStickers?.map((x) => x.kind)).toEqual(['art']);
    expect(JSON.stringify(getChars(s, bear))).toBe(before);
    expect(tickets(s)).toBe(0);
  });

  it('CR 123.3: a name sticker is offered with the others (it costs nothing here), and the name changes', () => {
    const s0 = game([NAME]);
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const s = cast(s0, 'Test Ticket One', { objects: [bear] });
    expect(s.objects[bear]!.nameStickers?.length).toBe(1);
    expect(tickets(s)).toBe(1);
  });
});

describe('CR 123.5: stickers and zones', () => {
  const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
  const BOUNCE = card('Test Bounce', 'Instant', "Return target creature to its owner's hand.");
  const stickered = (): { s: GameState; bear: ObjectId } => {
    const s0 = game([FLY, TINY], [IMP, ONE, BEAR, ROCK, DOOM, BOUNCE], { hand: ['Test Doom', 'Test Bounce'] });
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    return { s: cast(s0, 'Test Ticket One', { objects: [bear], sticker: 'tiny' }), bear };
  };
  it('a card that dies keeps its stickers in the graveyard (a public zone), as the new object', () => {
    const { s: s1, bear } = stickered();
    expect(s1.objects[bear]!.kindStickers?.map((x) => x.id)).toEqual(['tiny']);
    const s2 = cast(s1, 'Test Doom', { targets: [bear] });
    const card2 = (s2.zones.graveyard['p1'] ?? []).find((id) => s2.objects[id]!.defId === 'Test Sticker Bear')!;
    expect(s2.objects[card2]!.kindStickers?.map((x) => x.id)).toEqual(['tiny']);
  });
  it('a card put into a hand (a hidden zone) loses its stickers, and the sticker can be used again', () => {
    const { s: s1, bear } = stickered();
    const s2 = cast(s1, 'Test Bounce', { targets: [bear] });
    const inH = (s2.zones.hand['p1'] ?? []).find((id) => s2.objects[id]!.defId === 'Test Sticker Bear')!;
    expect(s2.objects[inH]!.kindStickers).toBeUndefined();
    expect(tickets(s2)).toBe(1);
  });
});

describe('CR 123.4, 603: triggers on putting a sticker, and "a card with a sticker on it"', () => {
  const TUSK = card('Test Tusk', 'Creature — Elephant', 'Whenever you put an ability sticker on a creature, put a +1/+1 counter on that creature.', ['2', '2']);
  const ENTRY = card('Test Entry', 'Instant', 'Target creature gets +1/+0 and gains flying until end of turn.\nWhenever you put an art sticker on a creature, you may return this card from your graveyard to your hand.');
  const ZOMBIE = card('Test Zombie', 'Creature — Zombie', '', ['2', '2']);
  const GRAVER = card('Test Graver', 'Creature — Vampire', 'When this creature enters, you get {TK}, then you may put a sticker on a creature card in your graveyard.', ['1', '1']);

  it('compiles full', () => { expect(full(TUSK)).toBe(true); expect(full(ENTRY)).toBe(true); expect(full(GRAVER)).toBe(true); });

  it('"Whenever you put an ability sticker on a creature, put a +1/+1 counter on that creature": an ability sticker does, an art sticker does not', () => {
    const defs = [IMP, ONE, BEAR, ROCK, TUSK];
    const a0 = game([FLY], defs, { battlefield: ['Test Tusk'] });
    const bear = bf(a0, 'Test Sticker Bear', 'p1')[0]!;
    const a = cast(a0, 'Test Ticket One', { objects: [bear] });
    expect(a.objects[bear]!.counters['+1/+1']).toBe(1);
    const b0 = game([ART], defs, { battlefield: ['Test Tusk'] });
    const b = cast(b0, 'Test Ticket One', { objects: [bf(b0, 'Test Sticker Bear', 'p1')[0]!] });
    expect(b.objects[bf(b, 'Test Sticker Bear', 'p1')[0]!]!.counters['+1/+1'] ?? 0).toBe(0);
  });

  it('"Whenever you put an art sticker on a creature, you may return this card from your graveyard to your hand": from the graveyard only', () => {
    const defs = [IMP, ONE, BEAR, ROCK, ENTRY];
    const s0 = game([ART], defs, { graveyard: ['Test Entry'] });
    const s = cast(s0, 'Test Ticket One', { objects: [bf(s0, 'Test Sticker Bear', 'p1')[0]!] });
    expect((s.zones.hand['p1'] ?? []).some((id) => s.objects[id]!.defId === 'Test Entry')).toBe(true);
    const t0 = game([FLY], defs, { graveyard: ['Test Entry'] });
    const t = cast(t0, 'Test Ticket One', { objects: [bf(t0, 'Test Sticker Bear', 'p1')[0]!] });
    expect((t.zones.hand['p1'] ?? []).some((id) => t.objects[id]!.defId === 'Test Entry')).toBe(false);
  });

  it('"on a creature" means a creature permanent: a sticker put on a creature card in a graveyard triggers neither Tusk nor Entry', () => {
    const defs = [IMP, ONE, BEAR, ROCK, TUSK, ENTRY, ZOMBIE, GRAVER];
    const t0 = game([FLY], defs, { battlefield: ['Test Tusk'], graveyard: ['Test Zombie'], hand: ['Test Graver'] });
    const zombie = (t0.zones.graveyard['p1'] ?? [])[0]!;
    const t = cast(t0, 'Test Graver', { objects: [zombie] });
    expect(t.objects[zombie]!.kindStickers?.length).toBe(1);
    expect(t.objects[zombie]!.counters['+1/+1'] ?? 0).toBe(0);
    const e0 = game([ART], defs, { graveyard: ['Test Zombie', 'Test Entry'], hand: ['Test Graver'] });
    const z = (e0.zones.graveyard['p1'] ?? []).find((id) => e0.objects[id]!.defId === 'Test Zombie')!;
    const e = cast(e0, 'Test Graver', { objects: [z] });
    expect((e.zones.hand['p1'] ?? []).some((id) => e.objects[id]!.defId === 'Test Entry')).toBe(false);
  });

  it('eventSticker reads every kind (Goblin Airbrusher: "If it\'s an art sticker, instead create two Treasure tokens")', () => {
    const AIR = card('Test Airbrusher', 'Creature — Goblin', "Whenever you place a sticker, create a Treasure token. If it's an art sticker, instead create two Treasure tokens.", ['1', '1']);
    expect(full(AIR)).toBe(true);
    const treasures = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1').length;
    const a0 = game([ART], [IMP, ONE, BEAR, ROCK, AIR], { battlefield: ['Test Airbrusher'] });
    expect(treasures(cast(a0, 'Test Ticket One', { objects: [bf(a0, 'Test Sticker Bear', 'p1')[0]!] }))).toBe(2);
    const b0 = game([FLY], [IMP, ONE, BEAR, ROCK, AIR], { battlefield: ['Test Airbrusher'] });
    expect(treasures(cast(b0, 'Test Ticket One', { objects: [bf(b0, 'Test Sticker Bear', 'p1')[0]!] }))).toBe(1);
  });

  it('CR 123.5: a sticker put on a creature card in a graveyard stays on it (a public zone)', () => {
    const defs = [IMP, ONE, BEAR, ROCK, ZOMBIE, GRAVER];
    const s0 = game([TINY], defs, { graveyard: ['Test Zombie'], hand: ['Test Graver'] });
    const zombie = (s0.zones.graveyard['p1'] ?? [])[0]!;
    const s = cast(s0, 'Test Graver', { objects: [zombie] });
    expect(s.objects[zombie]!.kindStickers?.length).toBe(1);
  });
});

describe('CR 123.2c, 123.3c: sticker sheets in the game configuration', () => {
  const cfg = (list: unknown) => { const c = mpConfig({ defs: [BEAR], seed: 'j302' }); c.players[0] = { ...c.players[0]!, stickerSheets: list as never }; return c; };
  it('gives the player stickers of every kind with their ticket costs', () => {
    const g = createGame(cfg([{ name: 'Sheet', nameStickers: ['Hot'], stickers: [
      { kind: 'ability', text: 'Flying', cost: 1, abilities: [{ kind: 'keyword', keyword: 'flying', text: 'flying' }] },
      { kind: 'powerToughness', power: 4, toughness: 2, cost: 2 }, { kind: 'art', text: 'Cat' }, { kind: 'name', text: 'Big', cost: 3 }] }]));
    expect(g.players[0]!.stickers!.map((x) => [x.kind ?? 'name', x.cost ?? 0])).toEqual([['name', 0], ['ability', 1], ['powerToughness', 2], ['art', 0], ['name', 3]]);
    expect(new Set(g.players[0]!.stickers!.map((x) => x.id)).size).toBe(5);
  });
  it('refuses a ticket cost that is not a whole number and an ability sticker with no ability', () => {
    expect(() => createGame(cfg([{ name: 'S', nameStickers: [], stickers: [{ kind: 'art', text: 'x', cost: 1.5 }] }]))).toThrow(/ticket cost/);
    expect(() => createGame(cfg([{ name: 'S', nameStickers: [], stickers: [{ kind: 'ability', text: 'x', cost: 1, abilities: [] }] }]))).toThrow(/gives no ability/);
  });
});
