/**
 * Commander group F, part 4, round edh-f-64 (2026-11-10): the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the card's wording, design 6.10), three-player games, with its negative cases. CR cites from memory (unverified and no network in this session); Scryfall
 * rulings could not be fetched.
 *
 *   CR 113.6, 601.2f, 115.1   "As long as ~ is on the stack, spells that target it cost {2} more to cast."   (Kaervek's Torch)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const handSize = (s: GameState, p: PlayerId): number => (s.zones.hand[p] ?? []).length;
const inZone = (s: GameState, zone: 'hand' | 'graveyard', p: PlayerId, name: string): boolean => (s.zones[zone][p] ?? []).some((id) => s.defs[s.objects[id]!.defId]!.name === name);

interface Picks { targets?: TargetChoice[]; yes?: boolean[]; objects?: ObjectId[] }
/** Answer the decisions in front of us until a player has priority; `yes` answers the yes/no questions in the order they are asked (then yes). What was asked is logged in `asked`. */
function settle(s0: GameState, p: Picks = {}, asked: string[] = []): GameState {
  let s = s0;
  const yes = [...(p.yes ?? [])];
  for (let guard = 0; s.pending && guard < 40; guard++) {
    const d = s.pending;
    if (d.kind === 'priority' || d.kind === 'declareAttackers' || d.kind === 'declareBlockers') break;
    asked.push(`${d.kind}:${d.player}`);
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: p.targets ?? [] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: yes.length > 0 ? yes.shift()! : true });
    else if (d.kind === 'chooseObjects') { asked.push(`options:${[...d.options].sort().join(',')}`); s = answer(s, { kind: 'chooseObjects', ids: p.objects ?? d.options.slice(0, d.min) }); }
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
    else break;
  }
  return s;
}
function resolveAll(s0: GameState, p: Picks = {}, asked: string[] = []): GameState {
  let s = settle(s0, p, asked);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 40; guard++) s = settle(pass(s), p, asked);
  return s;
}
const castNow = (s: GameState, name: string, p: Picks = {}, asked: string[] = []): GameState => resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), p, asked);
import { legalActions } from '../../../src/index';

const TORCH = card('Test Torch', 'Sorcery', 'As long as ~ is on the stack, spells that target it cost {2} more to cast.\n~ deals 2 damage to any target.');
const NOTE = card('Test Note', 'Instant', 'You gain 1 life.');
const DENY = card('Test Deny', 'Instant', 'Counter target spell.', { cost: '{U}' });
const ISLE = card('Test Isle', 'Land — Island', '{T}: Add {U}.');
const player = (id: PlayerId): TargetChoice => ({ kind: 'player', id });

describe('CR 113.6, 601.2f: "As long as ~ is on the stack, spells that target it cost {2} more to cast."', () => {
  /** p1 has cast `first` (the Torch at p3, or the Note); p2, with `isles` Islands and a counterspell, has priority. */
  const start = (first: 'Test Torch' | 'Test Note', isles: number): GameState => {
    const s0 = mpScenario({ players: 3, defs: [TORCH, NOTE, DENY, ISLE], zones: { p1: { hand: ['Test Torch', 'Test Note'] }, p2: { hand: ['Test Deny'], battlefield: Array.from({ length: isles }, () => 'Test Isle') }, p3: {} } });
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, first, 'hand', 'p1') }), { targets: [player('p3')] });
    expect(s.zones.stack.length).toBe(1);
    s = pass(s);
    expect(s.pending?.kind === 'priority' && s.pending.player).toBe('p2');
    return s;
  };
  const deny = (s: GameState) => legalActions(s, 'p2').find((a) => a.kind === 'cast');
  it('is automated', () => expect(full(TORCH)).toBe(true));
  /** p2 casts the counterspell at the one spell on the stack; the payment asked. */
  const asked = (s0: GameState): { s: GameState; costText: string; autoPayable: boolean } => {
    const s = answer(act(s0, deny(s0)!.action as never), { kind: 'chooseTargets', targets: [obj(s0.zones.stack[0]!)] });
    expect(s.pending?.kind).toBe('payCost');
    const d = s.pending as { costText: string; autoPayable: boolean };
    return { s, costText: d.costText, autoPayable: d.autoPayable };
  };
  it('a spell that targets it on the stack costs {2} more: {2}{U} is asked, one land cannot pay it, three lands pay it and all three are tapped', () => {
    const one = asked(start('Test Torch', 1));
    expect([one.costText, one.autoPayable]).toEqual(['{2}{U}', false]);
    expect(() => answer(one.s, { kind: 'payCost', auto: true })).toThrow();
    const s0 = start('Test Torch', 3);
    const three = asked(s0);
    expect([three.costText, three.autoPayable]).toEqual(['{2}{U}', true]);
    const s = resolveAll(three.s);
    expect(on(s, 'Test Isle', 'p2').every((id) => s.objects[id]!.tapped)).toBe(true);
    expect(inZone(s, 'graveyard', 'p1', 'Test Torch')).toBe(true);
    expect(life(s, 'p3')).toBe(life(s0, 'p3'));
  });
  it('a spell that targets another spell costs its own cost (the negative case): {U} is asked and one land counters the Note', () => {
    const s0 = start('Test Note', 1);
    const one = asked(s0);
    expect([one.costText, one.autoPayable]).toEqual(['{U}', true]);
    const s = resolveAll(one.s);
    expect(inZone(s, 'graveyard', 'p1', 'Test Note')).toBe(true);
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
  });
  it('once it has left the stack nothing costs more: the same counterspell on a later spell costs {U}', () => {
    const s0 = mpScenario({ players: 3, defs: [TORCH, NOTE, DENY, ISLE], zones: { p1: { hand: ['Test Torch', 'Test Note'] }, p2: { hand: ['Test Deny'], battlefield: ['Test Isle'] }, p3: {} } });
    let s = castNow(s0, 'Test Torch', { targets: [player('p3')] });
    expect(life(s, 'p3')).toBe(life(s0, 'p3') - 2);
    s = pass(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Note', 'hand', 'p1') })));
    expect(asked(s).costText).toBe('{U}');
  });
});
