/**
 * Round edh-j-332 (code edhj332): the engine pieces played with synthetic cards compiled by the game's default compiler (wordings invented, design 6.10). CR cites from memory (unverified).
 *
 *   CR 601.3, 608.2g, 701.23a   "While you're searching your library, you may cast ~ from your library." (Panglacial Wurm): the searching player is asked as the search begins; casting
 *                               puts the spell on the stack (it resolves after the search), the costs are paid; declining leaves the card in the library; no offer when the card
 *                               can't be paid for, when another player searches, or when it is not in the library of the searcher
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId, PlayerId } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { card, full } from '../r3-cost/support';

const WURM = card('Test Deep Wurm', 'Creature — Wurm', "Trample\nWhile you're searching your library, you may cast ~ from your library.", '{1}{G}', ['3', '3'], ['G']);
const SEEK = card('Test Seek', 'Instant', 'Search your library for a land card, reveal it, put it into your hand, then shuffle.', '{G}', undefined, ['G']);
const DEFS = [WURM, SEEK];

const names = (s: GameState, zone: 'battlefield' | 'stack'): string[] => s.zones[zone].map((id) => s.defs[s.objects[id]!.defId]!.name);
const libNames = (s: GameState, p: PlayerId): string[] => s.zones.library[p]!.map((id) => s.defs[s.objects[id]!.defId]!.name);

function start(lands: number, p1Library: string[] = ['Test Deep Wurm', 'Forest'], p2Library: string[] = ['Test Deep Wurm', 'Forest']): GameState {
  return scenario(['Forest'], { p1: { hand: ['Test Seek'], battlefield: Array(lands).fill('Forest'), library: p1Library }, p2: { library: p2Library }, defs: DEFS });
}
function castSeek(s0: GameState): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Seek', 'hand', 'p1') });
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  for (let i = 0; i < 4 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
  return s;
}
function settle(s0: GameState, castIt: boolean): GameState {
  let s = s0;
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: castIt });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(d.min, 1)) as ObjectId[] });
    else throw new Error(`settle: ${d.kind}`);
  }
  return s;
}

describe('edh-j-332: the synthetic Wurm is automated', () => {
  it('compiles full with the castWhileSearching rule that functions in the library', () => {
    expect(full(WURM)).toBe(true);
    const json = JSON.stringify(WURM.faces);
    expect(json).toContain('"rule":"castWhileSearching"');
    expect(json).toContain('"zone":["library"]');
  });
});

describe('CR 601.3, 608.2g, 701.23a: "While you\'re searching your library, you may cast ~ from your library."', () => {
  it('asks the searcher as the search begins; casting pays the cost and puts the Wurm on the stack, then it resolves onto the battlefield', () => {
    let s = castSeek(start(3));
    expect(s.pending).toMatchObject({ kind: 'yesNo', player: 'p1' });
    s = settle(s, true);
    expect(libNames(s, 'p1')).not.toContain('Test Deep Wurm');
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.tapped).length).toBe(3); // {G} for the instant, {1}{G} for the Wurm
    for (let i = 0; i < 4 && names(s, 'stack').includes('Test Deep Wurm'); i++) s = act(s, { type: 'pass', player: s.pending!.kind === 'priority' ? s.pending.player : 'p1' });
    expect(names(s, 'battlefield')).toContain('Test Deep Wurm');
  });

  it('declining leaves the Wurm in the library', () => {
    const s = settle(castSeek(start(3)), false);
    expect(libNames(s, 'p1')).toContain('Test Deep Wurm');
    expect(names(s, 'stack')).not.toContain('Test Deep Wurm');
  });

  it('no offer when the Wurm can not be paid for, and nothing about it in the public log', () => {
    const s = castSeek(start(1)); // only the instant can be paid
    expect(s.pending?.kind === 'yesNo').toBe(false);
    expect(JSON.stringify(s.log)).not.toContain('can\'t cast Test Deep Wurm');
    expect(libNames(s, 'p1')).toContain('Test Deep Wurm');
  });

  it('no offer when the Wurm is in the library of another player (their library is not the searcher\'s own)', () => {
    const s = castSeek(start(3, ['Forest', 'Forest'], ['Test Deep Wurm', 'Forest']));
    expect(s.pending?.kind === 'yesNo').toBe(false);
    expect(libNames(s, 'p2')).toContain('Test Deep Wurm');
  });
});

const SEER = card('Test Type Seer', 'Creature — Wizard', 'At the beginning of your end step, choose a card type, then reveal the top two cards of your library. Put all cards of the chosen type revealed this way into your hand and the rest on the bottom of your library in any order.', '{1}{U}', ['1', '1'], ['U']);
const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}{G}', ['2', '2'], ['G']);

describe('CR 607.2d, 701.20a, 401.4: "Put all cards of the chosen type revealed this way into your hand and the rest on the bottom of your library in any order."', () => {
  it('compiles full', () => { expect(full(SEER)).toBe(true); });

  function run(typeLabel: string): GameState {
    let s = scenario(['Forest'], { p1: { battlefield: ['Test Type Seer'], library: ['Forest', 'Test Bear', 'Forest', 'Forest'] }, defs: [SEER, BEAR] });
    for (let i = 0; i < 40 && s.pending?.kind !== 'chooseName'; i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
      else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else throw new Error(`run: ${d.kind}`);
    }
    s = answer(s, { kind: 'chooseName', name: typeLabel });
    for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
      const q = s.pending;
      if (q.kind === 'order') s = answer(s, { kind: 'order', ids: q.items.map((x: { id: string }) => x.id) } as never);
      else throw new Error(`run2: ${q.kind}`);
    }
    return s;
  }
  const handNames = (s: GameState): string[] => s.zones.hand.p1!.map((id) => s.defs[s.objects[id]!.defId]!.name);

  it('the cards of the chosen type go to the hand, the rest to the bottom of the library', () => {
    const s = run('Creature');
    expect(handNames(s)).toContain('Test Bear');
    expect(libNames(s, 'p1').at(-1)).toBe('Forest');
  });
  it('a type none of them has leaves both on the bottom', () => {
    const s = run('Artifact');
    expect(handNames(s)).not.toContain('Test Bear');
    expect(libNames(s, 'p1').slice(-2).sort()).toEqual(['Forest', 'Test Bear']);
  });
});

describe('a Wurm cast during a search can not be found by it', () => {
  it('declined: the creature search finds it; cast: it is on the stack and the search finds nothing of it', () => {
    const SEEKC = card('Test Seek Creature', 'Instant', 'Search your library for a creature card, reveal it, put it into your hand, then shuffle.', '{G}', undefined, ['G']);
    const mk = (): GameState => scenario(['Forest'], { p1: { hand: ['Test Seek Creature'], battlefield: ['Forest', 'Forest', 'Forest'], library: ['Test Deep Wurm', 'Forest'] }, defs: [WURM, SEEKC] });
    const go = (castIt: boolean): GameState => {
      const s0 = mk();
      let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Seek Creature', 'hand', 'p1') });
      while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      for (let i = 0; i < 4 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
      return settle(s, castIt);
    };
    const hand = (s: GameState): string[] => s.zones.hand.p1!.map((id) => s.defs[s.objects[id]!.defId]!.name);
    expect(hand(go(false))).toContain('Test Deep Wurm');
    const cast = go(true);
    expect(hand(cast)).not.toContain('Test Deep Wurm');
    expect(names(cast, 'stack')).toContain('Test Deep Wurm');
  });
});
