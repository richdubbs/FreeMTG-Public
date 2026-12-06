/**
 * edh-j-177 (Commander worker 177): "can't be the target of spells that can target only Walls or of abilities that can target only Walls" played through the engine with
 * synthetic cards compiled by the game's default compiler (invented names and wordings, design 6.10). CR cites are from memory: unverified.
 *
 *   CR 115.1, 601.2c, 602.2b  the restriction is read from what the spell or ability could target by its own text, not from the target chosen
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, extra: Record<string, unknown> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...extra } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const PT = { power: '2', toughness: '2' };
const SHADOW = card('Test Shadow Wall', 'Creature — Wall', "~ can't be the target of spells that can target only Walls or of abilities that can target only Walls.", PT);
const PLAIN = card('Test Plain Wall', 'Creature — Wall', '', PT);
const BEAR = card('Test Bear', 'Creature — Bear', '', PT);
const KILL_WALL = card('Test Wall Smite', 'Instant', 'Destroy target Wall.');
const KILL_ANY = card('Test Smite', 'Instant', 'Destroy target creature.');
const KILL_MIXED = card('Test Mixed Smite', 'Instant', 'Destroy target creature.\nDestroy target Wall.');
const WALL_GUN = card('Test Wall Gun', 'Artifact', '{0}: Destroy target Wall.');
const ANY_GUN = card('Test Gun', 'Artifact', '{0}: Destroy target creature.');
const KILL_EITHER = card('Test Wall Or Elf Smite', 'Instant', 'Destroy target Wall or Elf.');
const ELF = card('Test Elf', 'Creature — Elf', '', PT);
const CHARM = card('Test Charm', 'Instant', 'Choose one —\n• Destroy target Wall.\n• You gain 2 life.');
const DEFS = [KILL_EITHER, ELF, CHARM, SHADOW, PLAIN, BEAR, KILL_WALL, KILL_ANY, KILL_MIXED, WALL_GUN, ANY_GUN];

const nm = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]?.name ?? '?';
/** The names of the objects the pending decision offers as the target (one `chooseTargets` decision). */
function offered(s: GameState): string[] {
  const d = s.pending as unknown as { kind: string; objects?: string[]; specs?: { objects?: string[] }[] };
  expect(d.kind).toBe('chooseTargets');
  return (d.objects ?? d.specs?.flatMap((x) => x.objects ?? []) ?? []).map((id) => nm(s, id)).sort();
}
const setup = (p1: { hand?: string[]; battlefield?: string[] }) => scenario([], { p1, p2: { battlefield: ['Test Shadow Wall', 'Test Plain Wall', 'Test Bear'] }, defs: DEFS });

describe('edh-j-177: the reading is automated', () => {
  it('Wall of Shadows\' sentence on a synthetic card compiles without a manual ability', () => expect(full(SHADOW)).toBe(true));
});

describe('CR 115.1, 601.2c: "can\'t be the target of spells that can target only Walls"', () => {
  it('a spell that can target only Walls cannot choose the protected Wall: it offers the other Wall', () => {
    const s = act(setup({ hand: ['Test Wall Smite'] }), { type: 'cast', player: 'p1', card: find(setup({ hand: ['Test Wall Smite'] }), 'Test Wall Smite', 'hand', 'p1') } as never);
    expect(offered(s)).toEqual(['Test Plain Wall']);
  });
  it('negative: a spell that can target any creature may choose the protected Wall (it can target things that are not Walls)', () => {
    const s0 = setup({ hand: ['Test Smite'] });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Smite', 'hand', 'p1') } as never);
    expect(offered(s)).toEqual(['Test Bear', 'Test Plain Wall', 'Test Shadow Wall']);
  });
  it('negative: a spell with a Wall-only target and another that is not Wall-only can target the protected Wall (modal or not, the spell is not Wall-only)', () => {
    const s0 = setup({ hand: ['Test Mixed Smite'] });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Mixed Smite', 'hand', 'p1') } as never);
    expect(offered(s)).toContain('Test Shadow Wall');
  });
});

describe('CR 115.1, 602.2b: "... or of abilities that can target only Walls"', () => {
  it('an activated ability that can target only Walls cannot choose the protected Wall', () => {
    const s0 = setup({ battlefield: ['Test Wall Gun'] });
    const s = act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Wall Gun', 'battlefield', 'p1'), ability: 'p:0:0' } as never);
    expect(offered(s)).toEqual(['Test Plain Wall']);
  });
  it('negative: an activated ability that can target any creature may choose the protected Wall', () => {
    const s0 = setup({ battlefield: ['Test Gun'] });
    const s = act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Gun', 'battlefield', 'p1'), ability: 'p:0:0' } as never);
    expect(offered(s)).toEqual(['Test Bear', 'Test Plain Wall', 'Test Shadow Wall']);
  });
});

describe('review fixes: "any of" lists and modes', () => {
  it('a spell that can target a Wall or an Elf can target non-Walls: the protected Wall may be chosen', () => {
    const s0 = scenario([], { p1: { hand: ['Test Wall Or Elf Smite'] }, p2: { battlefield: ['Test Shadow Wall', 'Test Elf'] }, defs: DEFS });
    expect(full(KILL_EITHER)).toBe(true);
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Wall Or Elf Smite', 'hand', 'p1') } as never);
    expect(offered(s)).toContain('Test Shadow Wall');
  });
  it('a modal spell whose chosen mode can target only Walls cannot choose the protected Wall', () => {
    const s0 = setup({ hand: ['Test Charm'] });
    expect(full(CHARM)).toBe(true);
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Charm', 'hand', 'p1') } as never);
    const d = s.pending as unknown as { kind: string; options: { id: string }[] };
    expect(d.kind).toBe('chooseOption');
    s = answer(s, { kind: 'chooseOption', ids: [d.options[0]!.id] });
    expect(offered(s)).toEqual(['Test Plain Wall']);
  });
});
