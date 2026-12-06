/**
 * edh-j-347: a power and toughness sticker put on a creature you own, and "target creature you control with a power and toughness sticker on it other than ~", played through
 * the engine with a synthetic card compiled by the game's default compiler (invented name, the card's own wordings).
 *
 *   CR 123.3, 123.3c   the enters trigger gets two tickets, then the player may put a power and toughness sticker (no other kind is offered) on a creature they own
 *   CR 109.2, 115.3    the activated ability's second target: a creature you control with a power and toughness sticker on it, never the source itself
 *   CR 509.1c          the first target must block the second this turn if able
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';
import { activatedAbilities } from '../../../src/rules/abilities';
import type { PlayerSticker } from '../../../src/types/state';

const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));
const inHand = (s: GameState, name: string): ObjectId => (s.zones.hand['p1'] ?? []).find((id) => s.objects[id]!.defId === name)!;

/** Answers whatever is asked and passes priority until the stack is empty. */
function run(s0: GameState, sticker?: string, asked: string[] = []): GameState {
  let s = s0;
  for (let i = 0; i < 400; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    let a: DecisionAnswer;
    if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: true };
    else if (p.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: (p as unknown as { options: ObjectId[] }).options.slice(0, 1) };
    else if (p.kind === 'chooseOption') {
      const opts = (p as unknown as { options: { id: string }[] }).options;
      asked.push(...opts.map((o) => o.id));
      a = { kind: 'chooseOption', ids: [opts.find((o) => o.id === sticker)?.id ?? opts[0]!.id] };
    } else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
    s = manswer(s, a);
  }
  return s;
}

const PT: PlayerSticker = { id: 'pt', text: '4/4', kind: 'powerToughness', cost: 1, power: 4, toughness: 4 };
const ART: PlayerSticker = { id: 'art', text: 'A cat', kind: 'art', cost: 1 };
const FLY: PlayerSticker = { id: 'fly', text: 'Flying', kind: 'ability', cost: 1, abilities: [{ kind: 'keyword', keyword: 'flying', text: 'flying' }] };

const PRANCER = card('Test Line Prancer', 'Creature — Horse', 'When this creature enters, you get {TK}{TK}, then you may put a power and toughness sticker on a creature you own.\n{3}{G}: Target creature you don\'t control blocks target creature you control with a power and toughness sticker on it other than this creature this turn if able.', ['2', '2']);
const BEAR = card('Test Sticker Bear', 'Creature — Bear', '', ['2', '2']);

const game = (): GameState => mpScenario({
  defs: [PRANCER, BEAR], zones: { p1: { hand: ['Test Line Prancer'], battlefield: ['Test Sticker Bear'] }, p2: { battlefield: ['Test Sticker Bear'] } },
  setup: (x) => { x.players[0]!.stickers = [ART, FLY, PT].map((y) => ({ ...y })); },
});

describe('edh-j-347: a power and toughness sticker (CR 123.3) and its stickered creature as a target (CR 109.2, 115.3)', () => {
  it('compiles full', () => {
    expect(full(PRANCER)).toBe(true);
  });

  it('CR 123.3: only a power and toughness sticker is offered (not the art or ability sticker), and it goes on a creature the player owns', () => {
    const s0 = game();
    const asked: string[] = [];
    const s = run(mact(s0, { type: 'cast', player: 'p1', card: inHand(s0, 'Test Line Prancer') }), undefined, asked);
    expect(asked).not.toContain('art'); // one fitting sticker is put without asking; the other kinds are never offered
    expect(asked).not.toContain('fly');
    const stickered = s.zones.battlefield.filter((id) => (s.objects[id]!.kindStickers?.length ?? 0) > 0);
    expect(stickered.length).toBe(1);
    expect(s.objects[stickered[0]!]!.owner).toBe('p1');
    expect(s.objects[stickered[0]!]!.kindStickers![0]!.kind).toBe('powerToughness');
  });

  it('CR 123.3: with two power and toughness stickers the choice lists those two only', () => {
    const s0 = game();
    const pt2: PlayerSticker = { id: 'pt2', text: '1/1', kind: 'powerToughness', cost: 0, power: 1, toughness: 1 };
    s0.players[0]!.stickers = [ART, FLY, PT, pt2].map((y) => ({ ...y }));
    const asked: string[] = [];
    run(mact(s0, { type: 'cast', player: 'p1', card: inHand(s0, 'Test Line Prancer') }), 'pt2', asked);
    expect([...asked].sort()).toEqual(['pt', 'pt2']);
  });

  it('negative: a player with only art and ability stickers gets the tickets and puts nothing', () => {
    const s0 = game();
    s0.players[0]!.stickers = [ART, FLY].map((y) => ({ ...y }));
    const s = run(mact(s0, { type: 'cast', player: 'p1', card: inHand(s0, 'Test Line Prancer') }));
    expect(s.players[0]!.counters['ticket']).toBe(2);
    expect(s.zones.battlefield.every((id) => (s.objects[id]!.kindStickers?.length ?? 0) === 0)).toBe(true);
  });

  it('CR 109.2, 115.3, 509.1c: the second target is a stickered creature you control other than the source; the first is an opposing creature', () => {
    const s0 = mpScenario({
      defs: [PRANCER, BEAR], cards: ['Forest'],
      zones: { p1: { battlefield: ['Test Line Prancer', 'Test Sticker Bear', 'Test Sticker Bear', 'Forest', 'Forest', 'Forest', 'Forest'] }, p2: { battlefield: ['Test Sticker Bear'] } },
      setup: (x) => {
        const mine = bf(x, 'Test Sticker Bear', 'p1');
        x.objects[mine[0]!]!.kindStickers = [{ id: 'pt', kind: 'powerToughness', stamp: 1, power: 4, toughness: 4 }];
        x.objects[bf(x, 'Test Line Prancer')[0]!]!.kindStickers = [{ id: 'pt2', kind: 'powerToughness', stamp: 2, power: 3, toughness: 3 }];
      },
    });
    const prancer = bf(s0, 'Test Line Prancer')[0]!;
    const stickered = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const plain = bf(s0, 'Test Sticker Bear', 'p1')[1]!;
    const foe = bf(s0, 'Test Sticker Bear', 'p2')[0]!;
    let s = mact(s0, { type: 'activate', player: 'p1', source: prancer, ability: activatedAbilities(s0, s0.objects[prancer]!)[0]!.key });
    const offered: ObjectId[][] = [];
    for (let i = 0; i < 6 && s.pending?.kind === 'chooseTargets'; i++) {
      const t = s.pending as unknown as { objects?: ObjectId[] };
      offered.push([...(t.objects ?? [])]);
      s = manswer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: i === 0 ? foe : stickered }] } as DecisionAnswer);
    }
    expect(offered[0]).toContain(foe);
    expect(offered[0]).not.toContain(stickered);
    expect(offered[1]).toContain(stickered);
    expect(offered[1]).not.toContain(prancer); // other than the source, though it has a sticker
    expect(offered[1]).not.toContain(plain); // no sticker on it
    expect(offered[1]).not.toContain(foe); // not one you control
  });
});
