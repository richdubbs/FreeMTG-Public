/**
 * CR 603.3c, 700.2 (cited from memory, unverified): the modes of a modal triggered ability are chosen as it is put on the stack. An answer that is not a legal
 * choice is refused and asked again (as for a spell, CR 601.2b), never a way to drop the ability; "choose one that hasn't been chosen this turn" (Genku,
 * Future Shaper) does not offer a mode an earlier trigger of the same ability took this turn. Real cards from the fixture.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, type DecisionAnswer, type GameState } from '../../../src/index';
import { answer, castAuto, find, pass, scenario } from '../../m3/scenario';
import { def, defs, full } from './oracle';

const tokens = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token').map((id) => s.defs[s.objects[id]!.defId]!.name).sort();

function genkuTrigger(): GameState {
  let s = scenario(['Genku, Future Shaper', 'Grizzly Bears', 'Swamp', 'Murder'], { p1: { battlefield: ['Genku, Future Shaper', 'Grizzly Bears', 'Swamp', 'Swamp', 'Swamp'], hand: ['Murder'] } });
  s = castAuto(s, 'Murder', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield') }] }] });
  for (let i = 0; i < 6 && s.pending?.kind !== 'chooseOption'; i++) s = pass(s);
  return s;
}

describe('CR 603.3c, 700.2: a wrong answer to a triggered ability\'s mode choice is refused, the ability stays', () => {
  it('Genku compiles fully', () => expect(full(def('Genku, Future Shaper'))).toBe(true));
  it.each([[[] as string[]], [['0', '1']], [['9']]])('the answer %j is refused and the same question stays open', (ids) => {
    const s = genkuTrigger();
    expect(s.pending?.kind).toBe('chooseOption');
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'chooseOption', ids } });
    expect(r.error).toBeDefined();
  });
  it('a legal answer then puts the ability on the stack and makes the token', () => {
    let s = answer(genkuTrigger(), { kind: 'chooseOption', ids: ['2'] });
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(tokens(s)).toHaveLength(1);
  });
});

describe('CR 700.2: "choose one that hasn\'t been chosen this turn" with two triggers at once', () => {
  it('the second Genku trigger can\'t take the mode the first one took: that answer is refused, another one makes the second token', () => {
    let s = scenario(['Genku, Future Shaper', 'Wrath of God', 'Grizzly Bears'], { p1: { hand: ['Wrath of God'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Genku, Future Shaper', 'Grizzly Bears', 'Grizzly Bears'] } });
    s = castAuto(s, 'Wrath of God');
    const firsts: string[] = [];
    let refused = 0;
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending as unknown as { kind: string; id: string; options?: { id: string; disabled?: string }[]; items?: { id: string }[] };
      if (d.kind === 'chooseOption') {
        if (firsts.length === 1) {
          expect(d.options!.find((o) => o.id === firsts[0])?.disabled).toBeDefined();
          const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseOption', ids: [firsts[0]!] } });
          expect(r.error).toBeDefined();
          refused++;
        }
        const open = d.options!.filter((o) => o.disabled === undefined).map((o) => o.id);
        firsts.push(open[0]!);
        s = answer(s, { kind: 'chooseOption', ids: [open[0]!] } as DecisionAnswer);
      } else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items!.map((x) => x.id) });
      else s = pass(s);
    }
    expect(refused).toBe(1);
    expect(firsts).toHaveLength(2);
    expect(new Set(firsts).size).toBe(2);
    expect(tokens(s)).toHaveLength(2);
  });
});

describe('CR 603.3c, 700.2: Gala Greeters with two creatures entering at once', () => {
  it('answering the mode the first trigger took is refused; the trigger stays and another mode is chosen', () => {
    expect(full(def('Gala Greeters'))).toBe(true);
    let s = scenario(['Raise the Alarm'], { defs: defs('Gala Greeters'), p1: { hand: ['Raise the Alarm'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Gala Greeters'] } });
    s = castAuto(s, 'Raise the Alarm');
    let asked = 0;
    let refused = 0;
    for (let i = 0; i < 30 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending as unknown as { kind: string; id: string; options?: { id: string; disabled?: string }[]; items?: { id: string }[] };
      if (d.kind === 'chooseOption') {
        if (asked++ === 1) {
          expect(d.options!.find((o) => o.id === '0')?.disabled).toBeDefined();
          expect(applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseOption', ids: ['0'] } }).error).toBeDefined();
          refused++;
          s = answer(s, { kind: 'chooseOption', ids: ['2'] });
        } else s = answer(s, { kind: 'chooseOption', ids: ['0'] });
      } else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items!.map((x) => x.id) });
      else s = pass(s);
    }
    expect([asked, refused]).toEqual([2, 1]);
    expect(s.log.some((l) => /removed from the stack/.test(l.text))).toBe(false);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(22);
    expect(s.objects[find(s, 'Gala Greeters', 'battlefield')]!.counters?.['+1/+1']).toBe(1);
  });
});
