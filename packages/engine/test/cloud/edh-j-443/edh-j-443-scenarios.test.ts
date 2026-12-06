/**
 * edh-j-443: "If a cycling ability of another nonland card would cause you to draw a card, instead exile cards from the top of your library until you exile a card that shares a card
 * type with the cycled card. You may cast that card without paying its mana cost. Then put the exiled cards that weren't cast this way on the bottom of your library in a random order."
 * (Unpredictable Cyclone), played with synthetic cards (invented names, design 6.10). CR 614.1a, 702.29a, 701.20a, 118.9 (cites from memory, unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, pass, scenario, zoneNames } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const CYCLONE = card('Test Cyclone', 'Enchantment', "If a cycling ability of another nonland card would cause you to draw a card, instead exile cards from the top of your library until you exile a card that shares a card type with the cycled card. You may cast that card without paying its mana cost. Then put the exiled cards that weren't cast this way on the bottom of your library in a random order.");
const CYCLER = card('Test Cycler', 'Creature — Ooze', 'Cycling {0}', ['1', '1']);
const ARTIFACT_CYCLER = card('Test Artifact Cycler', 'Artifact', 'Cycling {0}');
const LAND_CYCLER = card('Test Land Cycler', 'Land', 'Cycling {0}');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 2 damage to any target.');
const TRINKET = card('Test Trinket', 'Artifact', '');
const defs = [CYCLONE, CYCLER, ARTIFACT_CYCLER, LAND_CYCLER, BEAR, ZAP, TRINKET];

/** p1 cycles `cycler`; `cast` answers the free-cast question. Library (top first): Zap, Trinket, Bear, then filler. */
function cycle(cyclone: boolean, cycler: string, cast: boolean): GameState {
  const s0 = scenario([], { defs, p1: { hand: [cycler], battlefield: cyclone ? ['Test Cyclone'] : [], library: ['Test Zap', 'Test Trinket', 'Test Bear'] }, p2: {} });
  let s = act(s0, { type: 'activate', player: 'p1', source: find(s0, cycler, 'hand'), ability: 'k:0:0:0' });
  for (let i = 0; i < 14 && (s.zones.stack.length > 0 || (s.pending != null && s.pending.kind !== 'priority')); i++) {
    const k = s.pending?.kind;
    if (k === 'yesNo') s = answer(s, { kind: 'yesNo', yes: cast });
    else if (k === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
    else s = pass(s);
  }
  return s;
}
const bottom = (s: GameState, n: number): string[] => zoneNames(s, 'library', 'p1').slice(-n);

describe('Unpredictable Cyclone: cycling draws nothing, it exiles until a card of the cycled type', () => {
  it('the card is automated', () => expect(CYCLONE.automation.level, JSON.stringify(CYCLONE.automation)).toBe('full'));
  it('without it, cycling draws the top card (control)', () => {
    const s = cycle(false, 'Test Cycler', true);
    expect(zoneNames(s, 'hand', 'p1')).toEqual(['Test Zap']);
    expect(zoneNames(s, 'graveyard', 'p1')).toContain('Test Cycler');
  });
  it('cycling a creature: the creature card is cast free, the exiled cards that were not cast go to the bottom, and no card is drawn (CR 614.1a, 702.29a)', () => {
    const s = cycle(true, 'Test Cycler', true);
    expect(zoneNames(s, 'hand', 'p1')).toEqual([]);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Bear')).toBe(true);
    expect(bottom(s, 2).sort()).toEqual(['Test Trinket', 'Test Zap']);
    expect(zoneNames(s, 'graveyard', 'p1')).toContain('Test Cycler');
  });
  it('declining the free cast puts the creature card on the bottom with the rest', () => {
    const s = cycle(true, 'Test Cycler', false);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Bear')).toBe(false);
    expect(bottom(s, 3).sort()).toEqual(['Test Bear', 'Test Trinket', 'Test Zap']);
    expect(zoneNames(s, 'hand', 'p1')).toEqual([]);
  });
  it('the type is the cycled card\'s: cycling an artifact stops at the artifact (the Zap is not cast, the creature is never reached)', () => {
    const s = cycle(true, 'Test Artifact Cycler', true);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Trinket')).toBe(true);
    expect(zoneNames(s, 'library', 'p1')[0]).toBe('Test Bear');
    expect(bottom(s, 1)).toEqual(['Test Zap']);
    expect(zoneNames(s, 'hand', 'p1')).toEqual([]);
  });
  it('a land is not "another nonland card": cycling it draws normally', () => {
    const s = cycle(true, 'Test Land Cycler', true);
    expect(zoneNames(s, 'hand', 'p1')).toEqual(['Test Zap']);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Trinket')).toBe(false);
  });
});
