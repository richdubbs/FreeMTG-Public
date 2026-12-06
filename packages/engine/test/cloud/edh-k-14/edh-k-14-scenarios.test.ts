/**
 * Commander worker edh-k-14: the round's readings played through the engine with synthetic cards (invented names and wordings, design 6.10),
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


const lands = (n: number): string[] => Array(n).fill('Mountain') as string[];
const p2 = { kind: 'player', id: 'p2' } as TargetChoice;


const lifeOf = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
void lifeOf;

describe('CR 702.24a, 118.3, 701.12, 613.1b (unverified): "Cumulative upkeep--Gain control of a land you don\'t control." and the leave trigger', () => {
  const HERALD = card('Test Herald', 'Creature — Wizard', "Cumulative upkeep--Gain control of a land you don't control.\nWhen this creature leaves the battlefield, each player gains control of each land they own that you control.", { pt: ['2', '2'], cost: '{0}' });
  const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.', { cost: '{0}' });
  const defs = [HERALD, SMITE];
  const ctl = (s: GameState, name: string): string[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name).map((id) => s.objects[id]!.controller);
  const toNextUpkeep = (s0: GameState): GameState => {
    let s = s0;
    for (let i = 0; i < 600 && !(s.turn.number >= 3 && s.turn.activePlayer === 'p1' && s.zones.stack.length > 0); i++) {
      const d = s.pending;
      if (!d) break;
      s = d.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : d.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : d.kind === 'priority' ? pass(s) : drive(s);
    }
    return s;
  };
  const start = (theirs: string[]): GameState => scenario(['Mountain'], { p1: { hand: ['Test Smite'], battlefield: ['Test Herald'] }, p2: { battlefield: theirs }, defs });
  it('is automated', () => expect(automated(HERALD)).toBe(true));
  it('at your upkeep you pay by gaining control of an opponent\'s land; when Herald leaves, it goes back', () => {
    let s = toNextUpkeep(start(['Mountain', 'Mountain', 'Mountain']));
    expect(s.turn.number).toBe(3);
    s = resolveAll(s, { yes: true });
    expect(ctl(s, 'Mountain').filter((c) => c === 'p1')).toHaveLength(1);
    expect(find(s, 'Test Herald', 'battlefield', 'p1')).toBeDefined();
    const s2 = castAndResolve({ ...s, zones: s.zones } as GameState, 'Test Smite', { targets: [[target(find(s, 'Test Herald', 'battlefield', 'p1'))]] }, []);
    expect(ctl(s2, 'Mountain').filter((c) => c === 'p1')).toHaveLength(0);
  });
  it('the cost grows: at the second upkeep (two age counters) two more lands are gained, three in all', () => {
    let s = resolveAll(toNextUpkeep(start(['Mountain', 'Mountain', 'Mountain', 'Mountain'])), { yes: true });
    expect(ctl(s, 'Mountain').filter((c) => c === 'p1')).toHaveLength(1);
    const t0 = s.turn.number;
    for (let i = 0; i < 900 && !(s.turn.number >= t0 + 2 && s.turn.activePlayer === 'p1' && s.zones.stack.length > 0); i++) {
      const d = s.pending;
      if (!d) break;
      s = d.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : d.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : d.kind === 'priority' ? pass(s) : drive(s);
    }
    s = resolveAll(s, { yes: true });
    expect(ctl(s, 'Mountain').filter((c) => c === 'p1')).toHaveLength(3);
  });
  it("NEGATIVE: with no land you don't control the upkeep can't be paid and Herald is sacrificed", () => {
    let s = toNextUpkeep(start([]));
    s = resolveAll(s, { yes: true });
    expect(s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Herald')).toHaveLength(0);
  });
});
