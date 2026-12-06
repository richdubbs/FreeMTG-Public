/**
 * Bugs W3-10 and W3-11: the words of two choices. Limited Resources keeps lands, so its prompt says "lands" (CR 701.21a); a craft cost "with two that share a
 * card type" refuses a pair that shares none with a message that says so, and its prompt names the condition (CR 702.167a, 205.2a).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, legalActions } from '../../src/index';
import { act, answer, castAuto, find, scenario } from '../m3/scenario';

describe('W3-10: Limited Resources keep prompt', () => {
  it('names lands', () => {
    const lands = Array(7).fill('Plains') as string[];
    let s = scenario(['Limited Resources', 'Grizzly Bears'], { p1: { hand: ['Limited Resources'], battlefield: [...lands, 'Grizzly Bears'] }, p2: { battlefield: [...lands, 'Grizzly Bears'] } });
    s = castAuto(s, 'Limited Resources');
    for (let i = 0; i < 20 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.pending?.kind).toBe('chooseObjects');
    const d = s.pending as { prompt: string; options: string[] };
    expect(d.prompt).toContain('5 lands you control to keep (the rest of your lands are sacrificed)');
    expect(d.options.every((id) => s.objects[id]!.defId === 'Plains')).toBe(true);
  });
});

describe('W3-11: craft with two that share a card type', () => {
  const setup = () => {
    const s = scenario(['Eye of Ojer Taq // Apex Observatory', 'Grizzly Bears', 'Island'], { p1: { battlefield: ['Eye of Ojer Taq // Apex Observatory', 'Grizzly Bears', 'Grizzly Bears', 'Island', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'] } });
    const eye = find(s, 'Eye of Ojer Taq // Apex Observatory', 'battlefield', 'p1');
    const craft = legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === eye && /craft/i.test(a.label))!;
    expect(craft).toBeDefined();
    let t = act(s, craft.action);
    for (let i = 0; i < 5 && t.pending?.kind !== 'chooseObjects'; i++) {
      if (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true }); else break;
    }
    return t;
  };
  it('the prompt names the shared card type and a pair that shares none is refused with that reason', () => {
    const s = setup();
    expect(s.pending?.kind).toBe('chooseObjects');
    const d = s.pending as { id: string; prompt: string; options: string[] };
    expect(d.prompt).toMatch(/share a card type/);
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    const island = find(s, 'Island', 'battlefield', 'p1');
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseObjects', ids: [bears, island] } });
    expect(r.error?.message ?? String(r.error)).toMatch(/share a card type/);
  });
});
