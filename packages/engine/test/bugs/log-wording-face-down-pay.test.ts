/**
 * Log wording: a face-down spell resolving has no name (CR 708.4), a line that starts with a face-down object starts with a capital, and the words of a
 * "pay N life" cost follow the verb "pays" once.
 */
import { describe, expect, it } from 'vitest';
import { castFaceDown, lands, resolveTop, scenario, synthetic, act, answer, find } from '../m6/face-down/support';
import { afterPay } from '../../src/effects/handlers/pay';
import { legalActions } from '../../src/index';
import { resolveAll } from '../m5/cr-examples/helpers';

const texts = (s: { log: { text: string }[] }) => s.log.map((l) => l.text);
const SWAT = synthetic('Test Swat', 'Instant', '{0}', 'Destroy target creature.');

describe('face-down log lines', () => {
  it('a face-down spell resolves under the words "A face-down spell", never a blank name (CR 708.4)', () => {
    let s = scenario(['Exalted Angel', 'Plains'], { p1: { hand: ['Exalted Angel'], battlefield: lands('Plains', 3) } });
    s = resolveTop(castFaceDown(s, 'Exalted Angel'));
    const line = texts(s).find((t) => t.includes('resolves and enters the battlefield'));
    expect(line).toMatch(/^A face-down spell resolves and enters the battlefield/);
  });

  it('a line that starts with a face-down object starts with a capital', () => {
    let s = scenario(['Exalted Angel', 'Plains'], { defs: [SWAT], p1: { hand: ['Exalted Angel', 'Test Swat'], battlefield: lands('Plains', 3) } });
    s = resolveTop(castFaceDown(s, 'Exalted Angel'));
    const fd = s.zones.battlefield.find((id) => s.objects[id]!.faceDown)!;
    const swat = find(s, 'Test Swat', 'hand', 'p1');
    s = act(s, legalActions(s, 'p1').find((a: any) => a.object === swat && a.kind === 'cast')!.action);
    while (s.pending!.kind !== 'priority') s = answer(s, s.pending!.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: fd }] } : { kind: 'payCost', auto: true });
    s = resolveAll(s);
    expect(texts(s).filter((t) => /face-down card/.test(t)).length).toBeGreaterThan(0);
    expect(texts(s).filter((t) => t.startsWith('a face-down'))).toEqual([]);
  });
});

describe('pay costs in the log', () => {
  const GIFT = synthetic('Test Bargain', 'Sorcery', '{0}', 'You may pay 2 life. If you do, draw a card.');
  it('"pays 2 life", not "pays Pay 2 life"', () => {
    let s = scenario(['Plains'], { defs: [GIFT], p1: { hand: ['Test Bargain'], library: ['Plains', 'Plains'] } });
    const g = find(s, 'Test Bargain', 'hand', 'p1');
    s = act(s, legalActions(s, 'p1').find((a: any) => a.object === g && a.kind === 'cast')!.action);
    s = resolveAll(s, [{ kind: 'yesNo', yes: true } as any]);
    expect(texts(s).some((t) => t.endsWith('pays 2 life.'))).toBe(true);
    expect(texts(s).join('\n')).not.toMatch(/pays? Pay/);
  });
});

describe('token copies in the log', () => {
  it('a token copy is logged once, as a copy (CR 707.2, 111.4)', () => {
    let s = scenario(["Irenicus's Vile Duplication", 'Plains', 'Island', 'Mountain', 'Swamp', 'Forest', 'Grizzly Bears'],
      { p1: { hand: ["Irenicus's Vile Duplication"], battlefield: ['Plains', 'Island', 'Mountain', 'Swamp', 'Forest', 'Grizzly Bears'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    const card = find(s, "Irenicus's Vile Duplication", 'hand', 'p1');
    s = act(s, legalActions(s, 'p1').find((a: any) => a.object === card && a.kind === 'cast')!.action);
    while (s.pending!.kind !== 'priority') s = answer(s, s.pending!.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] } : { kind: 'payCost', auto: true });
    s = resolveAll(s);
    expect(texts(s).filter((t) => t.includes('creates'))).toEqual(["Irenicus's Vile Duplication resolves: Alice creates a token that is a copy of Grizzly Bears."]);
  });
});

describe('the words after "pays"', () => {
  it('drops the printed "Pay" that starts a cost', () => {
    expect(afterPay('Pay 2 life')).toBe('2 life');
    expect(afterPay('Pay energy')).toBe('energy');
    expect(afterPay('Sacrifice a creature, Pay 2 life')).toBe('Sacrifice a creature, Pay 2 life');
    expect(afterPay('Sacrifice a creature')).toBe('Sacrifice a creature');
  });
});
