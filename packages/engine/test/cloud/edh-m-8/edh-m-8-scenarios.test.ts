/**
 * Commander worker edh-m-8 (group E): the round's readings played through the engine with synthetic cards (invented names and wordings, design 6.10),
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




describe('CR 701.20a, 404.1, 400.7, 614.1c, 614.12 (unverified): The Fourteenth Doctor shape: reveal fourteen, the Doctors to the graveyard, the rest to the bottom; enter as a copy of one of them', () => {
  const TL = card('Test Time Lord', 'Legendary Creature — Time Lord Doctor', 'When you cast this spell, reveal the top fourteen cards of your library. Put all Doctor cards revealed this way into your graveyard and the rest on the bottom of your library in a random order.\nYou may have Test Time Lord enter as a copy of a Doctor card in your graveyard that was put there from your library this turn. If you do, it gains haste until end of turn.', { pt: ['3', '3'], cost: '{0}' });
  const DOC = card('Test Doc One', 'Creature — Doctor', 'Flying', { pt: ['5', '1'], cost: '{0}' });
  const DOC2 = card('Test Doc Two', 'Creature — Doctor', 'Reach', { pt: ['1', '5'], cost: '{0}' });
  const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{0}' });
  const defs = [TL, DOC, DOC2, BEAR];
  const names = (s: GameState, z: 'graveyard' | 'library', who: 'p1' | 'p2' = 'p1'): string[] => s.zones[z][who]!.map((id) => s.defs[s.objects[id]!.defId]!.name);
  it('is automated', () => expect(automated(TL)).toBe(true));
  it('the Doctor cards among the top fourteen go to the graveyard, the rest of the revealed cards to the bottom; a Doctor below the fourteenth card stays', () => {
    const lib = ['Test Doc One', 'Test Bear', 'Test Doc Two', ...Array(11).fill('Test Bear'), 'Test Doc Two']; // 14 revealed (two Doctors among them), a Doctor 15th
    const s0 = scenario(['Mountain'], { p1: { hand: ['Test Time Lord'], library: lib }, defs });
    const s = castAndResolve(s0, 'Test Time Lord', { objects: [[]] }, []);
    expect(names(s, 'graveyard').sort()).toEqual(['Test Doc One', 'Test Doc Two']);
    const library = names(s, 'library');
    expect(library.filter((n) => n === 'Test Doc Two')).toHaveLength(1); // the 15th card was not revealed
    expect(library).toHaveLength(lib.length + 20 - 2);
    expect(library.slice(-12).filter((n) => n === 'Test Bear')).toHaveLength(12); // the twelve revealed non-Doctors are now at the bottom
  });
  it('entering as a copy of a Doctor card put there from the library this turn: it is that card (Flying 5/1) and has haste until end of turn', () => {
    const s0 = scenario(['Mountain'], { p1: { hand: ['Test Time Lord'], library: ['Test Doc One', ...Array(5).fill('Test Bear')] }, defs });
    const s = castAndResolve(s0, 'Test Time Lord', {}, []);
    const id = s.zones.battlefield.find((x) => s.objects[x]!.controller === 'p1' && chars(s, x).name === 'Test Doc One');
    expect(id).toBeDefined();
    expect(pt(s, id!)).toEqual([5, 1]);
    expect(hasKeyword(s, id!, 'flying')).toBe(true);
    expect(hasKeyword(s, id!, 'haste')).toBe(true);
  });
  it('NEGATIVE: declining the copy, it enters as itself (3/3), without haste', () => {
    const s0 = scenario(['Mountain'], { p1: { hand: ['Test Time Lord'], library: ['Test Doc One', ...Array(5).fill('Test Bear')] }, defs });
    const s = castAndResolve(s0, 'Test Time Lord', { objects: [[]] }, []);
    const id = s.zones.battlefield.find((x) => s.objects[x]!.controller === 'p1' && chars(s, x).name === 'Test Time Lord');
    expect(id).toBeDefined();
    expect(pt(s, id!)).toEqual([3, 3]);
    expect(hasKeyword(s, id!, 'haste')).toBe(false);
  });
  it('NEGATIVE: a Doctor card that was in the graveyard already (not put there from the library this turn) is not a choice; with no other Doctor it enters as itself without haste', () => {
    const s0 = scenario(['Mountain'], { p1: { hand: ['Test Time Lord'], graveyard: ['Test Doc One'], library: Array(6).fill('Test Bear') }, defs });
    const s = castAndResolve(s0, 'Test Time Lord', {}, []);
    expect(s.zones.battlefield.some((x) => chars(s, x).name === 'Test Doc One')).toBe(false);
    const id = s.zones.battlefield.find((x) => s.objects[x]!.controller === 'p1' && chars(s, x).name === 'Test Time Lord');
    expect(id).toBeDefined();
    expect(hasKeyword(s, id!, 'haste')).toBe(false);
  });
  it('NEGATIVE: non-Doctor cards revealed are never put into the graveyard', () => {
    const s0 = scenario(['Mountain'], { p1: { hand: ['Test Time Lord'], library: Array(14).fill('Test Bear') }, defs });
    const s = castAndResolve(s0, 'Test Time Lord', { objects: [[]] }, []);
    expect(names(s, 'graveyard')).toEqual([]);
  });
});

describe('CR 701.31a, 614.1a, 614.6, 901.3 (checked): Susan Foreman shape: "If you would planeswalk, instead look at the top two cards of your planar deck, ..., then planeswalk" (no Planechase game: nothing is looked at)', () => {
  const SUSAN = card('Test Time Walker', 'Legendary Creature — Time Lord', 'If you would planeswalk, instead look at the top two cards of your planar deck, put one on the bottom of your planar deck and the other on top, then planeswalk.', { pt: ['1', '1'], cost: '{0}' });
  const WALK = card('Test Walk', 'Sorcery', 'Planeswalk.', { cost: '{0}' });
  const defs = [SUSAN, WALK];
  const logText = (s: GameState): string => JSON.stringify(s.log ?? []);
  it('is automated', () => expect(automated(SUSAN)).toBe(true));
  it('your own planeswalk is replaced (and, with no Planechase game, nothing else happens)', () => {
    const s = castAndResolve(scenario(['Mountain'], { p1: { hand: ['Test Walk'], battlefield: ['Test Time Walker'] }, defs }), 'Test Walk', {}, []);
    expect(logText(s)).toContain('would planeswalk');
    expect(s.log.filter((l) => /can't planeswalk: this is not a Planechase game/.test(l.text)).length, 'the one planeswalk that happens says why, once').toBe(1);
    expect(s.zones.stack).toEqual([]);
  });
  it('NEGATIVE: without the replacement, nothing is replaced', () => {
    const s = castAndResolve(scenario(['Mountain'], { p1: { hand: ['Test Walk'] }, defs }), 'Test Walk', {}, []);
    expect(logText(s)).not.toContain('would planeswalk');
    expect(logText(s), 'the planeswalk that did nothing says why').toContain("can't planeswalk: this is not a Planechase game");
  });
  it('NEGATIVE: an opponent\'s replacement says "you": it does not replace your planeswalk', () => {
    const s = castAndResolve(scenario(['Mountain'], { p1: { hand: ['Test Walk'] }, p2: { battlefield: ['Test Time Walker'] }, defs }), 'Test Walk', {}, []);
    expect(logText(s)).not.toContain('would planeswalk');
  });
});
