/**
 * edh-j-345 (Commander replacement worker 345): the round's readings played through the engine with synthetic cards (invented names; the wordings are Worms of the Earth's), compiled by the
 * default compiler. CR cites from memory, unverified.
 *
 *   CR 614.17d, 305.1, 101.2   "Lands can't enter the battlefield." (Worms of the Earth)
 *   CR 608.2d, 101.4, 120.3, 701.21a   "Any player may sacrifice two lands of their choice or have this spell deal 5 damage to that player. If a player does either, ..." (Worms of the Earth, the
 *                                      upkeep trigger's body)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const noManual = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

type Pick = 'first' | 'second' | 'none';
interface Offers { options: PlayerId[]; yesNo: PlayerId[] }

/** Resolve everything; `picks` says what each player takes of the two options (or a yes/no offer when only one can be done). */
function run(s0: GameState, picks: Partial<Record<PlayerId, Pick>>, seen: Offers = { options: [], yesNo: [] }): GameState {
  let s = s0;
  for (let guard = 0; guard < 120; guard++) {
    const p = s.pending;
    if (p === undefined || p === null) break;
    if (p.kind === 'priority') {
      if (s.zones.stack.length === 0) break;
      s = pass(s);
    } else if (p.kind === 'yesNo') { seen.yesNo.push(p.player); s = answer(s, { kind: 'yesNo', yes: (picks[p.player] ?? 'none') !== 'none' }); }
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, Math.max(p.min, 1)) });
    else if (p.kind === 'chooseOption') {
      seen.options.push(p.player);
      const want = picks[p.player] ?? 'none';
      s = answer(s, { kind: 'chooseOption', ids: want === 'none' ? [] : [want] });
    } else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const cast = (s: GameState, name: string, player: PlayerId, picks: Partial<Record<PlayerId, Pick>>, seen?: Offers): GameState => run(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never), picks, seen);
const lands = (s: GameState, p: PlayerId): number => s.zones.battlefield.filter((id: ObjectId) => s.objects[id]!.controller === p && s.objects[id]!.defId === 'Test Grove').length;
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;

const GROVE = card('Test Grove', 'Land', '{T}: Add {G}.');
const WORMSONG = card('Test Wormsong', 'Sorcery', 'Any player may sacrifice two lands of their choice or have this spell deal 5 damage to that player. If a player does either, you gain 3 life.');
const SOWER = card('Test Sower', 'Sorcery', 'You may put a land card from your hand onto the battlefield.');
const BLIGHT = card('Test Blight', 'Enchantment', 'Lands can\'t enter the battlefield.');

describe('the readings are automated', () => {
  it('every synthetic card plays fully', () => {
    for (const d of [WORMSONG, SOWER, BLIGHT]) expect(noManual(d), d.name).toBe(true);
  });
  it('every real card plays fully', async () => {
    const { compiledDefs } = await import('../../fixtures');
    for (const d of compiledDefs(['Worms of the Earth'])) expect(noManual(d), d.name).toBe(true);
  });
});

describe('CR 608.2d, 101.4: "any player may sacrifice two lands of their choice or have ~ deal 5 damage to that player. If a player does either, ..."', () => {
  const start = (p2 = 3, p3 = 3) => mpScenario({ players: 3, defs: [WORMSONG, GROVE], zones: { p1: { hand: ['Test Wormsong'] }, p2: { battlefield: Array.from({ length: p2 }, () => 'Test Grove') }, p3: { battlefield: Array.from({ length: p3 }, () => 'Test Grove') } } });
  it('the first player who takes the sacrifice loses two lands, the effect happens, and the next player is not asked', () => {
    const seen: Offers = { options: [], yesNo: [] };
    const s = cast(start(), 'Test Wormsong', 'p1', { p2: 'first' }, seen);
    expect(lands(s, 'p2')).toBe(1);
    expect(life(s, 'p2')).toBe(20);
    expect(life(s, 'p1')).toBe(23);
    expect(seen.yesNo).toEqual(['p1']); // p1 controls no land: only the damage can be taken
    expect(seen.options).toEqual(['p2']); // p3 is never asked
  });
  it('the second option: the player is dealt 5 damage by the spell and keeps their lands; the effect happens', () => {
    const s = cast(start(), 'Test Wormsong', 'p1', { p1: 'none', p2: 'second' });
    expect(lands(s, 'p2')).toBe(3);
    expect(life(s, 'p2')).toBe(15);
    expect(life(s, 'p1')).toBe(23);
  });
  it('the asking goes in turn order and ends at the first player who takes either: p1 declines, p2 declines, p3 takes the damage', () => {
    const s = cast(start(), 'Test Wormsong', 'p1', { p1: 'none', p2: 'none', p3: 'second' });
    expect(life(s, 'p3')).toBe(15);
    expect(life(s, 'p2')).toBe(20);
    expect(life(s, 'p1')).toBe(23);
  });
  it('negative: when everyone takes neither, nothing is sacrificed, nobody is dealt damage and the effect does not happen', () => {
    const s = cast(start(), 'Test Wormsong', 'p1', {});
    expect(lands(s, 'p2')).toBe(3);
    expect(lands(s, 'p3')).toBe(3);
    expect(life(s, 'p2')).toBe(20);
    expect(life(s, 'p3')).toBe(20);
    expect(life(s, 'p1')).toBe(20);
  });
  it('negative: a player with only one land cannot take the sacrifice (CR 118.3): the offer is a plain yes or no for the damage', () => {
    const seen: Offers = { options: [], yesNo: [] };
    const s = cast(start(1, 3), 'Test Wormsong', 'p1', { p1: 'none', p2: 'first' }, seen);
    expect(seen.yesNo).toContain('p2');
    expect(seen.options).not.toContain('p2');
    expect(lands(s, 'p2')).toBe(1);
    expect(life(s, 'p2')).toBe(15); // a yes can only be the damage
    expect(life(s, 'p1')).toBe(23);
  });
});

describe('CR 614.17d, 305.1, 101.2: "Lands can\'t enter the battlefield."', () => {
  const start = (withBlight: boolean) => mpScenario({ players: 3, defs: [SOWER, BLIGHT, GROVE], zones: { p1: { hand: ['Test Sower', 'Test Grove'], ...(withBlight ? { battlefield: ['Test Blight'] } : {}) } } });
  it('without it a land card put onto the battlefield by a spell enters', () => {
    const s = cast(start(false), 'Test Sower', 'p1', { p1: 'first' });
    expect(lands(s, 'p1')).toBe(1);
  });
  it('with it the land stays where it was (it can\'t enter, whoever puts it there)', () => {
    const s = cast(start(true), 'Test Sower', 'p1', { p1: 'first' });
    expect(lands(s, 'p1')).toBe(0);
    expect(s.zones.hand.p1!.some((id: ObjectId) => s.objects[id]!.defId === 'Test Grove')).toBe(true);
  });
  it('negative: a creature is not stopped', () => {
    const bear = card('Test Bruin', 'Creature — Bear', '', { pt: ['2', '2'] });
    const caster = card('Test Summoner', 'Sorcery', 'You may put a creature card from your hand onto the battlefield.');
    const s = cast(mpScenario({ players: 3, defs: [bear, caster, BLIGHT], zones: { p1: { hand: ['Test Summoner', 'Test Bruin'], battlefield: ['Test Blight'] } } }), 'Test Summoner', 'p1', { p1: 'first' });
    expect(s.zones.battlefield.some((id: ObjectId) => s.objects[id]!.defId === 'Test Bruin')).toBe(true);
  });
});
