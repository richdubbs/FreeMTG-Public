/**
 * edh-f-21 (Commander group F, round edh-f-21): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25
 * (cited from memory: unverified).
 *
 *   CR 701.20e, 406.1, 110.2, 608.2d   "Look at the top ten cards of your library, exile up to two creature cards from among them, then shuffle. Target opponent may choose one of the
 *                                       exiled cards and put it onto the battlefield under their control. Put the rest onto the battlefield under your control." (Dubious Challenge)
 *   CR 608.2d, 107.1, 105.1, 701.20a   "Choose a number greater than 0 and a color. Target opponent reveals their hand. If that opponent reveals exactly the chosen number of cards of
 *                                       the chosen color, you draw a card." (Scrying Glass)
 *   CR 701.20a, 608.2d, 406.1, 118.9   "Reveal the top six cards of your library. An opponent exiles a nonland card from among them, then you put the rest into your hand. That
 *                                       opponent may cast the exiled card without paying its mana cost." (Allure of the Unknown)
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, ObjectId, OracleCard, TargetChoice } from '../../../src/index';
import { activatedAbilities, compileCard } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';

const names = (s: GameState, ids: readonly ObjectId[]): string[] => ids.map((id) => s.objects[id]!.defId);
const hand = (s: GameState, p: string): string[] => names(s, s.zones.hand[p]!).sort();
const onField = (s: GameState, name: string, p: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p).length;
const colored = (name: string, type: string, colors: string[], pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{1}', type_line: type, oracle_text: '', colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '5'], '{2}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '6'], '{4}');
const CHARM = card('Test Charm', 'Sorcery', 'Draw a card.');
const P2: TargetChoice = { kind: 'player', id: 'p2' } as TargetChoice;

describe('CR 701.20e, 406.1, 110.2, 608.2d: "Look at the top four cards of your library, exile up to two creature cards from among them, then shuffle. Target opponent may choose one of the exiled cards and put it onto the battlefield under their control. Put the rest onto the battlefield under your control."', () => {
  const DARE = card('Test Dare', 'Sorcery', 'Look at the top four cards of your library, exile up to two creature cards from among them, then shuffle. Target opponent may choose one of the exiled cards and put it onto the battlefield under their control. Put the rest onto the battlefield under your control.');
  const game = (): GameState => scenario([], { defs: [DARE, BEAR, OGRE, CHARM], p1: { hand: ['Test Dare'], library: ['Test Bear', 'Test Charm', 'Test Ogre', 'Test Bear', 'Test Ogre'] } });
  /** You exile `mine` (names); the opponent accepts or not and takes `theirs`. Records what each player was offered. */
  const cast = (mine: string[], accept: boolean, theirs?: string): { s: GameState; offered: Record<string, string[]> } => {
    const s0 = game();
    const offered: Record<string, string[]> = {};
    let s = answer(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Dare', 'hand', 'p1') }), { kind: 'chooseTargets', targets: [P2] });
    for (let i = 0; i < 80 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'yesNo') { expect(p.player).toBe('p2'); s = answer(s, { kind: 'yesNo', yes: accept }); }
      else if (p.kind === 'chooseObjects') {
        const d = p as unknown as { options: ObjectId[] };
        offered[p.player] = d.options.map((id) => s.objects[id]!.defId).sort();
        const want = p.player === 'p1' ? [...mine] : [theirs!];
        s = answer(s, { kind: 'chooseObjects', ids: d.options.filter((id) => { const k = want.indexOf(s.objects[id]!.defId); if (k < 0) return false; want.splice(k, 1); return true; }) });
      } else s = settle(s);
    }
    return { s, offered };
  };
  it('is full', () => expect(full(DARE)).toBe(true));
  it('only creature cards among the top four are offered to you; the opponent takes one of the two exiled cards under their control, the other enters under yours', () => {
    const { s, offered } = cast(['Test Bear', 'Test Ogre'], true, 'Test Ogre');
    expect(offered['p1']).toEqual(['Test Bear', 'Test Bear', 'Test Ogre']);
    expect(offered['p2']).toEqual(['Test Bear', 'Test Ogre']);
    expect(onField(s, 'Test Ogre', 'p2')).toBe(1);
    expect(onField(s, 'Test Bear', 'p1')).toBe(1);
    expect(onField(s, 'Test Ogre', 'p1')).toBe(0);
    expect(s.zones.exile.length).toBe(0);
  });
  it('the opponent declines: both exiled cards enter under your control', () => {
    const { s } = cast(['Test Bear', 'Test Ogre'], false);
    expect(onField(s, 'Test Ogre', 'p1')).toBe(1);
    expect(onField(s, 'Test Bear', 'p1')).toBe(1);
    expect(onField(s, 'Test Ogre', 'p2') + onField(s, 'Test Bear', 'p2')).toBe(0);
  });
  it('exiling one card: the opponent may take it, and then you get nothing; exiling none: nothing enters', () => {
    const one = cast(['Test Ogre'], true, 'Test Ogre').s;
    expect(onField(one, 'Test Ogre', 'p2')).toBe(1);
    expect(onField(one, 'Test Ogre', 'p1') + onField(one, 'Test Bear', 'p1')).toBe(0);
    const none = cast([], true).s;
    expect(none.zones.battlefield.filter((id) => ['Test Bear', 'Test Ogre'].includes(none.objects[id]!.defId)).length).toBe(0);
  });
});

describe('CR 608.2d, 107.1, 105.1, 701.20a: "{0}: Choose a number greater than 0 and a color. Target opponent reveals their hand. If that opponent reveals exactly the chosen number of cards of the chosen color, you draw a card."', () => {
  const GLASS = card('Test Glass', 'Artifact', '{0}: Choose a number greater than 0 and a color. Target opponent reveals their hand. If that opponent reveals exactly the chosen number of cards of the chosen color, you draw a card.');
  const RED_A = colored('Test Red Imp', 'Creature — Imp', ['R'], ['1', '1']);
  const RED_B = colored('Test Red Ox', 'Creature — Ox', ['R'], ['2', '2']);
  const BLUE = colored('Test Blue Eel', 'Creature — Fish', ['U'], ['1', '3']);
  const game = (): GameState => scenario([], { defs: [GLASS, RED_A, RED_B, BLUE, BEAR], p1: { battlefield: ['Test Glass'], library: ['Test Bear'] }, p2: { hand: ['Test Red Imp', 'Test Red Ox', 'Test Blue Eel'] } });
  const run = (n: number, color: string): { s: GameState; min?: number } => {
    const s0 = game();
    const src = find(s0, 'Test Glass', 'battlefield', 'p1');
    let min: number | undefined;
    let s = act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key });
    for (let i = 0; i < 80 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [P2] });
      else if (p.kind === 'chooseNumber') { min = (p as unknown as { min: number }).min; s = answer(s, { kind: 'chooseNumber', n } as never); }
      else if (p.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: ({ red: 'R', blue: 'U', green: 'G' } as Record<string, string>)[color]! } as never);
      else s = settle(s);
    }
    return { s, ...(min !== undefined ? { min } : {}) };
  };
  it('is full', () => expect(full(GLASS)).toBe(true));
  it('2 and red against two red cards: you draw; the number offered starts at 1', () => {
    const { s, min } = run(2, 'red');
    expect(min).toBe(1);
    expect(hand(s, 'p1')).toEqual(['Test Bear']);
  });
  it('1 and red (there are two), 2 and blue (there is one), 1 and green (there is none): no card', () => {
    expect(hand(run(1, 'red').s, 'p1')).toEqual([]);
    expect(hand(run(2, 'blue').s, 'p1')).toEqual([]);
    expect(hand(run(1, 'green').s, 'p1')).toEqual([]);
  });
  it('1 and blue: exactly one blue card, you draw', () => {
    expect(hand(run(1, 'blue').s, 'p1')).toEqual(['Test Bear']);
  });
});

describe('CR 701.20a, 608.2d, 406.1, 118.9: "Reveal the top three cards of your library. An opponent exiles a nonland card from among them, then you put the rest into your hand. That opponent may cast the exiled card without paying its mana cost."', () => {
  const LURE = card('Test Lure', 'Sorcery', 'Reveal the top three cards of your library. An opponent exiles a nonland card from among them, then you put the rest into your hand. That opponent may cast the exiled card without paying its mana cost.');
  const game = (): GameState => scenario([], { defs: [LURE, BEAR, OGRE, CHARM], p1: { hand: ['Test Lure'], library: ['Test Bear', 'Plains', 'Test Ogre', 'Test Charm'] } });
  const cast = (take: string, castIt: boolean): { s: GameState; offered: string[] } => {
    const s0 = game();
    let offered: string[] = [];
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Lure', 'hand', 'p1') });
    for (let i = 0; i < 80 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'yesNo') { expect(p.player).toBe('p2'); s = answer(s, { kind: 'yesNo', yes: castIt }); }
      else if (p.kind === 'chooseObjects') {
        const d = p as unknown as { options: ObjectId[] };
        expect(p.player).toBe('p2');
        offered = d.options.map((id) => s.objects[id]!.defId).sort();
        s = answer(s, { kind: 'chooseObjects', ids: [d.options.find((id) => s.objects[id]!.defId === take)!] });
      } else s = settle(s);
    }
    return { s, offered };
  };
  it('is full', () => expect(full(LURE)).toBe(true));
  it('the opponent is offered only the nonland cards of the three; the rest go to your hand; casting the exiled creature for free puts it under the opponent\'s control', () => {
    const { s, offered } = cast('Test Ogre', true);
    expect(offered).toEqual(['Test Bear', 'Test Ogre']);
    expect(hand(s, 'p1')).toEqual(['Plains', 'Test Bear']);
    expect(onField(s, 'Test Ogre', 'p2')).toBe(1);
    expect(s.zones.exile.length).toBe(0);
    expect(s.objects[s.zones.library['p1']![0]!]!.defId).toBe('Test Charm');
  });
  it('declining to cast leaves the card in exile; you still get the rest', () => {
    const { s } = cast('Test Bear', false);
    expect(names(s, s.zones.exile)).toEqual(['Test Bear']);
    expect(hand(s, 'p1')).toEqual(['Plains', 'Test Ogre']);
    expect(onField(s, 'Test Bear', 'p2')).toBe(0);
  });
});
