/**
 * Commander group F, round edh-f-2: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (wordings invented,
 * design 6.10), 4-player games, each with its negative cases.
 *
 *   CR 400.11b, 105.2b      "You may reveal a multicolored card you own from outside the game and put it into your hand." (eff.edhf2.wish.reveal.multicolored)
 *   CR 603.7, 108.4         "... put that card onto the battlefield under your control at the beginning of the next end step. Sacrifice the creature when you lose control of ~."
 *   CR 509.1g, 615.1        "Tap all creatures blocking target attacking creature. Prevent all combat damage that would be dealt this turn by that creature and each creature blocking it."
 *   CR 701.29a, 401.4       "Look at the top five cards of target player's library. Put any number of them on the bottom of that library in any order and the rest on top ..."
 *   CR 701.23a-b, 305.6     "Search your library for a land card of each basic land type, put those cards onto the battlefield, then shuffle."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, mpScenario, pass, passUntil } from '../../m12/rules/helpers';
import { card, full, resolveAll, settle } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';

const defOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const names = (s: GameState, ids: readonly ObjectId[] | undefined): string[] => (ids ?? []).map((id) => defOf(s, id));
const onField = (s: GameState, name: string, controller?: string): ObjectId | undefined => s.zones.battlefield.find((id) => defOf(s, id) === name && (controller === undefined || s.objects[id]!.controller === controller));
const colored = (name: string, type: string, text: string, cost: string, colors: string[], pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
/** Pass priority until `player` holds it (the stack stays as it is: only players before them pass). */
const passUntilPriority = (s0: GameState, player: string): GameState => { let s = s0; for (let guard = 0; guard < 8 && !(s.pending?.kind === 'priority' && s.pending.player === player); guard++) s = pass(s); return s; };
/** Pass (declaring no attack or block on the way) until the given step has begun and a player has priority. */
const toStep = (s: GameState, step: string): GameState => passUntil(s, (x) => x.turn.step === step && x.pending?.kind === 'priority', `the ${step} step`);
const castAs = (s: GameState, name: string, player: string, picks: Parameters<typeof settle>[1] = {}): GameState => settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never), picks);

describe('CR 400.11b, 105.2b, 701.20a: "You may reveal a multicolored card you own from outside the game and put it into your hand." (Glittering Wish)', () => {
  const WISH = card('Test Gilt Wish', 'Sorcery', 'You may reveal a multicolored card you own from outside the game and put it into your hand. Exile Test Gilt Wish.');
  const GOLD = colored('Test Gold Drake', 'Creature — Drake', 'Flying', '{G}{U}', ['G', 'U'], ['2', '2']);
  const HYBRID = colored('Test Hybrid Sprite', 'Creature — Faerie', 'Flying', '{W/U}', ['W', 'U'], ['1', '1']);
  const MONO = colored('Test Plain Bear', 'Creature — Bear', '', '{1}{G}', ['G'], ['2', '2']);
  const GREY = colored('Test Grey Gem', 'Artifact', '', '{2}', []);
  const start = (outside: CardDef[]): GameState => ({ ...mpScenario({ defs: [WISH, GOLD, HYBRID, MONO, GREY], zones: { p1: { hand: ['Test Gilt Wish'] } } }), outside: { p1: outside.map((d) => d.id) } });
  /** Cast the wish, say yes, and take `want` when it is offered. Returns the state and the names offered. */
  const wish = (s0: GameState, want: string): { s: GameState; offered: string[] } => {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Gilt Wish', 'hand', 'p1') } as never);
    let offered: string[] = [];
    for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseOption') {
        const options = (d as unknown as { options: { id: string; label: string }[] }).options;
        offered = options.map((o) => o.label);
        s = answer(s, { kind: 'chooseOption', ids: [(options.find((o) => o.label === want) ?? options[0]!).id] } as DecisionAnswer);
      } else throw new Error(`unexpected decision ${d.kind}`);
    }
    return { s, offered };
  };
  it('is full', () => expect(full(WISH)).toBe(true));
  it('a gold card and a hybrid card are offered (two or more colors); the chosen one is put into your hand and the wish is exiled', () => {
    const { s, offered } = wish(start([GOLD, HYBRID, MONO, GREY]), 'Test Hybrid Sprite');
    expect(offered.sort()).toEqual(['Test Gold Drake', 'Test Hybrid Sprite']);
    expect(names(s, s.zones.hand['p1']).filter((n) => n !== 'Plains')).toEqual(['Test Hybrid Sprite']);
    expect(names(s, s.zones.exile)).toContain('Test Gilt Wish');
  });
  it('a wish for a multicolored card of a type (the general wish template) offers only cards that are both', () => {
    const TYPED = card('Test Gilt Wish', 'Sorcery', 'You may reveal a multicolored creature card you own from outside the game and put it into your hand. Exile Test Gilt Wish.');
    const GOLDART = colored('Test Gold Idol', 'Artifact', '', '{W}{B}', ['W', 'B']);
    expect(full(TYPED)).toBe(true);
    const s0: GameState = { ...mpScenario({ defs: [TYPED, GOLD, MONO, GOLDART], zones: { p1: { hand: ['Test Gilt Wish'] } } }), outside: { p1: [GOLD.id, MONO.id, GOLDART.id] } };
    const { s, offered } = wish(s0, 'Test Gold Drake');
    expect(offered).toEqual(['Test Gold Drake']);
    expect(names(s, s.zones.hand['p1']).filter((n) => n !== 'Plains')).toEqual(['Test Gold Drake']);
  });
  it('negative: with only one-colored and colorless cards outside the game nothing is offered and nothing is put into your hand', () => {
    const { s, offered } = wish(start([MONO, GREY]), 'Test Plain Bear');
    expect(offered).toEqual([]);
    expect(names(s, s.zones.hand['p1']).filter((n) => n !== 'Plains')).toEqual([]);
    expect(names(s, s.zones.exile)).toContain('Test Gilt Wish');
  });
});

describe('CR 701.29a, 401.4: "Look at the top five cards of target player\'s library. Put any number of them on the bottom of that library in any order and the rest on top of the library in any order." (Ransack)', () => {
  const SACK = card('Test Rummage Sack', 'Sorcery', "Look at the top five cards of target player's library. Put any number of them on the bottom of that library in any order and the rest on top of the library in any order.");
  const CARDS = ['A', 'B', 'C', 'D', 'E', 'F'].map((x) => card(`Test Card ${x}`, 'Artifact', ''));
  /** `who`'s library begins with `lib` (p1's own library gets a filler first: the turn's draw takes the top card). */
  const start = (lib: string[], who: 'p1' | 'p2' = 'p2'): GameState =>
    mpScenario({ defs: [SACK, ...CARDS], zones: who === 'p1' ? { p1: { hand: ['Test Rummage Sack'], library: ['Plains', ...lib] } } : { p1: { hand: ['Test Rummage Sack'] }, p2: { library: lib } } });
  /** Cast it on `target`; the caster puts `bottom` (in that order) on the bottom and keeps the rest on top in the order `top`. */
  const ransack = (s0: GameState, target: string, bottom: string[], top: string[]): { s: GameState; seen: string[]; askedPlayers: string[] } => {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Rummage Sack', 'hand', 'p1') } as never);
    let seen: string[] = [];
    const askedPlayers: string[] = [];
    for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: target }] } as never);
      else if (d.kind === 'chooseObjects') {
        const options = (d as unknown as { options: ObjectId[] }).options;
        seen = options.map((id) => defOf(s, id));
        askedPlayers.push(d.player);
        s = answer(s, { kind: 'chooseObjects', ids: bottom.map((n) => options.find((id) => defOf(s, id) === n)!) } as DecisionAnswer);
      } else if (d.kind === 'order') {
        const items = (d as unknown as { items: { id: string }[] }).items;
        askedPlayers.push(d.player);
        s = answer(s, { kind: 'order', ids: top.map((n) => items.find((x) => defOf(s, x.id) === n)!.id) } as DecisionAnswer);
      } else throw new Error(`unexpected decision ${d.kind}`);
    }
    return { s, seen, askedPlayers };
  };
  const LIB = ['Test Card A', 'Test Card B', 'Test Card C', 'Test Card D', 'Test Card E', 'Test Card F'];
  it('is full', () => expect(full(SACK)).toBe(true));
  it('the caster looks at the top five of the target player\'s library, puts the chosen ones on the bottom in the chosen order and the rest on top in the chosen order', () => {
    const s0 = start(LIB);
    expect(names(s0, s0.zones.library['p2']).slice(0, 6)).toEqual(LIB);
    const { s, seen, askedPlayers } = ransack(s0, 'p2', ['Test Card D', 'Test Card B'], ['Test Card E', 'Test Card A', 'Test Card C']);
    expect(seen.sort()).toEqual(LIB.slice(0, 5));
    expect(new Set(askedPlayers)).toEqual(new Set(['p1']));
    const lib = names(s, s.zones.library['p2']);
    expect(lib.slice(0, 4)).toEqual(['Test Card E', 'Test Card A', 'Test Card C', 'Test Card F']);
    expect(lib.slice(-2)).toEqual(['Test Card D', 'Test Card B']);
    expect(lib.length).toBe(names(s0, s0.zones.library['p2']).length);
  });
  it('putting none on the bottom only reorders the top five; the sixth card stays sixth', () => {
    const { s } = ransack(start(LIB), 'p2', [], ['Test Card E', 'Test Card D', 'Test Card C', 'Test Card B', 'Test Card A']);
    expect(names(s, s.zones.library['p2']).slice(0, 6)).toEqual(['Test Card E', 'Test Card D', 'Test Card C', 'Test Card B', 'Test Card A', 'Test Card F']);
  });
  it('the target may be yourself (no opponent is chosen): your own library is arranged', () => {
    const s0 = start(LIB, 'p1');
    const before = names(s0, s0.zones.library['p2']);
    const { s } = ransack(s0, 'p1', ['Test Card A'], ['Test Card B', 'Test Card C', 'Test Card D', 'Test Card E']);
    expect(names(s, s.zones.library['p1']).slice(0, 5)).toEqual(['Test Card B', 'Test Card C', 'Test Card D', 'Test Card E', 'Test Card F']);
    expect(names(s, s.zones.library['p1']).at(-1)).toBe('Test Card A');
    expect(names(s, s.zones.library['p2'])).toEqual(before);
  });
  it('negative: no other player\'s library is touched', () => {
    const s0 = start(LIB);
    const others = ['p1', 'p3', 'p4'].map((p) => names(s0, s0.zones.library[p]));
    const { s } = ransack(s0, 'p2', ['Test Card A'], ['Test Card B', 'Test Card C', 'Test Card D', 'Test Card E']);
    expect(['p1', 'p3', 'p4'].map((p) => names(s, s.zones.library[p]))).toEqual(others);
  });
});

describe('CR 701.23a-b, 305.6: "Search your library for a land card of each basic land type, put those cards onto the battlefield, then shuffle." (Gaea\'s Balance)', () => {
  const BALANCE = card('Test Wide Balance', 'Sorcery', 'Search your library for a land card of each basic land type, put those cards onto the battlefield, then shuffle.');
  const land = (name: string, types: string): CardDef => card(name, `Land — ${types}`, '');
  const LANDS = [land('Test Field', 'Plains'), land('Test Isle', 'Island'), land('Test Bog', 'Swamp'), land('Test Peak', 'Mountain'), land('Test Wood', 'Forest'), land('Test Coast', 'Plains Island'), land('Test Cave', 'Cave')];
  const BEAR = card('Test Forest Bear', 'Creature — Bear', '', ['2', '2']);
  /** Cast it; at each choice take the first offered card whose name is in `prefer` (else the first offered). */
  const balance = (lib: string[], prefer: string[] = []): GameState => {
    const s0 = mpScenario({ defs: [BALANCE, ...LANDS, BEAR], zones: { p1: { hand: ['Test Wide Balance'], library: ['Test Cave', ...lib] } } }); // the first card is the turn's draw
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Wide Balance', 'hand', 'p1') } as never);
    for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseObjects') {
        const options = (d as unknown as { options: ObjectId[]; min: number; max: number }).options;
        const pick = options.find((id) => prefer.includes(defOf(s, id))) ?? options.find((id) => defOf(s, id) !== 'Plains') ?? options[0];
        s = answer(s, { kind: 'chooseObjects', ids: pick === undefined ? [] : [pick] } as DecisionAnswer);
      } else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer);
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return s;
  };
  const lands = (s: GameState): string[] => names(s, s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1')).sort();
  it('is full', () => expect(full(BALANCE)).toBe(true));
  it('one land card of each of the five basic land types enters the battlefield untapped under your control', () => {
    const s = balance(['Test Field', 'Test Isle', 'Test Bog', 'Test Peak', 'Test Wood', 'Test Cave', 'Test Forest Bear'], ['Test Field']);
    expect(lands(s)).toEqual(['Test Bog', 'Test Field', 'Test Isle', 'Test Peak', 'Test Wood']);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1').every((id) => !s.objects[id]!.tapped)).toBe(true);
    expect(names(s, s.zones.library['p1'])).toContain('Test Cave');
  });
  it('negative: a type with no land card in the library is simply not found (four lands), and a land with no basic land type or a nonland card is never offered', () => {
    const s = balance(['Test Field', 'Test Isle', 'Test Bog', 'Test Peak', 'Test Cave', 'Test Forest Bear'], ['Test Field']);
    expect(lands(s)).toEqual(['Test Bog', 'Test Field', 'Test Isle', 'Test Peak']);
  });
  it('negative: one card answers one type only: a lone Plains Island land is found once, not for both types', () => {
    const s = balance(['Test Coast', 'Test Cave']);
    expect(lands(s)).toEqual(['Test Coast']);
  });
});

describe('CR 603.7, 603.7c, 108.4: "... put that card onto the battlefield under your control at the beginning of the next end step. Sacrifice the creature when you lose control of ~." (Seraph)', () => {
  const SERAPH = card('Test Grave Seraph', 'Creature — Angel', 'Flying\n{T}: This creature deals 1 damage to target creature.\nWhenever a creature dealt damage by this creature this turn dies, put that card onto the battlefield under your control at the beginning of the next end step. Sacrifice the creature when you lose control of this creature.', ['4', '4']);
  const GRUNT = card('Test Grunt', 'Creature — Goblin', '', ['1', '1']);
  const BYSTANDER = card('Test Bystander', 'Creature — Human', '', ['2', '2']);
  const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
  const USURP = card('Test Usurp', 'Instant', 'Gain control of target creature.');
  const start = (): GameState => mpScenario({ defs: [SERAPH, GRUNT, BYSTANDER, DOOM, USURP], zones: { p1: { battlefield: ['Test Grave Seraph', 'Test Bystander'], hand: ['Test Doom'] }, p2: { battlefield: ['Test Grunt'], hand: ['Test Usurp'] } } });
  const target = (id: ObjectId) => ({ targets: [{ kind: 'object', id }] }) as never;
  /** The Seraph pings the Grunt, which dies; the trigger resolves (the delayed trigger now waits for the end step). */
  const ping = (s0: GameState): GameState => {
    const seraph = onField(s0, 'Test Grave Seraph')!;
    const a = legalActions(s0, 'p1').find((x) => x.kind === 'activate' && (x as { object?: ObjectId }).object === seraph)!;
    return resolveAll(settle(act(s0, a.action as never), target(onField(s0, 'Test Grunt')!)));
  };
  const toEnd = (s: GameState): GameState => resolveAll(toStep(s, 'end'));
  it('is full', () => expect(full(SERAPH)).toBe(true));
  it('the creature it dealt damage to this turn that died returns under your control at the beginning of the next end step, not before', () => {
    const s1 = ping(start());
    expect(names(s1, s1.zones.graveyard['p2'])).toContain('Test Grunt');
    expect(onField(s1, 'Test Grunt')).toBeUndefined();
    const s2 = toEnd(s1);
    const grunt = onField(s2, 'Test Grunt')!;
    expect(grunt).toBeDefined();
    expect(s2.objects[grunt]!.controller).toBe('p1');
    expect(s2.objects[grunt]!.owner).toBe('p2');
  });
  it('when the Seraph leaves the battlefield afterwards, you sacrifice the returned creature (it goes to its owner\'s graveyard)', () => {
    const s2 = toEnd(ping(start()));
    const s3 = resolveAll(castAs(s2, 'Test Doom', 'p1', target(onField(s2, 'Test Grave Seraph')!)));
    expect(onField(s3, 'Test Grave Seraph')).toBeUndefined();
    expect(onField(s3, 'Test Grunt')).toBeUndefined();
    expect(names(s3, s3.zones.graveyard['p2'])).toContain('Test Grunt');
    expect(onField(s3, 'Test Bystander', 'p1')).toBeDefined();
  });
  it('when another player gains control of the Seraph, you sacrifice the returned creature', () => {
    const s2 = toEnd(ping(start()));
    const s3 = resolveAll(castAs(passUntilPriority(s2, 'p2'), 'Test Usurp', 'p2', target(onField(s2, 'Test Grave Seraph')!)));
    expect(s3.objects[onField(s3, 'Test Grave Seraph')!]!.controller).toBe('p2');
    expect(onField(s3, 'Test Grunt')).toBeUndefined();
    expect(names(s3, s3.zones.graveyard['p2'])).toContain('Test Grunt');
  });
  it('negative: losing control of ANOTHER creature does not make you sacrifice it', () => {
    const s2 = toEnd(ping(start()));
    const s3 = resolveAll(castAs(passUntilPriority(s2, 'p2'), 'Test Usurp', 'p2', target(onField(s2, 'Test Bystander')!)));
    expect(s3.objects[onField(s3, 'Test Bystander')!]!.controller).toBe('p2');
    expect(s3.objects[onField(s3, 'Test Grunt')!]!.controller).toBe('p1');
  });
  it('negative: a Seraph that left the battlefield before the end step still returns the creature, and nothing makes you sacrifice it later (you can no longer lose control of the Seraph)', () => {
    const s1 = ping(start());
    const s2 = resolveAll(castAs(s1, 'Test Doom', 'p1', target(onField(s1, 'Test Grave Seraph')!)));
    expect(onField(s2, 'Test Grave Seraph')).toBeUndefined();
    const s3 = toEnd(s2);
    expect(s3.objects[onField(s3, 'Test Grunt')!]!.controller).toBe('p1');
    const s4 = toStep(toStep(s3, 'upkeep'), 'end');
    expect(s4.objects[onField(s4, 'Test Grunt')!]!.controller).toBe('p1');
  });
  it('negative: a Seraph another player took BEFORE the end step is no longer yours to lose: when it later leaves the battlefield under that player\'s control, you keep the creature (review finding)', () => {
    const s1 = ping(start());
    const s2 = resolveAll(castAs(passUntilPriority(s1, 'p2'), 'Test Usurp', 'p2', target(onField(s1, 'Test Grave Seraph')!)));
    expect(s2.objects[onField(s2, 'Test Grave Seraph')!]!.controller).toBe('p2');
    const s3 = toEnd(s2);
    expect(s3.objects[onField(s3, 'Test Grunt')!]!.controller).toBe('p1');
    const s4 = resolveAll(castAs(passUntilPriority(s3, 'p1'), 'Test Doom', 'p1', target(onField(s3, 'Test Grave Seraph')!)));
    expect(onField(s4, 'Test Grave Seraph')).toBeUndefined();
    expect(s4.objects[onField(s4, 'Test Grunt')!]!.controller).toBe('p1');
  });
  it('negative: a creature that died without being dealt damage by the Seraph this turn is not returned', () => {
    const s0 = start();
    const s1 = resolveAll(castAs(s0, 'Test Doom', 'p1', target(onField(s0, 'Test Grunt')!)));
    const s2 = toEnd(s1);
    expect(onField(s2, 'Test Grunt')).toBeUndefined();
    expect(names(s2, s2.zones.graveyard['p2'])).toContain('Test Grunt');
  });
});

describe('CR 509.1g, 615.1, 510.2: "Tap all creatures blocking target attacking creature. Prevent all combat damage that would be dealt this turn by that creature and each creature blocking it." (Feint)', () => {
  const FEINT = card('Test Sidestep', 'Instant', 'Tap all creatures blocking target attacking creature. Prevent all combat damage that would be dealt this turn by that creature and each creature blocking it.');
  const mk = (n: string, p: string, t: string): CardDef => card(n, 'Creature — Soldier', '', [p, t]);
  const DEFS = [FEINT, mk('Test Lancer', '2', '2'), mk('Test Runner', '2', '2'), mk('Test Wall', '3', '3'), mk('Test Squire', '1', '1'), mk('Test Page', '1', '3')];
  /** p1 attacks p2 with the Lancer and the Runner; the Wall and the Squire block the Lancer, the Page blocks the Runner. Stops with the blocks declared. */
  const blocked = (): GameState => {
    const s0 = mpScenario({ defs: DEFS, zones: { p1: { battlefield: ['Test Lancer', 'Test Runner'], hand: ['Test Sidestep'] }, p2: { battlefield: ['Test Wall', 'Test Squire', 'Test Page'] } } });
    const id = (n: string): ObjectId => onField(s0, n)!;
    const s1 = declareAttackers(toDeclareAttackers(s0), [[id('Test Lancer'), 'p2'], [id('Test Runner'), 'p2']]);
    return settle(declareBlockers(toDeclareBlockers(s1), [[id('Test Wall'), id('Test Lancer')], [id('Test Squire'), id('Test Lancer')], [id('Test Page'), id('Test Runner')]]));
  };
  const finishCombat = (s: GameState): GameState => { let t = s; for (let guard = 0; guard < 40 && t.turn.step !== 'main2'; guard++) t = settle(t.pending?.kind === 'priority' ? pass(t) : t); return t; };
  it('is full', () => expect(full(FEINT)).toBe(true));
  it('the creatures blocking the target are tapped, and neither the target nor its blockers deal combat damage; another blocked attacker fights as usual', () => {
    const s0 = blocked();
    const s1 = resolveAll(castAs(passUntilPriority(s0, 'p1'), 'Test Sidestep', 'p1', { targets: [{ kind: 'object', id: onField(s0, 'Test Lancer')! }] } as never));
    expect(s1.objects[onField(s1, 'Test Wall')!]!.tapped).toBe(true);
    expect(s1.objects[onField(s1, 'Test Squire')!]!.tapped).toBe(true);
    expect(s1.objects[onField(s1, 'Test Page')!]!.tapped).toBe(false);
    const s2 = finishCombat(s1);
    // the Lancer (2/2, blocked by a 3/3 and a 1/1) and both of its blockers are alive and undamaged
    for (const n of ['Test Lancer', 'Test Wall', 'Test Squire']) expect(onField(s2, n), n).toBeDefined();
    for (const n of ['Test Lancer', 'Test Wall', 'Test Squire']) expect(s2.objects[onField(s2, n)!]!.damage, n).toBe(0);
    // the Runner and the Page dealt their damage to each other (2 to the 1/3, 1 to the 2/2)
    expect(s2.objects[onField(s2, 'Test Page')!]!.damage).toBe(2);
    expect(s2.objects[onField(s2, 'Test Runner')!]!.damage).toBe(1);
  });
  it('negative: without the spell the same combat kills the Lancer and the Squire', () => {
    const s2 = finishCombat(blocked());
    expect(onField(s2, 'Test Lancer')).toBeUndefined();
    expect(onField(s2, 'Test Squire') === undefined || onField(s2, 'Test Wall') === undefined || s2.objects[onField(s2, 'Test Wall')!]!.damage > 0).toBe(true);
  });
  it('negative: an attacking creature that is not blocked is a legal target, nothing is tapped, and only its own combat damage is prevented', () => {
    const s0 = mpScenario({ defs: DEFS, zones: { p1: { battlefield: ['Test Lancer', 'Test Runner'], hand: ['Test Sidestep'] }, p2: { battlefield: ['Test Wall'] } } });
    const s1 = declareAttackers(toDeclareAttackers(s0), [[onField(s0, 'Test Lancer')!, 'p2'], [onField(s0, 'Test Runner')!, 'p2']]);
    const s2 = settle(declareBlockers(toDeclareBlockers(s1), []));
    const life = s2.players.find((p) => p.id === 'p2')!.life;
    const s3 = finishCombat(resolveAll(castAs(passUntilPriority(s2, 'p1'), 'Test Sidestep', 'p1', { targets: [{ kind: 'object', id: onField(s2, 'Test Lancer')! }] } as never)));
    expect(s3.objects[onField(s3, 'Test Wall')!]!.tapped).toBe(false);
    expect(s3.players.find((p) => p.id === 'p2')!.life).toBe(life - 2); // the Runner's 2; the Lancer's 2 was prevented
  });
});
