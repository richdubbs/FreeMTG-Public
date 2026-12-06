/**
 * A melded planeswalker enters the battlefield with its printed loyalty (CR 306.5b; the melded permanent has only the back face's characteristics,
 * CR 712.4a, 712.8g): Urza, Lord Protector and The Mightstone and Weakstone meld into Urza, Planeswalker with 7 loyalty counters and it stays.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState } from '../../src/index';
import { find, scenario } from '../m3/scenario';
import { activate, drive, resolveTop } from '../m5/cr-examples/helpers';

const LORD = 'Urza, Lord Protector';
const STONE = 'The Mightstone and Weakstone';
const PW = 'Urza, Planeswalker';
const PARTS = [{ component: 'meld_result', name: PW, type_line: 'Legendary Planeswalker — Urza' }, { component: 'meld_part', name: STONE, type_line: 'Legendary Artifact — Powerstone' },
  { component: 'meld_part', name: LORD, type_line: 'Legendary Creature — Human Artificer' }];
const lordDef = compileCard({ oracle_id: 'df2af646-3e5b-43a3-8f3e-50565889f456', name: LORD, layout: 'meld', mana_cost: '{1}{W}{U}', cmc: 3, type_line: 'Legendary Creature — Human Artificer',
  oracle_text: 'Artifact, instant, and sorcery spells you cast cost {1} less to cast.\n{7}: If you both own and control Urza, Lord Protector and an artifact named The Mightstone and Weakstone, exile them, then meld them into Urza, Planeswalker. Activate only as a sorcery.',
  power: '2', toughness: '4', colors: ['U', 'W'], color_identity: ['U', 'W'], keywords: ['Meld'], all_parts: PARTS } as never) as CardDef;
const stoneDef = compileCard({ oracle_id: 'c396db03-bf11-4e20-b630-4f9aa8fd78da', name: STONE, layout: 'meld', mana_cost: '{5}', cmc: 5, type_line: 'Legendary Artifact — Powerstone',
  oracle_text: "When The Mightstone and Weakstone enters, choose one —\n• Draw two cards.\n• Target creature gets -5/-5 until end of turn.\n{T}: Add {C}{C}. This mana can't be spent to cast nonartifact spells.\n(Melds with Urza, Lord Protector.)",
  colors: [], color_identity: [], keywords: [], produced_mana: ['C'], all_parts: PARTS } as never) as CardDef;

describe('a melded planeswalker enters with its printed loyalty', () => {
  it('Urza, Lord Protector + The Mightstone and Weakstone: Urza, Planeswalker with 7 loyalty', () => {
    let s: GameState = scenario([PW, 'Island'], { defs: [lordDef, stoneDef], p1: { battlefield: [LORD, STONE, ...Array(7).fill('Island')] } });
    const lord = find(s, LORD, 'battlefield');
    s = activate(s, lord, [], /meld|\{7\}/i);
    s = resolveTop(drive(s));
    expect(lordDef.automation.level).toBe('full');
    const pw = s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === PW);
    expect(pw).toHaveLength(1);
    expect(s.objects[pw[0]!]!.counters.loyalty).toBe(7);
    expect(s.zones.graveyard.p1).toHaveLength(0);
  });
});
