/**
 * Round edh-j-360 (code edhj360): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 701.20a, 608.2c, 401.4, 110.2a   "Sacrifice any number of lands. Reveal the top X cards of your library, where X is the number of lands sacrificed this way. Choose any number
 *                                        of artifact and/or land cards revealed this way. Put all nonland cards chosen this way onto the battlefield, then put all land cards chosen
 *                                        this way onto the battlefield tapped, then put the rest on the bottom of your library in a random order." (Hew the Entwood)
 *   CR 602.2, 611.2a                    "Until end of turn, target creature you control gains \"{0}: ...\" Only you may activate this ability." (Martyrdom)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { answer, legal, passBoth, scenario } from '../../m3/scenario';
import { card, cast, find, full, obj, resolveAll } from '../r4-cost/support';

const HEW = card('Test Entwood Rite', 'Sorcery', 'Sacrifice any number of lands. Reveal the top X cards of your library, where X is the number of lands sacrificed this way. Choose any number of artifact and/or land cards revealed this way. Put all nonland cards chosen this way onto the battlefield, then put all land cards chosen this way onto the battlefield tapped, then put the rest on the bottom of your library in a random order.');
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const GEM = card('Test Bright Gem', 'Artifact', '');
const GLADE = card('Test Quiet Glade', 'Land', '');
const SPARE = card('Test Spare Card', 'Instant', 'You gain 1 life.', '{0}');
const SHIELD = card('Test Shield Prayer', 'Instant', 'Until end of turn, target creature you control gains "{0}: You gain 1 life." Only you may activate this ability.');
const DEFS = [HEW, BEAR, GEM, GLADE, SPARE, SHIELD];
const names = (s: GameState, ids: string[]): string[] => ids.map((id) => s.objects[id]!.defId);
const lib = (s: GameState): string[] => names(s, s.zones.library.p1!);
const bf = (s: GameState, name: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === 'p1');
const TOP = ['Test Plain Bear', 'Test Bright Gem', 'Test Quiet Glade', 'Test Plain Bear'];

describe('CR 701.20a, 608.2c, 401.4: Hew the Entwood, the spell', () => {
  it('is automated', () => expect(full(HEW), JSON.stringify(HEW.automation)).toBe(true));
  const board = (): GameState => scenario([], { defs: DEFS, p1: { hand: ['Test Entwood Rite'], battlefield: ['Test Quiet Glade', 'Test Quiet Glade', 'Test Quiet Glade', 'Test Quiet Glade'], library: [...TOP, 'Test Spare Card', 'Test Spare Card'] } });
  const play = (pick: (top: string[]) => string[], lands = 4): GameState => {
    const s0 = board();
    const glades = s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === 'Test Quiet Glade').slice(0, lands);
    const top = s0.zones.library.p1!.slice(0, lands);
    return resolveAll(cast(s0, 'Test Entwood Rite'), { objects: [glades, pick(top)] });
  };
  const chosenKinds = (top: string[]): string[] => top.filter((id) => ['Test Bright Gem', 'Test Quiet Glade'].includes(board().objects[id]?.defId ?? ''));
  it('sacrificing four lands reveals four cards: the artifact enters untapped, the land enters tapped, the creature goes to the bottom of the library', () => {
    const s = play(chosenKinds);
    expect(bf(s, 'Test Bright Gem').length).toBe(1);
    expect(s.objects[bf(s, 'Test Bright Gem')[0]!]!.tapped).toBe(false);
    expect(bf(s, 'Test Quiet Glade').length).toBe(1);
    expect(s.objects[bf(s, 'Test Quiet Glade')[0]!]!.tapped).toBe(true);
    expect(lib(s).slice(-2)).toEqual(['Test Plain Bear', 'Test Plain Bear']);
    expect(lib(s).slice(0, 2)).toEqual(['Test Spare Card', 'Test Spare Card']);
  });
  it('negative: choosing none puts every revealed card on the bottom and nothing onto the battlefield; the sacrificed lands are gone', () => {
    const s = play(() => []);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1')).toEqual([]);
    expect(lib(s).slice(-4).sort()).toEqual(['Test Bright Gem', 'Test Plain Bear', 'Test Plain Bear', 'Test Quiet Glade']);
  });
  it('negative: a creature card is not a card to choose; only the revealed artifact and land cards are offered', () => {
    const s0 = board();
    const glades = s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === 'Test Quiet Glade');
    const top = s0.zones.library.p1!.slice(0, 4);
    let s = passBoth(cast(s0, 'Test Entwood Rite'));
    expect(s.pending?.kind).toBe('chooseObjects');
    s = answer(s, { kind: 'chooseObjects', ids: glades });
    expect(s.pending?.kind).toBe('chooseObjects');
    const options = (s.pending as unknown as { options: string[] }).options;
    expect([...options].sort()).toEqual(top.filter((id) => s0.objects[id]!.defId !== 'Test Plain Bear').sort());
  });
  it('negative: sacrificing no land reveals no card (X is 0): the library and the battlefield are as they were', () => {
    const s0 = board();
    const before = lib(s0).join(',');
    const s = play(() => [], 0);
    expect(lib(s).join(',')).toBe(before);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1').length).toBe(4);
  });
});

describe('CR 602.2, 611.2a: Martyrdom, "Only you may activate this ability" of a granted ability', () => {
  it('is automated', () => expect(full(SHIELD), JSON.stringify(SHIELD.automation)).toBe(true));
  const granted = (): GameState => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Shield Prayer'], battlefield: ['Test Plain Bear'] }, p2: { battlefield: [] } });
    const bear = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === 'Test Plain Bear')!;
    return resolveAll(cast(s0, 'Test Shield Prayer', { targets: [[obj(bear)]] }), {});
  };
  const grantedActs = (s: GameState, p: 'p1' | 'p2'): number => legal(s, p, 'activate').filter((a) => a.object !== undefined && s.objects[a.object]!.defId === 'Test Plain Bear').length;
  it('its caster may activate the granted ability', () => expect(grantedActs(granted(), 'p1')).toBe(1));
  it('negative: another player may not, even when they control the creature (the opponent took control of it)', () => {
    const s = granted();
    const bear = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Plain Bear')!;
    s.objects[bear]!.controller = 'p2';
    expect(grantedActs(s, 'p1')).toBe(1); // the caster still may, though they no longer control the creature
    (s.pending as { player: string }).player = 'p2'; // p2 holds priority
    expect(grantedActs(s, 'p2')).toBe(0);
  });
  it('negative: without the sentence the controller activates it and the caster may not once control changed', () => {
    const PLAIN = card('Test Plain Prayer', 'Instant', 'Until end of turn, target creature you control gains "{0}: You gain 1 life."');
    const s0 = scenario([], { defs: [...DEFS, PLAIN], p1: { hand: ['Test Plain Prayer'], battlefield: ['Test Plain Bear'] } });
    const bear = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === 'Test Plain Bear')!;
    const s = resolveAll(cast(s0, 'Test Plain Prayer', { targets: [[obj(bear)]] }), {});
    s.objects[bear]!.controller = 'p2';
    expect(grantedActs(s, 'p1')).toBe(0);
    (s.pending as { player: string }).player = 'p2'; // p2 holds priority
    expect(grantedActs(s, 'p2')).toBe(1);
  });
});
