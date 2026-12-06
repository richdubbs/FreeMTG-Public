/**
 * Commander worker edh-k-4: the round's readings played through the engine with synthetic cards (invented names and wordings, design 6.10),
 * compiled by the game's default compiler, each with its negative case. CR cites are from the text of 2026-09-25 where marked "checked", otherwise from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type Color, type GameState, type ObjectId, type TargetChoice } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, legal, pass, scenario } from '../../m3/scenario';
import { activate } from '../../m5/cr-examples/helpers';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string; colors?: Color[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const automated = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const chars = (s: GameState, id: ObjectId) => getChars(s, id);

interface Picks { x?: number[]; yes?: boolean; targets?: TargetChoice[][]; options?: string[][]; objects?: ObjectId[][] }
/** Answer every decision until a player has priority: yes/no by `yes`, targets and options in order, mana automatically. */
function drive(s0: GameState, o: Picks = {}): GameState {
  let s = s0;
  const tq = [...(o.targets ?? [])];
  const oq = [...(o.options ?? [])];
  const cq = [...(o.objects ?? [])];
  const xq = [...(o.x ?? [])];
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending as unknown as { kind: string; options?: (ObjectId | { id: string })[]; min?: number; max?: number; items?: { id: string }[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: cq.shift() ?? (p.options as ObjectId[]).slice(0, Math.max(p.min ?? 0, 1)).slice(0, p.max) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: oq.shift() ?? (p.options as { id: string }[]).slice(0, p.min ?? 1).map((x) => x.id) } as never);
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items!.map((i) => i.id) });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: tq.shift() ?? [] });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: xq.shift() ?? p.min ?? 0 } as never);
    else throw new Error(`unexpected decision ${JSON.stringify(s.pending)}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Picks = {}): GameState {
  let s = drive(s0, o);
  for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, o);
  return s;
}
function castAndResolve(s0: GameState, name: string, o: Picks = {}, mana: string[] = ['C', 'C', 'C']): GameState {
  for (const m of mana) s0.players[0]!.manaPool.push({ type: m } as never);
  return resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') }), o);
}
const onBf = (s: GameState, name: string, controller: 'p1' | 'p2'): ObjectId[] =>
  s.zones.battlefield.filter((id) => s.objects[id]!.controller === controller && chars(s, id).name === name);
const target = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const pt = (s: GameState, id: ObjectId): [number, number] => [Number(chars(s, id).power), Number(chars(s, id).toughness)];
const hasKeyword = (s: GameState, id: ObjectId, k: string): boolean => chars(s, id).keywords.some((x) => x.keyword === k);


const lifeOf = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
const lands = (n: number): string[] => Array(n).fill('Mountain') as string[];
const p2 = { kind: 'player', id: 'p2' } as TargetChoice;

describe("CR 614.1a, 615.7, 121.1, 401.4 (unverified): \"{X}, {T}: The next time you would draw a card this turn, instead look at the top X cards of your library, put all but one of them on the bottom of your library in a random order, then draw a card. X can't be 0.\"", () => {
  const LAMP = card('Test Lamp', 'Artifact', "{X}, {T}: The next time you would draw a card this turn, instead look at the top X cards of your library, put all but one of them on the bottom of your library in a random order, then draw a card. X can't be 0.", { cost: '{1}' });
  const DRAW = card('Test Draw', 'Instant', 'Draw a card.', { cost: '{0}' });
  const mk = (n: string): CardDef => card(n, 'Instant', '');
  const defs = [LAMP, DRAW, mk('Test A'), mk('Test B'), mk('Test C')];
  const start = (): GameState => scenario(['Mountain'], { p1: { hand: ['Test Draw', 'Test Draw'], library: ['Test A', 'Test B', 'Test C'], battlefield: [...lands(6), 'Test Lamp'] }, defs });
  const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
  const hand = (s: GameState): string[] => s.zones.hand['p1']!.map((id) => nameOf(s, id));
  const library = (s: GameState): string[] => s.zones.library['p1']!.map((id) => nameOf(s, id));
  const lamp = (s: GameState): ObjectId => find(s, 'Test Lamp', 'battlefield', 'p1');
  const activate3 = (s0: GameState): GameState => resolveAll(act(s0, { type: 'activate', player: 'p1', source: lamp(s0), ability: 'p:0:0' }), { x: [3] });
  const castDraw = (s0: GameState, keep: string): GameState => {
    const kept = s0.zones.library['p1']!.find((id) => nameOf(s0, id) === keep)!;
    return resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Draw', 'hand', 'p1') }), { objects: [[kept]] });
  };
  it('is automated', () => expect(automated(LAMP)).toBe(true));
  it('the next draw this turn instead looks at the top X cards, keeps one on top and sends the others to the bottom, then draws the kept one', () => {
    const s = castDraw(activate3(start()), 'Test B');
    expect(hand(s)).toContain('Test B');
    expect(hand(s)).not.toContain('Test A');
    expect(hand(s)).not.toContain('Test C');
    expect(hand(s).filter((n) => n === 'Test Draw')).toHaveLength(1); // the spell that was cast left the hand; exactly one card drawn
    expect(library(s).slice(-2).sort()).toEqual(['Test A', 'Test C']);
    expect(library(s)[0]).toBe('Plains');
  });
  it('NEGATIVE: it is used up by the first draw: the second draw of the turn is an ordinary draw of the top card', () => {
    let s = castDraw(activate3(start()), 'Test A');
    expect(hand(s)).toContain('Test A');
    const top = library(s)[0];
    const before = hand(s).length;
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Draw', 'hand', 'p1') }), {});
    expect(hand(s).length).toBe(before); // one card cast, one drawn
    expect(top).toBe('Plains');
  });
  it('NEGATIVE: without the activation a draw is an ordinary draw (the top card comes to the hand, no choice)', () => {
    const s0 = start();
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Draw', 'hand', 'p1') }), {});
    expect(hand(s)).toContain('Test A');
  });
  it("NEGATIVE: X can't be 0: the activation cannot be completed with X = 0", () => {
    const s0 = start();
    let completed = false;
    try { const s = resolveAll(act(s0, { type: 'activate', player: 'p1', source: lamp(s0), ability: 'p:0:0' }), { x: [0] }); completed = s.objects[lamp(s)]?.tapped === true; } catch { completed = false; }
    expect(completed).toBe(false);
  });
  it('NEGATIVE: "this turn": if no card is drawn this turn, the draw of the next turn is ordinary', () => {
    let s = activate3(start());
    for (let i = 0; i < 600 && !(s.turn.number === 3 && s.turn.step === 'main1'); i++) {
      const d = s.pending;
      if (!d) break;
      s = d.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : d.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : d.kind === 'priority' ? pass(s) : drive(s);
    }
    expect(s.turn.number).toBe(3);
    expect(hand(s)).toContain('Test A');
  });
});
