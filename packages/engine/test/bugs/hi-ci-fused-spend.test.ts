/**
 * A fused split spell has the combined characteristics of both halves (CR 702.102c, 709.4d): Wear // Tear cast fused is red and white, a multicolored spell, so
 * mana that can be spent only on multicolored spells (Pillar of the Paruns) pays for it, as the cast is planned before the spell is on the stack (CR 601.2a, 106.6).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef } from '../../src/index';
import { act, answer, find, labels, passBoth, scenario } from '../m3/scenario';
import { advanceTo } from '../m5/helpers';

const pillar = compileCard({ oracle_id: '677b8ce7-f922-4ee3-b311-f199da9b352b', name: 'Pillar of the Paruns', layout: 'normal', mana_cost: '', cmc: 0, type_line: 'Land',
  oracle_text: '{T}: Add one mana of any color. Spend this mana only to cast a multicolored spell.', colors: [], color_identity: [], keywords: [], produced_mana: ['B', 'G', 'R', 'U', 'W'] } as never) as CardDef;

describe('restricted mana reads a fused split spell as both halves', () => {
  it('three Pillars of the Paruns cast Wear // Tear fused, and neither half alone', () => {
    const s = scenario(['Wear // Tear', 'Sol Ring', 'Mana Reflection'], { defs: [pillar],
      p1: { hand: ['Wear // Tear'], battlefield: ['Pillar of the Paruns', 'Pillar of the Paruns', 'Pillar of the Paruns'] }, p2: { battlefield: ['Sol Ring', 'Mana Reflection'] } });
    const labels = legalActions(s, 'p1').map((a) => a.label);
    expect(labels).toContain('Cast Wear // Tear (fused)');
    expect(labels.filter((l) => /^Cast (Wear|Tear)\b(?! \/\/)/.test(l))).toEqual([]);
  });

  it('Throne of Eldraine (red) does not offer Wear // Tear fused (a multicolored spell, not a monocolored red one)', () => {
    let s = scenario(['Throne of Eldraine', 'Wear // Tear', 'Mountain', 'Plains', 'Sol Ring', 'Mana Reflection'], {
      p1: { hand: ['Throne of Eldraine', 'Wear // Tear'], battlefield: [...Array(5).fill('Mountain'), 'Plains'] }, p2: { battlefield: ['Sol Ring', 'Mana Reflection'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Throne of Eldraine', 'hand') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = passBoth(s);
    for (let i = 0; i < 4 && s.pending && s.pending.kind !== 'priority'; i++) s = answer(s, { kind: 'chooseColor', color: 'R' });
    s = advanceTo(s, 3, 'main1');
    // the Mountains tapped: Throne's red mana and the Plains are left; Throne's mana pays only for monocolored red spells (the Wear half), not the fused spell
    for (const id of s.zones.battlefield) if (s.defs[s.objects[id]!.defId]!.name === 'Mountain') s = { ...s, objects: { ...s.objects, [id]: { ...s.objects[id]!, tapped: true } } };
    const l = labels(s, 'p1');
    expect(l).toContain('Cast Wear');
    expect(l).not.toContain('Cast Wear // Tear (fused)');
  });
});
