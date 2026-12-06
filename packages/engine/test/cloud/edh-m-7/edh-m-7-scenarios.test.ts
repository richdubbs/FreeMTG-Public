/**
 * Round edh-m-7: distribute art stickers (Roxi, Publicist to the Stars) and the abilities of ability stickers on other objects (Clandestine Chameleon), played through the engine with
 * synthetic cards compiled by the game's default compiler (invented names, the cards' own wordings), in four-player games. Each test is named after the rule it checks, with its
 * negative case. CR cites from memory of the 2026-09-25 text (unverified).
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

interface Script { picks?: (ObjectId | null)[]; objects?: ObjectId[]; yes?: boolean; sticker?: string; targets?: ObjectId[]; asked?: string[] }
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
    else if (p.kind === 'chooseObjects') { const next = sc.picks?.shift(); a = { kind: 'chooseObjects', ids: next !== undefined ? (next === null ? [] : [next]) : sc.objects ?? (p as unknown as { options: ObjectId[] }).options.slice(0, d.min ?? 0) }; (sc as { offered?: ObjectId[][] }).offered?.push((p as unknown as { options: ObjectId[] }).options); }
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

const FLY: PlayerSticker = { id: 'fly', text: 'Flying', kind: 'ability', abilities: [{ kind: 'keyword', keyword: 'flying', text: 'flying' }] };
const BIG: PlayerSticker = { id: 'big', text: '5/5', kind: 'powerToughness', power: 5, toughness: 5 };


const ROXI = card('Test Roxi', 'Legendary Creature — Human Employee', 'Flying\nTest Roxi\'s power is equal to the number of permanents you control with an art sticker plus the number of cards in your graveyard with an art sticker.\nWhen Test Roxi enters, distribute up to two art stickers among one or two nonland permanents you own.', ['*', '4']);
const CHAM = card('Test Chameleon', 'Creature — Lizard Guest', 'Test Chameleon has all abilities of ability stickers on other permanents you own and cards in your graveyard.', ['4', '3']);
const BEAR = card('Test Sticker Bear', 'Creature — Bear', '', ['2', '2']);
const ROCK = card('Test Sticker Land', 'Land', '');
const GEM = card('Test Sticker Gem', 'Artifact', '');

const ART1: PlayerSticker = { id: 'art1', text: 'A cat', kind: 'art' };
const ART2: PlayerSticker = { id: 'art2', text: 'A dog', kind: 'art' };
const ART3: PlayerSticker = { id: 'art3', text: 'A bird', kind: 'art' };
const TRAMPLE: PlayerSticker = { id: 'trample', text: 'Trample', kind: 'ability', abilities: [{ kind: 'keyword', keyword: 'trample', text: 'trample' }] };

const game = (stickers: PlayerSticker[] | undefined, extra: { hand?: string[]; battlefield?: string[]; graveyard?: string[] } = {}): GameState => mpScenario({
  defs: [ROXI, CHAM, BEAR, ROCK, GEM],
  zones: { p1: { hand: extra.hand ?? ['Test Roxi'], battlefield: ['Test Sticker Bear', 'Test Sticker Land', 'Test Sticker Gem', ...(extra.battlefield ?? [])], graveyard: extra.graveyard ?? [] }, p2: { battlefield: ['Test Sticker Bear'] } },
  setup: (x) => { if (stickers !== undefined) x.players[0]!.stickers = stickers.map((y) => ({ ...y })); },
});
const art = (s: GameState, id: ObjectId): number => (s.objects[id]!.kindStickers ?? []).filter((x) => x.kind === 'art').length;

describe('CR 123.3, 123.3c: "distribute up to two art stickers among one or two nonland permanents you own" (Roxi, Publicist to the Stars)', () => {
  it('compiles full: a distributeStickers step of two art stickers among nonland permanents the player owns, and a power that counts art stickers in the battlefield and graveyard', () => {
    expect(full(ROXI)).toBe(true);
    expect(full(CHAM)).toBe(true);
    expect(JSON.stringify(ROXI.faces[0]!.abilities)).toContain('"op":"distributeStickers"');
  });

  it('Scryfall 2022-10-07: one art sticker on each of two permanents you own', () => {
    const s0 = game([ART1, ART2, ART3]);
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const gem = bf(s0, 'Test Sticker Gem', 'p1')[0]!;
    const s = cast(s0, 'Test Roxi', { picks: [bear, gem] });
    expect(art(s, bear)).toBe(1);
    expect(art(s, gem)).toBe(1);
    expect(s.objects[bf(s, 'Test Sticker Bear', 'p2')[0]!]!.kindStickers).toBeUndefined();
    expect(art(s, bf(s, 'Test Roxi', 'p1')[0]!)).toBe(0);
  });

  it('Scryfall 2022-10-07: both art stickers on a single permanent; never a third sticker (CR 123.3: up to two)', () => {
    const s0 = game([ART1, ART2, ART3]);
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const s = cast(s0, 'Test Roxi', { picks: [bear, bear, bear] });
    expect(art(s, bear)).toBe(2);
    expect(Object.values(s.objects).filter((o) => o.owner === 'p1').reduce((n, o) => n + (o.kindStickers?.length ?? 0), 0)).toBe(2);
  });

  it('"up to": the player may put one or none (declining the first choice ends the distribution)', () => {
    const s0 = game([ART1, ART2]);
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const one = cast(s0, 'Test Roxi', { picks: [bear, null] });
    expect(art(one, bear)).toBe(1);
    const none = cast(game([ART1, ART2]), 'Test Roxi', { picks: [null] });
    expect(Object.values(none.objects).every((o) => (o.kindStickers?.length ?? 0) === 0)).toBe(true);
  });

  it('CR 123.3b: only nonland permanents the player owns are offered (no land, no opponent\'s permanent); an art sticker only (an ability sticker is not put)', () => {
    const s0 = game([FLY, BIG, ART1]);
    const offered: ObjectId[][] = [];
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const s = cast(s0, 'Test Roxi', { picks: [bear, null], offered } as never);
    const opts = new Set(offered.flat());
    expect(opts.has(bf(s0, 'Test Sticker Land')[0]!)).toBe(false);
    expect(opts.has(bf(s0, 'Test Sticker Bear', 'p2')[0]!)).toBe(false);
    expect(opts.has(bear)).toBe(true);
    expect(s.objects[bear]!.kindStickers?.map((x) => x.id)).toEqual(['art1']); // the art sticker, never the ability or power and toughness sticker
  });

  it('CR 123.2c: a player with no art sticker left puts nothing and is not asked again', () => {
    const s0 = game([ART1]);
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const s = cast(s0, 'Test Roxi', { picks: [bear, bear] });
    expect(art(s, bear)).toBe(1); // one sticker only: the second put finds none
    const nothing = cast(game([FLY]), 'Test Roxi', {});
    expect(Object.values(nothing.objects).every((o) => (o.kindStickers?.length ?? 0) === 0)).toBe(true);
  });

  it('Scryfall 2022-10-07, CR 604.3: the power counts the art stickers on permanents you control and on cards in your graveyard, Roxi itself included, in every zone', () => {
    const s0 = game([ART1, ART2, ART3]);
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const gem = bf(s0, 'Test Sticker Gem', 'p1')[0]!;
    const s1 = cast(s0, 'Test Roxi', { picks: [bear, gem] });
    const roxi = bf(s1, 'Test Roxi', 'p1')[0]!;
    expect(pt(s1, roxi)).toBe('2/4');
    s1.objects[roxi]!.kindStickers = [{ id: 'own', kind: 'art', stamp: 1 } as never];
    expect(pt(s1, roxi)).toBe('3/4'); // Roxi with an art sticker counts itself
    // an opponent's permanent with an art sticker does not count; a card in the graveyard does
    const opp = bf(s1, 'Test Sticker Bear', 'p2')[0]!;
    s1.objects[opp]!.kindStickers = [{ id: 'opp', kind: 'art', stamp: 2 } as never];
    expect(pt(s1, roxi)).toBe('3/4');
    const s2 = game([], { battlefield: ['Test Roxi'], hand: [], graveyard: ['Test Sticker Gem'] });
    const gy = (s2.zones.graveyard['p1'] ?? [])[0]!;
    const roxi2 = bf(s2, 'Test Roxi', 'p1')[0]!;
    expect(pt(s2, roxi2)).toBe('0/4');
    s2.objects[gy]!.kindStickers = [{ id: 'gy', kind: 'art', stamp: 3 } as never];
    expect(pt(s2, roxi2)).toBe('1/4');
  });
});

describe('CR 123.7, 613.1f: "has all abilities of ability stickers on other permanents you own and cards in your graveyard" (Clandestine Chameleon)', () => {
  it('gains the abilities of ability stickers on other permanents and graveyard cards of its owner; not those on itself again, on the opponent\'s, or art and power and toughness stickers', () => {
    const s0 = game([FLY, TRAMPLE, BIG, ART1], { hand: [], battlefield: ['Test Chameleon'], graveyard: ['Test Sticker Gem'] });
    const cham = bf(s0, 'Test Chameleon', 'p1')[0]!;
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const opp = bf(s0, 'Test Sticker Bear', 'p2')[0]!;
    const gy = (s0.zones.graveyard['p1'] ?? [])[0]!;
    expect(flies(s0, cham)).toBe(false);
    const placed = (id: ObjectId, st: PlayerSticker, stamp: number) => { s0.objects[id]!.kindStickers = [...(s0.objects[id]!.kindStickers ?? []), { id: st.id, kind: st.kind as never, stamp, ...(st.abilities ? { abilities: st.abilities } : {}), ...(st.power !== undefined ? { power: st.power, toughness: st.toughness } : {}) } as never]; };
    placed(opp, FLY, 1);
    expect(flies(s0, cham)).toBe(false); // an opponent's permanent: not owned
    placed(bear, FLY, 2);
    expect(flies(s0, cham)).toBe(true);
    expect(hasKeyword(getChars(s0, cham), 'trample')).toBe(false);
    placed(gy, TRAMPLE, 3);
    expect(hasKeyword(getChars(s0, cham), 'trample')).toBe(true); // a card in the graveyard
    placed(bear, BIG, 4);
    placed(bear, ART1, 5);
    expect(pt(s0, cham)).toBe('4/3'); // a power and toughness or art sticker gives nothing to it
  });

  it('a sticker on the Chameleon itself still works as its own sticker, and without any sticker it has nothing', () => {
    const s0 = game([FLY], { hand: [], battlefield: ['Test Chameleon'] });
    const cham = bf(s0, 'Test Chameleon', 'p1')[0]!;
    expect(flies(s0, cham)).toBe(false);
    s0.objects[cham]!.kindStickers = [{ id: 'fly', kind: 'ability', stamp: 1, abilities: FLY.abilities } as never];
    expect(flies(s0, cham)).toBe(true);
  });
});
