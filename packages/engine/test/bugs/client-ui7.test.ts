/** Reconfigure (CR 702.151a): its two activated abilities read apart, so the attach and the unattach buttons are not the same words. */
import { describe, expect, it } from 'vitest';
import { legalActions } from '../../src/index';
import { find, scenario } from '../m3/scenario';
import { tweak } from '../m4/helpers';

describe('reconfigure: attach and unattach are labelled apart', () => {
  it('an attached Lion Sash offers "attach to another target creature you control" and "unattach"', () => {
    let s = scenario(['Lion Sash', 'Grizzly Bears', 'Plains'], { p1: { battlefield: ['Lion Sash', 'Grizzly Bears', 'Plains', 'Plains', 'Plains', 'Plains'] } });
    const sash = find(s, 'Lion Sash', 'battlefield');
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    const labels = () => legalActions(s, 'p1').filter((a) => a.label.startsWith('Lion Sash: Reconfigure')).map((a) => a.label);
    // unattached: only the attach half (the unattach half is "Activate only if attached", CR 702.151a)
    expect(labels().some((l) => /attach to another target creature you control/.test(l))).toBe(true);
    expect(labels().some((l) => /: unattach$/.test(l))).toBe(false);
    s = tweak(s, (t) => {
      t.objects[sash]!.attachedTo = bears;
    });
    const both = labels();
    expect(both.some((l) => /attach to another target creature you control/.test(l))).toBe(true);
    expect(both.some((l) => /: unattach$/.test(l))).toBe(true);
    expect(new Set(both).size).toBe(both.length);
  });

  it('an alternative reconfigure cost keeps one clean label: no period before the colon', async () => {
    const { keywordRegistry } = await import('../../src/keywords/registry');
    const abilities = keywordRegistry.expand({ kind: 'keyword', keyword: 'reconfigure', text: 'Reconfigure—Pay {2} or {E}{E}{E}.', cost: { mana: [] } } as never, { granted: false, faceName: 'Test Ripper', types: ['Artifact', 'Creature'] } as never);
    const texts = (abilities as { text?: string }[]).map((a) => a.text);
    expect(texts).toContain('Reconfigure—Pay {2} or {E}{E}{E}: attach to another target creature you control');
    expect(texts).toContain('Reconfigure—Pay {2} or {E}{E}{E}: unattach');
  });
});
