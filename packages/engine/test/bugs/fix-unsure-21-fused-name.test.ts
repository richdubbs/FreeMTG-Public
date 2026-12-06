/**
 * A fused split spell on the stack has the combined characteristics of both halves (CR 709.4d, 702.102b), its name included: the log and the questions name
 * it "Wear // Tear", not by its first half.
 */
import { describe, expect, it } from 'vitest';
import { legalActions } from '../../src/index';
import { act, answer, find, pass, passBoth, scenario } from '../m3/scenario';

describe('a fused split spell is named by both halves on the stack', () => {
  it('Wear // Tear cast fused resolves as "Wear // Tear"', () => {
    let s = scenario(['Wear // Tear', 'Mountain', 'Plains', 'Sol Ring', 'Mana Reflection'], {
      p1: { hand: ['Wear // Tear'], battlefield: ['Mountain', 'Mountain', 'Plains'] }, p2: { battlefield: ['Sol Ring', 'Mana Reflection'] } });
    const fused = legalActions(s, 'p1').find((a) => a.label === 'Cast Wear // Tear (fused)');
    expect(fused).toBeDefined();
    s = act(s, fused!.action);
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      const p = s.pending;
      if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, /artifact/.test(p.targetText) ? 'Sol Ring' : 'Mana Reflection', 'battlefield') }] });
      else break;
    }
    const before = s.log.length;
    s = passBoth(s);
    const lines = s.log.slice(before).map((l) => l.text).join('\n');
    expect(lines).toMatch(/Wear \/\/ Tear/);
    expect(lines).not.toMatch(/(^|\s)Wear (resolves|is)/m);
  });
});

describe('a countered fused split spell', () => {
  it('Hydroblast on Wear // Tear: "Wear // Tear is countered", and the priority line names both halves', () => {
    let s = scenario(['Wear // Tear', 'Mountain', 'Plains', 'Island', 'Hydroblast', 'Sol Ring', 'Mana Reflection'], {
      p1: { hand: ['Wear // Tear'], battlefield: ['Mountain', 'Mountain', 'Plains'] }, p2: { hand: ['Hydroblast'], battlefield: ['Sol Ring', 'Mana Reflection', 'Island'] } });
    s = act(s, legalActions(s, 'p1').find((a) => a.label === 'Cast Wear // Tear (fused)')!.action);
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      const p = s.pending;
      if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, /artifact/.test(p.targetText) ? 'Sol Ring' : 'Mana Reflection', 'battlefield') }] });
      else break;
    }
    const spell = s.zones.stack[s.zones.stack.length - 1]!;
    const before = s.log.length;
    s = pass(s);
    expect(JSON.stringify(s.pending)).toMatch(/respond to Wear \/\/ Tear/);
    s = act(s, legalActions(s, 'p2').find((a) => a.label === 'Cast Hydroblast')!.action);
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      const p = s.pending;
      if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: spell }] });
      else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: ['0'] });
      else break;
    }
    s = passBoth(s);
    const lines = s.log.slice(before).map((l) => l.text).join('\n');
    expect(lines).toMatch(/Wear \/\/ Tear is countered/);
  });
});
