/**
 * Permanents put onto the battlefield at the same time (CR 614.12, 616.1; from memory, unverified): a replacement effect of one of them does not apply to
 * another as it enters. Ugin, the Spirit Dragon's -10 putting Doubling Season and Jace Beleren onto the battlefield: Jace enters with 3 loyalty, not 6.
 */
import { describe, expect, it } from 'vitest';
import { getChars } from '../../src/index';
import { answer, find, scenario } from '../m3/scenario';
import { activate, resolveAll } from '../m5/cr-examples/helpers';

describe('Ugin\'s -10 putting Doubling Season and a planeswalker onto the battlefield together', () => {
  it('Jace Beleren enters with 3 loyalty counters', () => {
    const UGIN = 'Ugin, the Spirit Dragon';
    let s = scenario([UGIN, 'Doubling Season', 'Jace Beleren', 'Island'], {
      p1: { battlefield: [{ name: UGIN, counters: { loyalty: 10 } }], hand: ['Doubling Season', 'Jace Beleren'], library: Array(10).fill('Island') } });
    s = activate(s, find(s, UGIN, 'battlefield', 'p1'), [], /-10/);
    const order: string[] = [];
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') { s = resolveAll(s, []); continue; }
      if (d.kind === 'chooseObjects') {
        const pick = ['Doubling Season', 'Jace Beleren'];
        const ids = pick.map((n) => d.options.find((id) => getChars(s, id).name === n)).filter((x): x is string => x !== undefined);
        order.push(d.prompt);
        s = answer(s, { kind: 'chooseObjects', ids: ids.slice(0, d.max) });
        continue;
      }
      throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    const jace = find(s, 'Jace Beleren', 'battlefield', 'p1');
    expect(find(s, 'Doubling Season', 'battlefield', 'p1')).toBeDefined();
    expect(s.objects[jace]!.counters.loyalty).toBe(3);
  });
  it('the negative case: with Doubling Season already on the battlefield, Jace enters with 6', () => {
    const UGIN = 'Ugin, the Spirit Dragon';
    let s = scenario([UGIN, 'Doubling Season', 'Jace Beleren', 'Island'], {
      p1: { battlefield: [{ name: UGIN, counters: { loyalty: 10 } }, 'Doubling Season'], hand: ['Jace Beleren'], library: Array(10).fill('Island') } });
    s = activate(s, find(s, UGIN, 'battlefield', 'p1'), [], /-10/);
    const order: string[] = [];
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') { s = resolveAll(s, []); continue; }
      if (d.kind === 'chooseObjects') {
        const pick = ['Doubling Season', 'Jace Beleren'];
        const ids = pick.map((n) => d.options.find((id) => getChars(s, id).name === n)).filter((x): x is string => x !== undefined);
        order.push(d.prompt);
        s = answer(s, { kind: 'chooseObjects', ids: ids.slice(0, d.max) });
        continue;
      }
      throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    const jace = find(s, 'Jace Beleren', 'battlefield', 'p1');
    expect(find(s, 'Doubling Season', 'battlefield', 'p1')).toBeDefined();
    expect(s.objects[jace]!.counters.loyalty).toBe(6);
  });
});
