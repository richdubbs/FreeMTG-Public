/**
 * edh-n-13: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the cards' own wordings), in four-player
 * games. Each test is named after the rule it checks, with its negative case.
 *
 *   CR 123.6e, 603.12   "When this creature enters, you may put a name sticker on it. When you do, up to X target creatures each get -1/-1 until end of turn, where X is the number of
 *                       unique vowels on that sticker." (Wolf in _____ Clothing: the reflexive trigger fixes the vowels of the sticker its parent put)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { answer as manswer, act as mact, find as mfind, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';

const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));

interface Script { targets?: ObjectId[]; yes?: boolean; }
/** Answers whatever is asked (the scripted targets for each target choice) and passes priority until the stack is empty. */
function run(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  for (let i = 0; i < 400; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    let a: DecisionAnswer | undefined;
    const d = p as unknown as { min?: number; prompt: string };
    if (p.kind === 'chooseTargets') {
      const t = p as unknown as { max?: number };
      const ids = (sc.targets ?? []).slice(0, t.max ?? 99);
      a = { kind: 'chooseTargets', targets: ids.map((id) => ({ kind: 'object' as const, id })) } as DecisionAnswer;
    } else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: sc.yes ?? true };
    else if (p.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: (p as unknown as { options: ObjectId[] }).options.slice(0, d.min ?? 0) };
    else if (p.kind === 'chooseOption') a = { kind: 'chooseOption', ids: [(p as unknown as { options: { id: string }[] }).options[0]!.id] };
    else if (p.kind === 'order') a = { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) };
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
    s = manswer(s, a);
  }
  return s;
}

describe('CR 123.6e, 603.12: Wolf in _____ Clothing, "up to X target creatures each get -1/-1, where X is the number of unique vowels on that sticker"', () => {
  const WOLF = card('Test Wolf in _____ Clothing', 'Creature — Wolf Guest', 'When this creature enters, you may put a name sticker on it. When you do, up to X target creatures each get -1/-1 until end of turn, where X is the number of unique vowels on that sticker.', ['2', '2']);
  const BEAR = card('Test Clothing Bear', 'Creature — Bear', '', ['3', '3']);
  const game = (sticker: string): GameState => mpScenario({
    defs: [WOLF, BEAR],
    zones: { p1: { hand: ['Test Wolf in _____ Clothing'] }, p2: { battlefield: ['Test Clothing Bear', 'Test Clothing Bear', 'Test Clothing Bear'] } },
    setup: (x) => { x.players[0]!.stickers = [{ id: 's1', text: sticker }]; },
  });
  const cast = (s: GameState, targets: ObjectId[], yes = true): GameState => run(mact(s, { type: 'cast', player: 'p1', card: mfind(s, 'Test Wolf in _____ Clothing', 'hand', 'p1') }), { targets, yes });
  const shrunk = (s: GameState): number => bf(s, 'Test Clothing Bear').filter((id) => getChars(s, id).power === '2').length;

  it('compiles full', () => { expect(full(WOLF)).toBe(true); });

  it('CR 123.6e: a sticker with two unique vowels ("Ancestral": A, E) lets the reflexive trigger target up to two creatures, each -1/-1', () => {
    const s0 = game('Ancestral');
    const bears = bf(s0, 'Test Clothing Bear');
    const s = cast(s0, bears);
    expect(shrunk(s)).toBe(2);
  });

  it('CR 123.6e negative: declining the sticker means no reflexive trigger, nobody shrinks', () => {
    const s0 = game('Ancestral');
    const s = cast(s0, bf(s0, 'Test Clothing Bear'), false);
    expect(shrunk(s)).toBe(0);
  });

  it('CR 123.6e negative: a sticker with no vowel ("Shh") makes X 0, so no creature can be targeted', () => {
    const s0 = game('Shh');
    const s = cast(s0, bf(s0, 'Test Clothing Bear'));
    expect(shrunk(s)).toBe(0);
  });

  it('CR 123.6e: the same vowel twice counts once ("Banana": A only) so only one creature shrinks, whatever is offered', () => {
    const s0 = game('Banana');
    const s = cast(s0, bf(s0, 'Test Clothing Bear'));
    expect(shrunk(s)).toBe(1);
  });
});

describe('CR 603.6a, 400.3, 706.3a: "When this creature enters from anywhere other than a graveyard or exile, if it\'s on the battlefield and you control 9 or fewer creatures named ~, roll a 20-sided die" with Add {R} rows ("Name Sticker" Goblin)', () => {
  const NAME = 'Test Sticker Goblin';
  const GOB = card(NAME, 'Creature — Goblin', `When this creature enters from anywhere other than a graveyard or exile, if it's on the battlefield and you control 9 or fewer creatures named ${NAME}, roll a 20-sided die.\n1-6 | Add {R}{R}{R}{R}.\n7-14 | Add {R}{R}{R}{R}{R}.\n15-20 | Add {R}{R}{R}{R}{R}{R}.`, ['2', '2']);
  const REVIVE = card('Test Goblin Revive', 'Sorcery', 'Return target creature card from your graveyard to the battlefield.');
  const red = (s: GameState): number => s.players.find((p) => p.id === 'p1')!.manaPool.filter((u) => u.type === 'R').length;
  const cast = (s: GameState, defName: string, targets: ObjectId[] = []): GameState => run(mact(s, { type: 'cast', player: 'p1', card: mfind(s, defName, 'hand', 'p1') }), { targets });

  it('compiles full', () => { expect(full(GOB)).toBe(true); });

  it('CR 706.3a: cast from the hand it rolls the d20 and adds four, five or six red mana (the row of the result)', () => {
    const s = cast(mpScenario({ defs: [GOB], zones: { p1: { hand: [NAME] } } }), NAME);
    expect(bf(s, NAME).length).toBe(1);
    expect(red(s)).toBeGreaterThanOrEqual(4);
    expect(red(s)).toBeLessThanOrEqual(6);
  });

  it('CR 400.3 negative: returned from a graveyard it enters from a graveyard, so it does not trigger (no mana)', () => {
    const s0 = mpScenario({ defs: [GOB, REVIVE], zones: { p1: { hand: ['Test Goblin Revive'], graveyard: [NAME] } } });
    const yard = s0.zones.graveyard['p1']!.filter((id) => s0.objects[id]!.defId === NAME);
    const s = cast(s0, 'Test Goblin Revive', yard);
    expect(bf(s, NAME).length).toBe(1);
    expect(red(s)).toBe(0);
  });

  it('CR 603.4 negative: with nine others on the battlefield it makes ten, so the intervening "if" is false (no mana)', () => {
    const s = cast(mpScenario({ defs: [GOB], zones: { p1: { hand: [NAME], battlefield: Array(9).fill(NAME) } } }), NAME);
    expect(bf(s, NAME).length).toBe(10);
    expect(red(s)).toBe(0);
  });

  it('CR 603.4: with eight others it makes nine, so it still triggers', () => {
    const s = cast(mpScenario({ defs: [GOB], zones: { p1: { hand: [NAME], battlefield: Array(8).fill(NAME) } } }), NAME);
    expect(bf(s, NAME).length).toBe(9);
    expect(red(s)).toBeGreaterThanOrEqual(4);
  });
});
