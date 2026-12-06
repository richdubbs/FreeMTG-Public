/**
 * Commander group F, round edh-f-32: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (wordings invented,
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

void compileCard; void declareAttackers; void declareBlockers; void toDeclareAttackers; void toDeclareBlockers; void plains; void toStep; void passUntilPriority; void castAs; void resolveAll; void settle; void passUntil; void target; void handOf;

describe('CR 705.1-705.2, 108.4: "{2}: ~ deals 1 damage to any target. Flip a coin. If you lose the flip, choose one of your opponents. That player gains control of ~." (Goblin Festival)', () => {
  const FEST = card('Test Revel', 'Enchantment', '{0}: Test Revel deals 1 damage to any target. Flip a coin. If you lose the flip, choose one of your opponents. That player gains control of Test Revel.');
  /** Activate it at p2 with every seed of `seeds`; returns the controllers seen and whether p1 was asked to choose an opponent on a lost flip. */
  const outcomes = (seeds: string[]) => seeds.map((seed) => {
    const s0 = mpScenario({ defs: [FEST], zones: { p1: { battlefield: ['Test Revel'] } }, seed });
    const life = s0.players.find((p) => p.id === 'p2')!.life;
    const a = activations(s0, 'p1', onField(s0, 'Test Revel')!);
    let s = act(s0, a[0]!.action as never);
    let asked: string[] = [];
    for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (d.kind === 'chooseOption') {
        const options = (d as unknown as { options: { id: string; label: string }[] }).options;
        const carol = options.find((o) => o.label === 'Carol' || o.id === 'p3');
        if (carol !== undefined) { asked = options.map((o) => o.label); expect(d.player).toBe('p1'); }
        s = answer(s, { kind: 'chooseOption', ids: [(carol ?? options[0]!).id] } as DecisionAnswer);
      } else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return { controller: s.objects[onField(s, 'Test Revel')!]!.controller, asked, dealt: life - s.players.find((p) => p.id === 'p2')!.life };
  });
  it('is full', () => expect(full(FEST)).toBe(true));
  it('the damage is always dealt; on a lost flip you choose an opponent (never yourself) and that player controls it; on a won flip you keep it', () => {
    const all = outcomes(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l']);
    expect(all.every((o) => o.dealt === 1)).toBe(true);
    const lost = all.filter((o) => o.controller !== 'p1');
    const won = all.filter((o) => o.controller === 'p1');
    expect(lost.length).toBeGreaterThan(0);
    expect(won.length).toBeGreaterThan(0);
    for (const o of lost) { expect(o.controller).toBe('p3'); expect(o.asked).not.toContain('Alice'); expect(o.asked.length).toBe(3); }
    for (const o of won) expect(o.asked).toEqual([]);
  });
});

describe('CR 701.24a, 108.3, 121.1, 608.2e: "Each player shuffles all cards from their hand and all permanents they own into their library, then draws that many cards. Each player may put any number of land cards from their hand onto the battlefield. Exile ~." (The Great Aurora)', () => {
  const AURORA = card('Test Dawn Lights', 'Sorcery', 'Each player shuffles all cards from their hand and all permanents they own into their library, then draws that many cards. Each player may put any number of land cards from their hand onto the battlefield. Exile Test Dawn Lights.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const GEM = card('Test Gem', 'Artifact', '');
  const STEAL = card('Test Theft', 'Enchantment — Aura', 'Enchant creature\nYou control enchanted creature.');
  it('is full', () => expect(full(AURORA)).toBe(true));
  it('each player draws as many cards as the hand cards and permanents THEY OWN that were shuffled in; libraries keep their size; the spell is exiled', () => {
    // p1: 1 hand card (besides the spell and the turn's Plains) + 2 permanents; p2: 2 hand cards + 1 permanent; p3: nothing; p1 controls a creature p4 owns
    const s0 = mpScenario({ defs: [AURORA, BEAR, GEM, STEAL], zones: { p1: { hand: ['Test Dawn Lights', 'Test Gem'], battlefield: ['Test Bear', 'Test Gem'] }, p2: { hand: ['Test Gem', 'Test Gem'], battlefield: ['Test Bear'] }, p4: { battlefield: ['Test Bear'] } },
      setup: (s) => { const theirs = s.zones.battlefield.find((id) => s.objects[id]!.owner === 'p4')!; s.objects[theirs]!.controller = 'p1'; } });
    const total = (s: GameState, p: string): number => s.zones.library[p]!.length + s.zones.hand[p]!.length + s.zones.battlefield.filter((id) => s.objects[id]!.owner === p).length;
    const before = Object.fromEntries(['p1', 'p2', 'p3', 'p4'].map((p) => [p, total(s0, p)]));
    const p1Hand = s0.zones.hand['p1']!.length - 1; // without the spell
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Dawn Lights', 'hand', 'p1') } as never);
    for (let guard = 0; guard < 80 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [] } as DecisionAnswer); // nobody puts lands onto the battlefield
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer);
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    expect(s.zones.battlefield.length).toBe(0);
    expect(s.zones.hand['p1']!.length).toBe(p1Hand + 2);
    expect(s.zones.hand['p2']!.length).toBe(3);
    expect(s.zones.hand['p3']!.length).toBe(0);
    expect(s.zones.hand['p4']!.length).toBe(1); // the creature p1 controlled is p4's: p4 draws for it
    for (const p of ['p2', 'p3', 'p4']) expect(total(s, p), p).toBe(before[p]);
    expect(total(s, 'p1')).toBe(before['p1']! - 1); // the spell itself is in exile
    expect(names(s, s.zones.exile)).toEqual(['Test Dawn Lights']);
  });
  it('a player may then put land cards from their new hand onto the battlefield', () => {
    const s0 = mpScenario({ defs: [AURORA, BEAR, GEM, STEAL], zones: { p1: { hand: ['Test Dawn Lights', 'Test Gem', 'Test Gem', 'Test Gem'] } } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Dawn Lights', 'hand', 'p1') } as never);
    for (let guard = 0; guard < 80 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.player === 'p1' ? (d as unknown as { options: ObjectId[] }).options : [] } as DecisionAnswer);
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer);
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    const lands = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1').map((id) => defOf(s, id));
    expect(lands.every((n) => n === 'Plains')).toBe(true);
    expect(lands.length + s.zones.hand['p1']!.length).toBe(s0.zones.hand['p1']!.length - 1);
  });
});

describe('CR 701.20a, 107.4, 701.17a, 401.4: "Reveal the top ten cards of your library. For each blue mana symbol in the mana costs of the revealed cards, target opponent mills a card. Then put the cards you revealed this way on the bottom of your library in any order." (Sanity Grinding)', () => {
  const costed = (name: string, cost: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: 'Artifact', oracle_text: '', colors: [] } as never);
  const GRIND = card('Test Mind Mill', 'Sorcery', 'Reveal the top ten cards of your library. For each blue mana symbol in the mana costs of the revealed cards, target opponent mills a card. Then put the cards you revealed this way on the bottom of your library in any order.');
  const UU = costed('Test Deep Blue', '{U}{U}');
  const U1 = costed('Test Pale Blue', '{1}{U}');
  const HY = costed('Test Half Blue', '{W/U}');
  const R = costed('Test Red', '{2}{R}');
  const grind = (top: string[]) => {
    const s0 = mpScenario({ defs: [GRIND, UU, U1, HY, R], zones: { p1: { hand: ['Test Mind Mill'], library: ['Plains', ...top] } } });
    const lib2 = s0.zones.library['p2']!.length;
    const s = run(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Mind Mill', 'hand', 'p1') } as never), { targets: [{ kind: 'player', id: 'p2' }] }).s;
    return { s, s0, milled: lib2 - s.zones.library['p2']!.length };
  };
  it('is full', () => expect(full(GRIND)).toBe(true));
  it('the opponent mills one card for each blue mana symbol among the ten revealed cards (a hybrid symbol with blue counts); the revealed cards go to the bottom of your library', () => {
    const { s, s0, milled } = grind(['Test Deep Blue', 'Test Deep Blue', 'Test Pale Blue', 'Test Half Blue', 'Test Red', 'Test Red', 'Test Red', 'Test Red', 'Test Red', 'Test Red']);
    expect(milled).toBe(6);
    expect(s.zones.graveyard['p2']!.length).toBe(6);
    expect(s.zones.library['p1']!.length).toBe(s0.zones.library['p1']!.length);
    expect(names(s, s.zones.library['p1']).slice(-10).sort()).toEqual(['Test Deep Blue', 'Test Deep Blue', 'Test Half Blue', 'Test Pale Blue', 'Test Red', 'Test Red', 'Test Red', 'Test Red', 'Test Red', 'Test Red']);
    expect(defOf(s, s.zones.library['p1']![0]!)).toBe('Plains');
  });
  it('negative: no blue mana symbol among them: nothing is milled; no other player mills', () => {
    const { s, milled } = grind(Array(10).fill('Test Red') as string[]);
    expect(milled).toBe(0);
    for (const p of ['p2', 'p3', 'p4']) expect(s.zones.graveyard[p]!.length, p).toBe(0);
  });
});
