/**
 * CR 508.1d: an attack requirement that applies to several creatures ("Other Goblin creatures you control attack each combat if able") is one requirement per
 * creature; the hint names the creature on each such line, so identical lines can be told apart.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { synthetic } from '../../../engine/test/m6/face-down/support';
import { find, findAll, renderPrompt, scenario, toDeclareAttackers } from '../prompts/harness';
import { put } from '../../../engine/test/m3/scenario';

const RABBLE = synthetic('Test Rabble Leader', 'Creature — Goblin', '{2}{R}', 'Other Goblin creatures you control attack each combat if able.', { power: '2', toughness: '2' });
const FRENZY = synthetic('Test Frenzy', 'Enchantment — Aura', '{R}', 'Enchant creature\nEnchanted creature attacks each combat if able.');

describe('CR 508.1d: a shared requirement text names its creature', () => {
  it('two Raging Goblins under Test Rabble Leader: two lines, each led by its Goblin', () => {
    const s = toDeclareAttackers(scenario(['Raging Goblin'], { defs: [RABBLE], p1: { battlefield: [{ name: 'Test Rabble Leader', since: 0 }, { name: 'Raging Goblin', since: 0 }, { name: 'Raging Goblin', since: 0 }] } }));
    expect(findAll(s, 'Raging Goblin', 'battlefield')).toHaveLength(2);
    expect(find(s, 'Test Rabble Leader', 'battlefield')).toBeTruthy();
    renderPrompt(s);
    const items = screen.getByRole('group', { name: 'Requirements' }).querySelectorAll('li');
    const texts = [...items].map((li) => li.textContent ?? '');
    expect(texts).toHaveLength(2);
    expect(texts[0]).toMatch(/^✓ Raging Goblin #1: Other Goblin creatures you control attack each combat if able/);
    expect(texts[1]).toMatch(/^✓ Raging Goblin #2: Other Goblin creatures you control attack each combat if able/);
  });


  it('the labels are the chips\' labels: three Bears, the two enchanted ones must attack, the hint names them as the chips do (with their Aura)', () => {
    let s = scenario(['Grizzly Bears'], { defs: [FRENZY], p1: { battlefield: [{ name: 'Grizzly Bears', since: 0 }, { name: 'Grizzly Bears', since: 0 }, { name: 'Grizzly Bears', since: 0 }] } });
    const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p1');
    const auras = [put(s, 'p1', 'battlefield', 'Test Frenzy'), put(s, 'p1', 'battlefield', 'Test Frenzy')];
    s.objects[auras[0]!]!.attachedTo = bears[1]!;
    s.objects[auras[1]!]!.attachedTo = bears[2]!;
    s = toDeclareAttackers(s);
    renderPrompt(s);
    const texts = [...screen.getByRole('group', { name: 'Requirements' }).querySelectorAll('li')].map((li) => li.textContent ?? '');
    expect(texts.map((x) => x.split(':')[0])).toEqual(['✓ Grizzly Bears (with Test Frenzy) #1', '✓ Grizzly Bears (with Test Frenzy) #2']);
  });
});
