/** An ability a copy effect's exception adds is the copy's own: its name in the ability names the copy (CR 707.9b, 201.5a). */
import { describe, expect, it } from 'vitest';
import { legalActions } from '../../src/index';
import { act, answer, find, passBoth, scenario } from '../m3/scenario';

const L = (n: number, name: string): string[] => Array(n).fill(name);

describe('Sakashima the Impostor copying Grizzly Bears: "{2}{U}{U}: Return Sakashima the Impostor to its owner\'s hand at the beginning of the next end step"', () => {
  it('is labelled with its name and returns it at the next end step', () => {
    let s = scenario(['Sakashima the Impostor', 'Grizzly Bears', 'Island'], { p1: { hand: ['Sakashima the Impostor'], battlefield: ['Grizzly Bears', ...L(8, 'Island')] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Sakashima the Impostor', 'hand', 'p1') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 6 && s.pending?.kind !== 'chooseObjects'; i++) s = passBoth(s);
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Grizzly Bears', 'battlefield')] });
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = passBoth(s);
    const saka = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Sakashima the Impostor')!;
    expect(saka).toBeDefined();
    const ret = legalActions(s, 'p1').find((a) => a.object === saka && /Return/.test(a.label))!;
    expect(ret.label).toBe("Sakashima the Impostor: {2}{U}{U}: Return Sakashima the Impostor to its owner's hand at the beginning of the next end step.");
    const at = s.log.length;
    s = act(s, ret.action);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    expect(s.log.slice(at).map((l) => l.text)).toContain("Alice activates Sakashima the Impostor: {2}{U}{U}: Return Sakashima the Impostor to its owner's hand at the beginning of the next end step.");
    s = passBoth(s); // the activation resolves: the delayed trigger is created
    for (let i = 0; i < 40 && s.turn.step !== 'cleanup' && s.turn.number === 1; i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else throw new Error(`unexpected ${d.kind}`);
      if (s.zones.hand.p1!.some((id) => s.objects[id]!.defId === 'Sakashima the Impostor')) break;
    }
    expect(s.turn.step).toBe('end'); // CR 603.7: at the beginning of the next end step, not earlier
    expect(s.zones.hand.p1!.some((id) => s.objects[id]!.defId === 'Sakashima the Impostor')).toBe(true);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Sakashima the Impostor')).toBe(false);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Grizzly Bears')).toBe(true); // the copied creature stays
  }, 30000);
});

describe('Necromancy: the trigger log line names the card where its text has the mark of a quoted ability\'s own name (CR 201.5a)', () => {
  it('"... put onto the battlefield with Necromancy", no "¤"', () => {
    let s = scenario(['Necromancy', 'Grizzly Bears', 'Swamp'], { p1: { hand: ['Necromancy'], graveyard: ['Grizzly Bears'], battlefield: L(3, 'Swamp') } });
    const before = s.log.length;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Necromancy', 'hand', 'p1') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = passBoth(s);
    const line = s.log.slice(before).map((l) => l.text).find((t) => /^Necromancy triggers:/.test(t));
    expect(line).toBeDefined();
    expect(line).not.toMatch(/¤/);
    expect(line).toMatch(/put onto the battlefield with Necromancy\b/);
  }, 30000);
});
