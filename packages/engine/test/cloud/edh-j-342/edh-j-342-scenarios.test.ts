/**
 * edh-j-342 (Commander round edh-j-342): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and wordings,
 * design 6.10). Alice (p1) controls the card under test. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 701.9a, 608.2c, 707.9b, 205.1b   "Discard a card. If the discarded card was an artifact card, exile it from your graveyard. If you do, create a token that's a copy of it, except it's a 0/2 ... in addition to its other types." (Leonardo da Vinci)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type TargetChoice } from '../../../src/index';
import { act, advanceTo, answer, castAuto, find, life, pass, scenario } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const automated = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');

interface Picks { yes?: boolean; opponent?: string; targets?: TargetChoice[][] }
/** Answer every decision until a player has priority: yes/no by `yes`, an opponent by `opponent`, mana automatically. */
function drive(s0: GameState, o: Picks = {}): GameState {
  let s = s0;
  const tq = [...(o.targets ?? [])];
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending as unknown as { kind: string; options?: ObjectId[]; min?: number; max?: number; items?: { id: string }[]; players?: string[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options!.slice(0, Math.max(p.min ?? 0, 1)).slice(0, p.max) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items!.map((i) => i.id) });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: tq.shift() ?? [] });
    else if (p.kind === 'chooseOption' && o.opponent !== undefined) s = answer(s, { kind: 'chooseOption', ids: [o.opponent] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${JSON.stringify(s.pending)}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Picks = {}): GameState {
  let s = drive(s0, o);
  for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, o);
  return s;
}
const onField = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name);
const controllerOf = (s: GameState, name: string): string => s.objects[onField(s, name)[0]!]!.controller;


const MAKER = card('Test Tinker', 'Creature — Human Artificer', "{T}: Discard a card. If the discarded card was an artifact card, exile it from your graveyard. If you do, create a token that's a copy of it, except it's a 0/2 Golem artifact creature with flying in addition to its other types.", { pt: ['1', '3'] });
const GIZMO = card('Test Gizmo', 'Artifact — Equipment', '', { cost: '{1}' });
const SPARK = card('Test Spark', 'Instant', '', { cost: '{R}', colors: ['R'] });
const defs = [MAKER, GIZMO, SPARK];

describe('CR 701.9a, 608.2c, 707.9b: the discarded artifact card is exiled and copied as a 0/2 Golem artifact creature with flying', () => {
  const run = (hand: string[]): GameState => {
    const s0 = scenario(['Mountain'], { p1: { battlefield: [{ name: 'Test Tinker' }], hand }, defs });
    return resolveAll(act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Tinker', 'battlefield'), ability: 'p:0:0' }));
  };
  it('is automated', () => expect(automated(MAKER)).toBe(true));
  it('an artifact card discarded: it leaves the graveyard for exile and a token copy of it with flying and base 0/2 is made', () => {
    const s = run(['Test Gizmo']);
    expect(s.zones.exile.some((id) => s.objects[id]!.defId === 'Test Gizmo')).toBe(true);
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === 'Test Gizmo')).toBe(false);
    const tokens = s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token');
    expect(tokens.length).toBe(1);
    const c = getChars(s, tokens[0]!);
    expect(c.name).toBe('Test Gizmo');
    expect([Number(c.power), Number(c.toughness)]).toEqual([0, 2]);
    expect(c.types).toEqual(expect.arrayContaining(['Artifact', 'Creature']));
    expect(c.subtypes).toEqual(expect.arrayContaining(['Equipment', 'Golem']));
    expect(JSON.stringify(c.abilities)).toContain('flying');
  });
  it('NEGATIVE: a nonartifact card discarded stays in the graveyard and no token is made', () => {
    const s = run(['Test Spark']);
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === 'Test Spark')).toBe(true);
    expect(s.zones.exile.length).toBe(0);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token').length).toBe(0);
  });
});
