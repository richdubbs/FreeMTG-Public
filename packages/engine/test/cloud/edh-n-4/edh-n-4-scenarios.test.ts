/**
 * edh-n-4 (group E, part N=4): the two readings of the round played through the engine with synthetic cards (invented names, the printed wordings, design 6.10) compiled by the game's
 * default compiler, in four-player games, with the negative cases. CR cites are from memory (unverified).
 *   CR 602.2b, 601.2f, 118.8, 605.1a   Brutal Suppression: "Activated abilities of nontoken Rebels cost an additional "Sacrifice a land" to activate."
 *   CR 614.12a, 119.4, 107.1b, 607.2d  Nameless Race: "As this creature enters, pay any amount of life. The amount you pay can't be more than the total number of white nontoken permanents your
 *                                      opponents control plus the total number of white cards in their graveyards. ~'s power and toughness are each equal to the life paid as it entered."
 */
import { describe, expect, it } from 'vitest';
import { applyAction, getChars, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer, find, mpScenario, pass } from '../../m12/rules/helpers';
import { full } from '../r3-cost/support';
import { castWith, synthetic } from '../../m6/costs/support';

const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const lands = (s: GameState, p: PlayerId): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.objects[id]!.defId === 'Mountain').length;

describe('CR 602.2b, 601.2f, 118.8: "Activated abilities of nontoken Rebels cost an additional "Sacrifice a land" to activate."', () => {
  const SUPPRESSION = synthetic('Test Suppression', 'Enchantment', '{R}', 'Activated abilities of nontoken Rebels cost an additional "Sacrifice a land" to activate.');
  const REBEL = synthetic('Test Rebel', 'Creature — Rebel', '{W}', '{T}: You gain 2 life.', { power: '1', toughness: '1' });
  const ELF = synthetic('Test Elf', 'Creature — Elf', '{G}', '{T}: You gain 2 life.', { power: '1', toughness: '1' });
  const BOSS = synthetic('Test Boss', 'Creature — Rebel', '{W}', '{0}: You gain 2 life.', { power: '1', toughness: '1' });
  const SCOUT = synthetic('Test Scout', 'Creature — Rebel', '{W}', '{T}: Add {W}.', { power: '1', toughness: '1' });
  const MAKER = synthetic('Test Maker', 'Creature — Human', '{W}', '{0}, {T}: Create a 1/1 white Rebel creature token with "{0}: You gain 2 life."', { power: '1', toughness: '1' });
  const MOUNTAIN = synthetic('Mountain', 'Basic Land — Mountain', '', '{T}: Add {R}.');
  const defs = [SUPPRESSION, BOSS, REBEL, ELF, SCOUT, MAKER, MOUNTAIN];
  const start = (p1: string[], p2: string[] = ['Test Suppression']): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: p1 }, p2: { battlefield: p2 } } });
  const activate = (s0: GameState, name: string, who: PlayerId = 'p1'): GameState => {
    let s = act(s0, { type: 'activate', player: who, source: find(s0, name, 'battlefield', who), ability: 'p:0:0' } as never);
    for (let i = 0; i < 40 && s.pending && s.pending.kind !== 'priority'; i++) {
      const p = s.pending as unknown as { kind: string; options: ObjectId[]; min: number };
      s = p.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : p.kind === 'chooseObjects' ? answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) }) : (() => { throw new Error(`unexpected ${p.kind}`); })();
    }
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = pass(s);
    return s;
  };
  it('is full', () => expect(full(SUPPRESSION)).toBe(true));
  it("a Rebel's ability costs an additional land sacrifice: the land is sacrificed and the life gained", () => {
    const s = activate(start(['Test Rebel', 'Mountain']), 'Test Rebel');
    expect(life(s, 'p1')).toBe(22);
    expect(lands(s, 'p1')).toBe(0);
  });
  it("an opponent of the Enchantment's controller pays it too: their Rebel's ability costs the sacrifice (any player, CR 602.2b)", () => {
    const s = activate(pass(start(['Test Suppression'], ['Test Boss', 'Mountain'])), 'Test Boss', 'p2');
    expect(life(s, 'p2')).toBe(22);
    expect(lands(s, 'p2')).toBe(0);
  });
  it('a mana ability is an activated ability too (CR 605.1a): the Rebel scout needs a land to sacrifice', () => {
    const s0 = start(['Test Scout']);
    expect(applyAction(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Scout', 'battlefield', 'p1'), ability: 'p:0:0' } as never).error).toBeTruthy();
    const s = activate(start(['Test Scout', 'Mountain']), 'Test Scout');
    expect(lands(s, 'p1')).toBe(0);
  });
  it('without a land to sacrifice a Rebel cannot use its ability', () => {
    const s0 = start(['Test Rebel']);
    expect(applyAction(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Rebel', 'battlefield', 'p1'), ability: 'p:0:0' } as never).error).toBeTruthy();
  });
  it('a creature that is not a Rebel pays nothing extra', () => {
    const s = activate(start(['Test Elf', 'Mountain']), 'Test Elf');
    expect(life(s, 'p1')).toBe(22);
    expect(lands(s, 'p1')).toBe(1);
  });
  it('without the Enchantment a Rebel pays nothing extra', () => {
    const s = activate(start(['Test Rebel', 'Mountain'], []), 'Test Rebel');
    expect(life(s, 'p1')).toBe(22);
    expect(lands(s, 'p1')).toBe(1);
  });
  it('a Rebel token is not a nontoken Rebel: its ability costs nothing extra', () => {
    const s = activate(start(['Test Maker', 'Mountain']), 'Test Maker');
    const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token' && getChars(s, id).subtypes.includes('Rebel'));
    expect(token).toBeTruthy();
    let t = act(s, { type: 'activate', player: 'p1', source: token!, ability: 'p:0:0' } as never);
    for (let i = 0; i < 20 && (t.pending?.kind === 'payCost' || t.zones.stack.length > 0); i++) t = t.pending?.kind === 'payCost' ? answer(t, { kind: 'payCost', auto: true }) : pass(t);
    expect(life(t, 'p1')).toBe(22); // the token's ability was paid without a sacrifice
    expect(lands(t, 'p1')).toBe(1);
  });
});

describe('CR 614.12a, 119.4, 107.1b: "As this creature enters, pay any amount of life. The amount you pay can\'t be more than ..." (Nameless Race)', () => {
  const RACE = synthetic('Test Race', 'Creature', '{0}', 'As this creature enters, pay any amount of life. The amount you pay can\'t be more than the total number of white nontoken permanents your opponents control plus the total number of white cards in their graveyards.\nTest Race\'s power and toughness are each equal to the life paid as it entered.', { power: '*', toughness: '*' });
  const WHITE = synthetic('Test White', 'Creature — Soldier', '{W}', '', { power: '1', toughness: '1', colors: ['W'] });
  const BLACK = synthetic('Test Black', 'Creature — Zombie', '{B}', '', { power: '1', toughness: '1', colors: ['B'] });
  const SPELL = synthetic('Test Spell', 'Sorcery', '{W}', '', { colors: ['W'] });
  const defs = [RACE, WHITE, BLACK, SPELL];
  const board = (z: Partial<Record<PlayerId, { battlefield?: string[]; graveyard?: string[] }>>): GameState => {
    const zones = { p1: { hand: ['Test Race'], ...(z.p1 ?? {}) }, ...(z.p2 ? { p2: z.p2 } : {}), ...(z.p3 ? { p3: z.p3 } : {}), ...(z.p4 ? { p4: z.p4 } : {}) };
    return mpScenario({ players: 4, defs, zones: zones as never });
  };
  /** Casts the creature and answers the life payment with `n` (the range offered is recorded; no prompt when none is made). */
  const enter = (s0: GameState, n: number, seen: { min: number; max: number }[] = []): GameState => {
    let s = castWith(s0, 'Test Race');
    for (let i = 0; i < 60; i++) {
      const p = s.pending as unknown as { kind: string; min: number; max: number } | null;
      if (p?.kind === 'chooseNumber') { seen.push({ min: p.min, max: p.max }); s = answer(s, { kind: 'chooseNumber', n } as DecisionAnswer); continue; }
      if (p?.kind === 'priority' && s.zones.stack.length === 0) break;
      s = pass(s);
    }
    return s;
  };
  const race = (s: GameState): ObjectId | undefined => s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Race');
  it('is full', () => expect(full(RACE)).toBe(true));
  it('the most it may pay is the white nontoken permanents of every opponent plus the white cards in every opponent\'s graveyard (here 2 + 1 + 1 = 4); paying 3 makes it a 3/3', () => {
    const seen: { min: number; max: number }[] = [];
    const s = enter(board({ p2: { battlefield: ['Test White', 'Test White'] }, p3: { graveyard: ['Test Spell'] }, p4: { battlefield: ['Test White'] } }), 3, seen);
    expect(seen).toEqual([{ min: 0, max: 4 }]);
    expect(life(s, 'p1')).toBe(17);
    const id = race(s)!;
    expect(id).toBeTruthy();
    expect(Number(getChars(s, id).power)).toBe(3);
    expect(Number(getChars(s, id).toughness)).toBe(3);
  });
  it('what does not count: your own white permanents, black permanents, white cards in your own graveyard', () => {
    const seen: { min: number; max: number }[] = [];
    enter(board({ p1: { battlefield: ['Test White'], graveyard: ['Test Spell'] }, p2: { battlefield: ['Test Black'] } }), 0, seen);
    expect(seen).toEqual([]); // nothing to pay: the maximum is 0, no prompt
  });
  it('with a maximum of 0 it enters as a 0/0 and is put into its owner\'s graveyard', () => {
    const s = enter(board({ p2: { battlefield: ['Test Black'] } }), 0);
    expect(race(s)).toBeUndefined();
    expect(life(s, 'p1')).toBe(20);
  });
  it('the maximum is clamped to the life total as well (a player at 2 life with 4 available is offered 0 to 2)', () => {
    const seen: { min: number; max: number }[] = [];
    const s0 = board({ p2: { battlefield: ['Test White', 'Test White', 'Test White', 'Test White'] } });
    const s1 = { ...s0, players: s0.players.map((p) => (p.id === 'p1' ? { ...p, life: 2 } : p)) };
    enter(s1, 1, seen);
    expect(seen).toEqual([{ min: 0, max: 2 }]);
  });
  it('a white token an opponent controls is not counted', () => {
    const MAKER = synthetic('Test Tokens', 'Creature — Human', '{0}', '{0}: Create a 1/1 white Soldier creature token.', { power: '1', toughness: '1' });
    const s0 = pass(mpScenario({ players: 4, defs: [...defs, MAKER], zones: { p1: { hand: ['Test Race'] }, p2: { battlefield: ['Test Tokens'] } } }));
    let s = act(s0, { type: 'activate', player: 'p2', source: find(s0, 'Test Tokens', 'battlefield', 'p2'), ability: 'p:0:0' } as never);
    for (let i = 0; i < 20 && (s.pending?.kind === 'payCost' || s.zones.stack.length > 0); i++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.kind === 'token')).toBe(true);
    const seen: { min: number; max: number }[] = [];
    enter(s, 0, seen);
    expect(seen).toEqual([]);
  });
});

describe('CR 205.3i, 305.6, 608.2d-e, 400.3: "Each player chooses a land they control of each basic land type. Return those lands to their owners\' hands." (Planar Overlay)', () => {
  const OVERLAY = synthetic('Test Overlay', 'Sorcery', '{0}', "Each player chooses a land they control of each basic land type. Return those lands to their owners' hands.");
  const land = (name: string, sub: string): ReturnType<typeof synthetic> => synthetic(name, `Land — ${sub}`, '', '');
  const PLAINS = land('Plains', 'Plains');
  const ISLAND = land('Island', 'Island');
  const FOREST = land('Forest', 'Forest');
  const DUAL = land('Test Dual', 'Plains Island');
  const WASTES = synthetic('Test Wastes', 'Land', '', '{T}: Add {C}.');
  const defs = [OVERLAY, PLAINS, ISLAND, FOREST, DUAL, WASTES];
  const start = (z: Partial<Record<PlayerId, string[]>>): GameState =>
    mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Overlay'], battlefield: z.p1 ?? [] }, p2: { battlefield: z.p2 ?? [] }, p3: { battlefield: z.p3 ?? [] }, p4: { battlefield: z.p4 ?? [] } } });
  const names = (s: GameState, who: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === who).map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
  const handNames = (s: GameState, who: PlayerId): string[] => (s.zones.hand[who] ?? []).map((id) => s.defs[s.objects[id]!.defId]!.name);
  /** The cards that came into `who`'s hand during the run: the hand afterwards less the hand before (multiset). */
  let before: GameState | null = null;
  const hand = (s: GameState, who: PlayerId): string[] => {
    const rest = handNames(before!, who).filter((n) => n !== 'Test Overlay');
    const out = [...handNames(s, who)];
    for (const n of rest) { const k = out.indexOf(n); if (k >= 0) out.splice(k, 1); }
    return out.sort();
  };
  /** Casts the sorcery; every choice picks the LAST offered land (so the choice is not the first listed). */
  const run = (s0: GameState, pick: 'first' | 'last' | string = 'last', asked: string[] = []): GameState => {
    before = s0;
    let s = castWith(s0, 'Test Overlay');
    for (let i = 0; i < 60; i++) {
      const p = s.pending as unknown as { kind: string; options: ObjectId[]; min: number; max: number; prompt: string } | null;
      if (p?.kind === 'chooseObjects') { asked.push(p.prompt); s = answer(s, { kind: 'chooseObjects', ids: pick === 'last' ? p.options.slice(-p.min) : pick === 'first' ? p.options.slice(0, p.min) : [p.options.find((id) => s.defs[s.objects[id]!.defId]!.name === pick) ?? p.options[0]!] } as DecisionAnswer); continue; }
      if (p?.kind === 'priority' && s.zones.stack.length === 0) break;
      s = pass(s);
    }
    return s;
  };
  it('is full', () => expect(full(OVERLAY)).toBe(true));
  it('each player returns one land of each basic land type they control: two Forests, only the chosen one returns; the other stays', () => {
    const s = run(start({ p1: ['Plains', 'Island'], p2: ['Forest', 'Forest'] }));
    expect(names(s, 'p1')).toEqual([]);
    expect(hand(s, 'p1')).toEqual(['Island', 'Plains']);
    expect(names(s, 'p2')).toEqual(['Forest']);
    expect(hand(s, 'p2')).toEqual(['Forest']);
  });
  it('the choice is asked as a return to hand, not a keep or a sacrifice (the prompt matters to a human and to the computer player)', () => {
    const asked: string[] = [];
    run(start({ p1: ['Plains', 'Plains'] }), 'last', asked);
    expect(asked.length).toBe(1);
    expect(asked[0]).toMatch(/to return to its owner's hand/);
    expect(asked[0]).not.toMatch(/keep|sacrifice/i);
  });
  it('a land of two basic land types may be chosen for both and is returned once; another land of those types stays', () => {
    const s = run(start({ p1: ['Test Dual', 'Plains', 'Island'] }), 'Test Dual');
    expect(hand(s, 'p1')).toEqual(['Test Dual']);
    expect(names(s, 'p1')).toEqual(['Island', 'Plains']);
  });
  it('a land without a basic land type is never chosen and stays; a player with no basic lands returns nothing', () => {
    const s = run(start({ p1: ['Plains', 'Test Wastes'], p3: ['Test Wastes'] }));
    expect(names(s, 'p1')).toEqual(['Test Wastes']);
    expect(hand(s, 'p1')).toEqual(['Plains']);
    expect(names(s, 'p3')).toEqual(['Test Wastes']);
    expect(hand(s, 'p3')).toEqual([]);
  });
  it('a type with only one land needs no choice (CR 608.2d): nothing is asked of a player who controls one land of each type', () => {
    const asked: string[] = [];
    const s = run(start({ p1: ['Plains', 'Island', 'Forest'], p2: ['Plains'] }), 'last', asked);
    expect(asked).toEqual([]);
    expect(hand(s, 'p1')).toEqual(['Forest', 'Island', 'Plains']);
    expect(hand(s, 'p2')).toEqual(['Plains']);
  });
});
