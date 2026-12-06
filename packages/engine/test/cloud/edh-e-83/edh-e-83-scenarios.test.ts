/**
 * edh-e-83 (Commander group E, EDHREC top 30,000, third pass over the leftover of edh-e-67): the round's readings played through the engine with synthetic cards
 * (invented names; the wordings are the real cards'), compiled by the default compiler. Scryfall rulings fetched; CR cites checked against the
 * Comprehensive Rules text of 2026-09-25.
 *
 *   CR 101.4, 118.12, 701.21a, 608.2c   "When you cast this spell, any player may sacrifice a creature of their choice. If a player does, counter this spell." (Brain Gorgers)
 *   CR 101.4, 118.12, 701.9a            "... any player may discard three cards. If a player does, counter this spell." (Phantasmagorian)
 *   CR 118.12, 202.1, 601.2i            "Whenever a player casts a spell, any other player may pay that spell's mana cost. If a player does, counter the spell." (Ice Cave)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
const noManual = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

/** Resolve everything; `yes` says which players take an offered choice; the offers each player saw are recorded. */
function run(s0: GameState, yes: PlayerId[], offers: PlayerId[] = []): GameState {
  let s = s0;
  for (let guard = 0; guard < 120; guard++) {
    const p = s.pending;
    if (p === undefined || p === null) break;
    if (p.kind === 'priority') {
      if (s.zones.stack.length === 0) break;
      s = pass(s);
    } else if (p.kind === 'yesNo') { offers.push(p.player); s = answer(s, { kind: 'yesNo', yes: yes.includes(p.player) }); }
    else if ((p.kind as string) === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 3 } as never);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const cast = (s: GameState, name: string, player: PlayerId, yes: PlayerId[], offers: PlayerId[] = []): GameState =>
  run(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never), yes, offers);
const where = (s: GameState, name: string): string => {
  const id = Object.keys(s.objects).find((x) => s.objects[x]!.defId === name);
  if (id === undefined) return 'gone';
  for (const z of ['battlefield', 'graveyard', 'stack', 'hand', 'exile'] as const) {
    const zone = s.zones[z] as unknown;
    const list = Array.isArray(zone) ? (zone as ObjectId[]) : Object.values(zone as Record<string, ObjectId[]>).flat();
    if (list.includes(id)) return z;
  }
  return 'other';
};
const count = (s: GameState, p: PlayerId, z: 'battlefield' | 'hand' | 'graveyard'): number => (z === 'battlefield' ? s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).length : s.zones[z][p]!.length);

const GORGERS = card('Test Gorgers', 'Creature — Zombie', 'When you cast this spell, any player may sacrifice a creature of their choice. If a player does, counter this spell.', { pt: ['5', '5'] });
const PHANTOM = card('Test Phantom', 'Creature — Illusion', 'When you cast this spell, any player may discard three cards. If a player does, counter this spell.', { pt: ['6', '6'] });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const CAVE = card('Test Cave', 'Enchantment', "Whenever a player casts a spell, any other player may pay that spell's mana cost. If a player does, counter the spell.");
const CHARM = card('Test Charm', 'Sorcery', 'You gain 1 life.', { cost: '{1}' });
const FREE = card('Test Free', 'Sorcery', 'You gain 1 life.');

describe('the cards are automated', () => {
  it('every real card plays fully', async () => {
    const { compiledDefs } = await import('../../fixtures');
    for (const d of compiledDefs(['Brain Gorgers', 'Phantasmagorian', 'Ice Cave'])) expect(noManual(d), d.name).toBe(true);
    for (const d of [GORGERS, PHANTOM, CAVE]) expect(noManual(d), d.name).toBe(true);
  });
});

describe('CR 101.4, 118.12, 701.21a: "any player may sacrifice a creature of their choice. If a player does, counter this spell."', () => {
  const start = (p3: string[] = ['Test Bear']) => mpScenario({ players: 3, defs: [GORGERS, BEAR], zones: { p1: { hand: ['Test Gorgers'] }, p2: { battlefield: ['Test Bear'] }, p3: { battlefield: p3 } } });
  it('an opponent sacrifices a creature: the spell is countered and goes to its owner\'s graveyard; the others are still offered the choice (ruling 2007-02-01)', () => {
    const offers: PlayerId[] = [];
    const s = cast(start(), 'Test Gorgers', 'p1', ['p2'], offers);
    expect(where(s, 'Test Gorgers')).toBe('graveyard');
    expect(count(s, 'p2', 'battlefield')).toBe(0);
    expect(offers).toContain('p3');
  });
  it('negative: everyone declines: the spell resolves', () => {
    const s = cast(start(), 'Test Gorgers', 'p1', []);
    expect(where(s, 'Test Gorgers')).toBe('battlefield');
    expect(count(s, 'p2', 'battlefield')).toBe(1);
  });
  it('negative: a player with no creature is not offered it (CR 118.3)', () => {
    const offers: PlayerId[] = [];
    cast(start([]), 'Test Gorgers', 'p1', [], offers);
    expect(offers).not.toContain('p3');
  });
});

describe('CR 101.4, 118.12, 701.9a: "any player may discard three cards. If a player does, counter this spell."', () => {
  const start = (n: number) => mpScenario({ players: 3, defs: [PHANTOM, BEAR], zones: { p1: { hand: ['Test Phantom'] }, p2: { hand: Array.from({ length: n }, () => 'Test Bear') }, p3: {} } });
  it('an opponent with three cards discards them: countered', () => {
    const s = cast(start(3), 'Test Phantom', 'p1', ['p2']);
    expect(where(s, 'Test Phantom')).toBe('graveyard');
    expect(count(s, 'p2', 'hand')).toBe(0);
  });
  it('negative: with only two cards the player cannot take the option (ruling 2013-07-01)', () => {
    const offers: PlayerId[] = [];
    const s = cast(start(2), 'Test Phantom', 'p1', ['p2'], offers);
    expect(offers).not.toContain('p2');
    expect(where(s, 'Test Phantom')).toBe('battlefield');
    expect(count(s, 'p2', 'hand')).toBe(2);
  });
});

describe("CR 118.12, 202.1: \"any other player may pay that spell's mana cost. If a player does, counter the spell.\"", () => {
  const start = () => mpScenario({ players: 3, defs: [CAVE, CHARM, FREE], zones: { p1: { hand: ['Test Charm', 'Test Free'], battlefield: ['Plains'] }, p2: { battlefield: ['Test Cave', 'Plains'] }, p3: {} } });
  it('another player pays the spell\'s mana cost: it is countered', () => {
    const s = cast(start(), 'Test Charm', 'p1', ['p2']);
    expect(where(s, 'Test Charm')).toBe('graveyard');
  });
  it('negative: the caster is never offered it, and when the others decline the spell resolves', () => {
    const offers: PlayerId[] = [];
    const s = cast(start(), 'Test Charm', 'p1', [], offers);
    expect(offers).not.toContain('p1');
    expect(where(s, 'Test Charm')).toBe('graveyard');
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(21);
  });
  it('negative: a player who cannot pay is not countering (no lands: the spell resolves)', () => {
    const s0 = mpScenario({ players: 3, defs: [CAVE, CHARM], zones: { p1: { hand: ['Test Charm'], battlefield: ['Plains'] }, p2: { battlefield: ['Test Cave'] }, p3: {} } });
    const s = cast(s0, 'Test Charm', 'p1', ['p2']);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(21);
  });
  it('a spell with a mana cost of {0}: the cost is zero and is paid for nothing (CR 118.5, 202.1, 118.12): countered', () => {
    const s = cast(start(), 'Test Free', 'p1', ['p2']);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(20);
  });
  const XSPELL = card('Test Xspell', 'Sorcery', 'You gain X life.', { cost: '{X}{W}' });
  const startX = (lands: number) => mpScenario({ players: 3, defs: [CAVE, XSPELL], zones: { p1: { hand: ['Test Xspell'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Test Cave', ...Array<string>(lands).fill('Plains')] }, p3: {} } });
  const castX = (s0: GameState, offers: PlayerId[] = []): GameState => {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Xspell', 'hand', 'p1'), x: 3 } as never);
    s = run(s, ['p2'], offers);
    return s;
  };
  it('an X spell costs its announced X for the payer (CR 107.3h): X = 3 {X}{W} needs four mana, and p2 with four lands pays it: countered', () => {
    const s = castX(startX(4));
    expect(where(s, 'Test Xspell')).toBe('graveyard');
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(20);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && s.objects[id]!.tapped).length).toBe(4);
  });
  it('negative: an X spell with X = 3 cannot be paid for {W} alone (CR 107.3h): p2 with one land is not offered it, and the spell resolves', () => {
    const offers: PlayerId[] = [];
    const s = castX(startX(1), offers);
    expect(offers).not.toContain('p2');
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(23);
  });
  it('negative: "If a player does, that player draws a card" is not the counter reading (the player is who paid)', () => {
    const d = card('Test Cave 2', 'Enchantment', "Whenever a player casts a spell, any other player may pay that spell's mana cost. If a player does, that player draws a card.");
    expect(noManual(d)).toBe(false);
  });
});
