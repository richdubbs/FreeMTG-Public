/**
 * Commander group F, round edh-f-22: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (wordings invented,
 * design 6.10), 4-player games, each with its negative cases.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId } from '../../../src/index';
import { act, answer, find, mpScenario, pass, passUntil } from '../../m12/rules/helpers';
import { card, full, resolveAll, settle } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';

const defOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const names = (s: GameState, ids: readonly ObjectId[] | undefined): string[] => (ids ?? []).map((id) => defOf(s, id));
const handOf = (s: GameState, p: string): string[] => names(s, s.zones.hand[p]).filter((n) => n !== 'Plains').sort();
const onField = (s: GameState, name: string, controller?: string): ObjectId | undefined => s.zones.battlefield.find((id) => defOf(s, id) === name && (controller === undefined || s.objects[id]!.controller === controller));
const passUntilPriority = (s0: GameState, player: string): GameState => { let s = s0; for (let guard = 0; guard < 8 && !(s.pending?.kind === 'priority' && s.pending.player === player); guard++) s = pass(s); return s; };
const toStep = (s: GameState, step: string): GameState => passUntil(s, (x) => x.turn.step === step && x.pending?.kind === 'priority', `the ${step} step`);
const castAs = (s: GameState, name: string, player: string, picks: Parameters<typeof settle>[1] = {}): GameState => settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never), picks);
const target = (id: ObjectId) => ({ targets: [{ kind: 'object', id }] }) as never;
const activations = (s: GameState, player: string, source: ObjectId) => legalActions(s, player).filter((a) => a.kind === 'activate' && (a as { object?: ObjectId }).object === source);
const plains = (n: number): string[] => Array(n).fill('Plains') as string[];
/** Answer every decision until the stack is empty and a player has priority: options by label (`option`), objects by name (`objects`), yes to questions. */
const run = (s0: GameState, want: { options?: string[]; objects?: string[]; targets?: unknown[] } = {}): { s: GameState; offered: string[][] } => {
  let s = s0;
  const offered: string[][] = [];
  for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: want.targets ?? [] } as never);
    else if (d.kind === 'chooseOption') {
      const options = (d as unknown as { options: { id: string; label: string }[] }).options;
      offered.push(options.map((o) => o.label));
      const pick = options.find((o) => (want.options ?? []).some((w) => o.label === w || o.id === w)) ?? options[0]!;
      s = answer(s, { kind: 'chooseOption', ids: [pick.id] } as DecisionAnswer);
    } else if (d.kind === 'chooseObjects') {
      const options = (d as unknown as { options: ObjectId[]; min: number }).options;
      offered.push(options.map((id) => defOf(s, id)));
      const pick = options.find((id) => (want.objects ?? []).includes(defOf(s, id)));
      s = answer(s, { kind: 'chooseObjects', ids: pick !== undefined ? [pick] : options.slice(0, (d as unknown as { min: number }).min) } as DecisionAnswer);
    } else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
  }
  return { s, offered };
};

void compileCard; void declareAttackers; void declareBlockers; void toDeclareAttackers; void toDeclareBlockers; void activations; void plains; void toStep; void passUntilPriority; void target; void castAs; void resolveAll; void settle;

describe('CR 118.4, 701.20a, 608.2c-d: "When ~ enters, pay any amount of life. Target opponent reveals that many cards from their hand. You choose one of them and exile it." (Vizkopa Confessor)', () => {
  const CONFESSOR = card('Test Confessor', 'Creature — Human Cleric', 'When this creature enters, pay any amount of life. Target opponent reveals that many cards from their hand. You choose one of them and exile it.', ['1', '3']);
  const CARDS = ['A', 'B', 'C'].map((x) => card(`Test Card ${x}`, 'Artifact', ''));
  /** p1 casts it targeting p2 and pays `life`; p2 reveals `shown` (when asked); p1 exiles `take`. */
  const confess = (hand: string[], life: number, shown: string[], take: string) => {
    const s0 = mpScenario({ defs: [CONFESSOR, ...CARDS], zones: { p1: { hand: ['Test Confessor'] }, p2: { hand } } });
    const before = s0.players.find((p) => p.id === 'p1')!.life;
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Confessor', 'hand', 'p1') } as never);
    const asked: string[] = [];
    for (let guard = 0; guard < 80 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: life } as never);
      else if (d.kind === 'chooseObjects') {
        const options = (d as unknown as { options: ObjectId[] }).options;
        asked.push(`${d.player}:${options.map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort().join('+')}`);
        const want = d.player === 'p2' ? shown : [take];
        const ids = want.map((n) => options.find((id) => defOf(s, id) === n)).filter((x): x is ObjectId => x !== undefined);
        s = answer(s, { kind: 'chooseObjects', ids } as DecisionAnswer);
      } else throw new Error(`unexpected decision ${d.kind}: ${d.prompt} ${JSON.stringify(d).slice(0, 300)}`);
    }
    return { s, asked, paid: before - s.players.find((p) => p.id === 'p1')!.life };
  };
  it('is full', () => expect(full(CONFESSOR)).toBe(true));
  it('paying 2 life: the opponent chooses and reveals two cards, you exile one of those two', () => {
    const { s, asked, paid } = confess(['Test Card A', 'Test Card B', 'Test Card C'], 2, ['Test Card A', 'Test Card C'], 'Test Card C');
    expect(paid).toBe(2);
    expect(asked.at(-1)).toBe('p1:Test Card A+Test Card C');
    expect(names(s, s.zones.exile)).toEqual(['Test Card C']);
    expect(handOf(s, 'p2')).toEqual(['Test Card A', 'Test Card B']);
  });
  it('negative: paying 0 life reveals nothing and exiles nothing', () => {
    const { s, paid } = confess(['Test Card A', 'Test Card B'], 0, [], 'Test Card A');
    expect(paid).toBe(0);
    expect(names(s, s.zones.exile)).toEqual([]);
    expect(handOf(s, 'p2')).toEqual(['Test Card A', 'Test Card B']);
  });
  it('paying more life than the opponent has cards reveals the whole hand', () => {
    const { s, paid } = confess(['Test Card A', 'Test Card B'], 5, ['Test Card A', 'Test Card B'], 'Test Card B');
    expect(paid).toBe(5);
    expect(names(s, s.zones.exile)).toEqual(['Test Card B']);
    expect(handOf(s, 'p2')).toEqual(['Test Card A']);
  });
});

describe('CR 701.20a, 205.1, 701.6a, 601.2: "Whenever an opponent casts a spell from their hand, you may reveal the top card of your library. If it shares a card type with that spell, counter that spell and that opponent may cast the revealed card without paying its mana cost." (Swindler\'s Scheme)', () => {
  const SCHEME = card('Test Con Game', 'Enchantment', 'Whenever an opponent casts a spell from their hand, you may reveal the top card of your library. If it shares a card type with that spell, counter that spell and that opponent may cast the revealed card without paying its mana cost.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);
  const GEM = card('Test Gem', 'Artifact', '');
  /** p1 holds the enchantment (top of library `top`); p2 casts the Bear from hand in their own turn. `yes` answers every yes/no question. */
  const scheme = (top: string, yes: boolean): GameState => {
    const s0 = mpScenario({ defs: [SCHEME, BEAR, OGRE, GEM], zones: { p1: { battlefield: ['Test Con Game'], library: ['Plains', top] }, p2: { hand: ['Test Bear'] } } });
    let s = passUntil(s0, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'main1' && x.pending?.kind === 'priority' && x.pending.player === 'p2', "p2's main phase", 400);
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Bear', 'hand', 'p2') } as never);
    for (let guard = 0; guard < 80 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d as unknown as { options: { id: string }[] }).options[0]!.id] } as DecisionAnswer);
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer);
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return s;
  };
  it('is full', () => expect(full(SCHEME)).toBe(true));
  it('a revealed creature card against a creature spell: the spell is countered and the opponent casts the revealed card for free (it is theirs to control, the card is yours)', () => {
    const s = scheme('Test Ogre', true);
    expect(onField(s, 'Test Bear')).toBeUndefined();
    expect(names(s, s.zones.graveyard['p2'])).toContain('Test Bear');
    const ogre = onField(s, 'Test Ogre')!;
    expect(s.objects[ogre]!.controller).toBe('p2');
    expect(s.objects[ogre]!.owner).toBe('p1');
  });
  it('negative: a revealed card that shares no card type: the spell resolves and the card stays on top of your library', () => {
    const s = scheme('Test Gem', true);
    expect(onField(s, 'Test Bear', 'p2')).toBeDefined();
    expect(defOf(s, s.zones.library['p1']![0]!)).toBe('Test Gem');
  });
  it('negative: declining to reveal counters nothing', () => {
    const s = scheme('Test Ogre', false);
    expect(onField(s, 'Test Bear', 'p2')).toBeDefined();
    expect(defOf(s, s.zones.library['p1']![0]!)).toBe('Test Ogre');
  });
});

describe('CR 608.2c-d, 118.3, 401.4: "... An opponent chooses one of the exiled cards. You put that card on the bottom of your library and return the other to the battlefield tapped. You become the monarch." (Coin of Fate)', () => {
  const COIN = card('Test Fate Coin', 'Artifact', '{T}, Exile two creature cards from your graveyard, Sacrifice this artifact: An opponent chooses one of the exiled cards. You put that card on the bottom of your library and return the other to the battlefield tapped. You become the monarch.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);
  const flip = (graveyard: string[], opponentTakes: string) => {
    const s0 = mpScenario({ defs: [COIN, BEAR, OGRE], zones: { p1: { battlefield: ['Test Fate Coin'], graveyard } } });
    const a = activations(s0, 'p1', onField(s0, 'Test Fate Coin')!);
    if (a.length === 0) return { s: s0, offered: 0, choosers: [] as string[] };
    let s = act(s0, a[0]!.action as never);
    const choosers: string[] = [];
    for (let guard = 0; guard < 80 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d as unknown as { options: { id: string }[] }).options[0]!.id] } as DecisionAnswer);
      else if (d.kind === 'chooseObjects') {
        const options = (d as unknown as { options: ObjectId[]; min: number }).options;
        if (s.zones.stack.length > 0 && d.player !== 'p1') choosers.push(d.player);
        const pick = options.find((id) => defOf(s, id) === opponentTakes && d.player !== 'p1');
        s = answer(s, { kind: 'chooseObjects', ids: pick !== undefined ? [pick] : options.slice(0, Math.max(1, (d as unknown as { min: number }).min)) } as DecisionAnswer);
      } else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return { s, offered: a.length, choosers };
  };
  it('is full', () => expect(full(COIN)).toBe(true));
  it('an opponent picks the card that goes to the bottom of your library; the other returns to the battlefield tapped under your control; you become the monarch', () => {
    const { s, choosers } = flip(['Test Bear', 'Test Ogre'], 'Test Ogre');
    expect(choosers.length).toBe(1);
    expect(choosers[0]).not.toBe('p1');
    expect(defOf(s, s.zones.library['p1']!.at(-1)!)).toBe('Test Ogre');
    const bear = onField(s, 'Test Bear')!;
    expect(s.objects[bear]!.controller).toBe('p1');
    expect(s.objects[bear]!.tapped).toBe(true);
    expect(names(s, s.zones.exile)).toEqual([]);
    expect(s.designations.monarch).toBe('p1');
  });
  it('negative: with only one creature card in your graveyard the cost can\'t be paid (the ability is not offered)', () => {
    expect(flip(['Test Bear'], 'Test Bear').offered).toBe(0);
  });
});

describe('CR 701.20a, 118.12, 701.9a: "Target player reveals their hand. For each blue instant card revealed this way, that player discards that card unless they pay 4 life." (Sirocco)', () => {
  const SIROCCO = card('Test Hot Wind', 'Instant', 'Target player reveals their hand. For each blue instant card revealed this way, that player discards that card unless they pay 4 life.');
  const col = (name: string, type: string, colors: string[]): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: 'Draw a card.', colors } as never);
  const BLUE1 = col('Test Blue Trick', 'Instant', ['U']);
  const BLUE2 = col('Test Blue Ruse', 'Instant', ['U']);
  const RED = col('Test Red Trick', 'Instant', ['R']);
  const SORC = col('Test Blue Rite', 'Sorcery', ['U']);
  /** p1 casts it on p2, who answers the payment questions with `pays` in order. */
  const wind = (hand: string[], pays: boolean[]) => {
    const s0 = mpScenario({ defs: [SIROCCO, BLUE1, BLUE2, RED, SORC], zones: { p1: { hand: ['Test Hot Wind'] }, p2: { hand } } });
    const life = s0.players.find((p) => p.id === 'p2')!.life;
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Hot Wind', 'hand', 'p1') } as never);
    const queue = [...pays];
    let asked = 0;
    for (let guard = 0; guard < 80 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (d.kind === 'yesNo') { asked++; expect(d.player).toBe('p2'); s = answer(s, { kind: 'yesNo', yes: queue.shift() ?? false }); }
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer);
      else if (d.kind === 'chooseOption') { asked++; const o = (d as unknown as { options: { id: string; label: string }[] }).options; const yes = queue.shift() ?? false; s = answer(s, { kind: 'chooseOption', ids: [(o.find((x) => /pay/i.test(x.label) === yes && !/don|not|decline/i.test(x.label) === yes) ?? o[yes ? 0 : o.length - 1]!).id] } as DecisionAnswer); }
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return { s, asked, lost: life - s.players.find((p) => p.id === 'p2')!.life };
  };
  it('is full', () => expect(full(SIROCCO)).toBe(true));
  it('one question per blue instant card: paying 4 life keeps that card, not paying discards exactly that card; other cards are untouched', () => {
    const { s, asked, lost } = wind(['Test Blue Trick', 'Test Blue Ruse', 'Test Red Trick', 'Test Blue Rite'], [true, false]);
    expect(asked).toBe(2);
    expect(lost).toBe(4);
    const hand = handOf(s, 'p2');
    expect(hand).toContain('Test Red Trick');
    expect(hand).toContain('Test Blue Rite');
    expect(hand.filter((n) => n === 'Test Blue Trick' || n === 'Test Blue Ruse').length).toBe(1);
    expect(names(s, s.zones.graveyard['p2']).filter((n) => n === 'Test Blue Trick' || n === 'Test Blue Ruse').length).toBe(1);
  });
  it('negative: a hand with no blue instant card: nothing is asked, nothing is discarded, no life is lost', () => {
    const { s, asked, lost } = wind(['Test Red Trick', 'Test Blue Rite'], []);
    expect(asked).toBe(0);
    expect(lost).toBe(0);
    expect(handOf(s, 'p2')).toEqual(['Test Blue Rite', 'Test Red Trick']);
  });
});

describe('CR 701.43a, 603.12, 406.1: "You may exert ~ as it attacks. When you do, exile the top two cards of your library. Until the end of your next turn, you may play those cards." (Anep, Vizier of Hazoret)', () => {
  const ANEP = card('Test Vizier', 'Legendary Creature — Jackal Warrior', 'Trample\nYou may exert Test Vizier as it attacks. When you do, exile the top two cards of your library. Until the end of your next turn, you may play those cards.', ['3', '3']);
  const GEM = card('Test Gem', 'Artifact', '');
  const RING = card('Test Ring', 'Artifact', '');
  const attack = (exert: boolean): GameState => {
    const s0 = mpScenario({ defs: [ANEP, GEM, RING], zones: { p1: { battlefield: ['Test Vizier'], library: ['Plains', 'Test Gem', 'Test Ring'] } } });
    let s = declareAttackers(toDeclareAttackers(s0), [[onField(s0, 'Test Vizier')!, 'p2']]);
    for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: exert });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: exert ? (d as unknown as { options: ObjectId[] }).options : [] } as DecisionAnswer);
      else if (d.kind === 'chooseOption') { const o = (d as unknown as { options: { id: string; label: string }[] }).options; s = answer(s, { kind: 'chooseOption', ids: [(exert ? o[0]! : o[o.length - 1]!).id] } as DecisionAnswer); }
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt} ${JSON.stringify(d).slice(0, 200)}`);
    }
    return s;
  };
  const castable = (s: GameState, name: string): boolean => { const id = s.zones.exile.find((x) => defOf(s, x) === name); return id !== undefined && legalActions(s, 'p1').some((a) => a.kind === 'cast' && (a as { card?: ObjectId; object?: ObjectId }).card === id || (a as { object?: ObjectId }).object === id); };
  it('is full', () => expect(full(ANEP)).toBe(true));
  it('exerting it exiles the top two cards, which you may play this turn and during your next turn, not after that', () => {
    const s1 = attack(true);
    expect(names(s1, s1.zones.exile).sort()).toEqual(['Test Gem', 'Test Ring']);
    const main2 = passUntil(s1, (x) => x.turn.step === 'main2' && x.pending?.kind === 'priority' && x.pending.player === 'p1', 'the second main phase', 60);
    expect(castable(main2, 'Test Gem')).toBe(true);
    const mine = (x: GameState): boolean => x.turn.activePlayer === 'p1' && x.turn.step === 'main1' && x.pending?.kind === 'priority' && x.pending.player === 'p1';
    const next = passUntil(passUntil(main2, (x) => x.turn.activePlayer === 'p2', "p2's turn", 400), mine, "p1's next turn", 2000);
    expect(castable(next, 'Test Gem')).toBe(true);
    const later = passUntil(passUntil(next, (x) => x.turn.activePlayer === 'p2', "p2's turn", 400), mine, "p1's turn after that", 2000);
    expect(castable(later, 'Test Gem')).toBe(false);
  });
  it('negative: attacking without exerting it exiles nothing', () => {
    const s1 = attack(false);
    expect(names(s1, s1.zones.exile)).toEqual([]);
  });
});
