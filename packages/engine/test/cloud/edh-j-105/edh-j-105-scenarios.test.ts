/**
 * edh-j-105: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and wordings, design 6.10). CR cites are from
 * memory and listed as unverified in the record.
 *
 *   CR 111.1, 608.2c, 303.4f   "When ~ dies, create a 1/1 ... token, a 1/1 ... token, and a 2/4 ... token. For each of those tokens, you may put an Aura card from your hand and/or graveyard
 *                               onto the battlefield attached to it." (Liberated Livestock)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { card, cast, full, obj, resolveAll, scenario } from '../r3-cost/support';
import { find } from '../../m3/scenario';

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;
const bfNamed = (s: GameState, name: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name && (p === undefined || s.objects[id]!.controller === p));
const handOf = (s: GameState, p: PlayerId): string[] => s.zones.hand[p]!.map((id) => nameOf(s, id));
const gyOf = (s: GameState, p: PlayerId): string[] => s.zones.graveyard[p]!.map((id) => nameOf(s, id));

describe('"When ~ dies, create a Cat, a Bird and an Ox. For each of those tokens, you may put an Aura card from your hand and/or graveyard onto the battlefield attached to it." (CR 111.1, 303.4f)', () => {
  const COW = card(
    'Test Cow',
    'Creature — Ox',
    'When ~ dies, create a 1/1 white Cat creature token with lifelink, a 1/1 white Bird creature token with flying, and a 2/4 white Ox creature token. For each of those tokens, you may put an Aura card from your hand and/or graveyard onto the battlefield attached to it.',
    '{0}',
    ['1', '1'],
  );
  const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
  const BOON = card('Test Boon', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.');
  const GRACE = card('Test Grace', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +0/+1.');
  const MIRE = card('Test Mire', 'Enchantment — Aura', 'Enchant land\nEnchanted land has "{T}: Add {B}."');
  const defs = [COW, DOOM, BOON, GRACE, MIRE];
  const start = (hand: string[], graveyard: string[] = []) => {
    const s0 = scenario([], { p1: { hand: ['Test Doom', ...hand], graveyard, battlefield: ['Test Cow'] }, defs });
    return { s0, cast: (objects: ObjectId[][]) => resolveAll(cast(s0, 'Test Doom', { targets: [[obj(find(s0, 'Test Cow', 'battlefield', 'p1'))]] }), { objects }) };
  };
  it('has no manual part', () => expect(full(COW)).toBe(true));
  it('creates the three tokens and each may get one Aura, from the hand or from the graveyard, attached to that token', () => {
    const { s0, cast: run } = start(['Test Boon'], ['Test Grace']);
    const s = run([[find(s0, 'Test Boon', 'hand', 'p1')], [find(s0, 'Test Grace', 'graveyard', 'p1')], []]);
    for (const t of ['Cat Token', 'Bird Token', 'Ox Token']) expect(bfNamed(s, t, 'p1').length, t).toBe(1);
    const auras = [...bfNamed(s, 'Test Boon'), ...bfNamed(s, 'Test Grace')];
    expect(auras.length).toBe(2);
    const hosts = auras.map((a) => nameOf(s, s.objects[a]!.attachedTo as string));
    expect(hosts.sort()).toEqual(['Bird Token', 'Cat Token']);
    expect(handOf(s, 'p1')).toEqual([]);
    expect(gyOf(s, 'p1')).not.toContain('Test Grace');
    expect(gyOf(s, 'p1')).toContain('Test Cow');
  });
  it('the negative case: "you may" - choosing nothing for each token leaves the Auras where they were', () => {
    const { s0, cast: run } = start(['Test Boon'], ['Test Grace']);
    const s = run([[], [], []]);
    expect(bfNamed(s, 'Test Boon')).toEqual([]);
    expect(handOf(s, 'p1')).toEqual(['Test Boon']);
    expect(gyOf(s, 'p1')).toContain('Test Grace');
    for (const t of ['Cat Token', 'Bird Token', 'Ox Token']) expect(bfNamed(s, t, 'p1').length, t).toBe(1);
    expect(s0.zones.battlefield.length).toBeGreaterThan(0);
  });
  it('the negative case (CR 303.4f): an Aura that cannot enchant a creature (enchant land) is not put onto the battlefield', () => {
    const { s0, cast: run } = start(['Test Mire']);
    const s = run([[find(s0, 'Test Mire', 'hand', 'p1')], [], []]);
    expect(bfNamed(s, 'Test Mire')).toEqual([]);
    expect(handOf(s, 'p1')).toEqual(['Test Mire']);
  });
  it('every token gets its own choice when a replacement doubles the tokens (CR 608.2c): six tokens, six choices', () => {
    const DOUBLER = card('Test Doubler', 'Enchantment', 'If one or more tokens would be created under your control, twice that many of those tokens are created instead.');
    const auras = ['Test Boon', 'Test Grace', 'Test Boon', 'Test Grace', 'Test Boon', 'Test Grace'];
    const s0 = scenario([], { p1: { hand: ['Test Doom', ...auras], battlefield: ['Test Cow', 'Test Doubler'] }, defs: [...defs, DOUBLER] });
    const ids = s0.zones.hand.p1!.filter((id) => nameOf(s0, id) !== 'Test Doom');
    const s = resolveAll(cast(s0, 'Test Doom', { targets: [[obj(find(s0, 'Test Cow', 'battlefield', 'p1'))]] }), { objects: ids.map((id) => [id]) });
    const hosts = [...bfNamed(s, 'Test Boon'), ...bfNamed(s, 'Test Grace')].map((a) => s.objects[a]!.attachedTo);
    expect(hosts.length).toBe(6);
    expect(new Set(hosts).size).toBe(6);
  });
});
