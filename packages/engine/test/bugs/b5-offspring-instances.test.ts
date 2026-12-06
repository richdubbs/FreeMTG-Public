import { expect, it } from 'vitest';
import { act, answer, find, pass, scenario } from '../m3/scenario';
import type { GameState } from '../../src/index';
function drain(s: GameState): GameState {
  for (let i = 0; i < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority') && !s.result; i++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(1, d.min)) });
    else throw new Error(`unexpected ${d.kind}`);
  }
  return s;
}
const tokens = (s: GameState) => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token');
it('Zinnia + Bushy Bodyguard, one of two offspring costs paid', () => {
  let s = scenario(['Bushy Bodyguard', 'Forest', "Zinnia, Valley's Voice"], { p1: { hand: ['Bushy Bodyguard'], battlefield: ["Zinnia, Valley's Voice", ...Array(8).fill('Forest')] } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Bushy Bodyguard', 'hand') });
  s = answer(s, { kind: 'yesNo', yes: true });
  s = answer(s, { kind: 'yesNo', yes: false });
  s = drain(s);
  expect(s.zones.battlefield.filter((id) => s.objects[id]!.tapped).length).toBe(4);
  expect(tokens(s).length).toBe(1); // engine: 2
}, 30000);
it('Spark Double with Zinnia offspring paid, copying Bushy Bodyguard', () => {
  let s = scenario(['Bushy Bodyguard', 'Spark Double', 'Island', "Zinnia, Valley's Voice"], { p1: { hand: ['Spark Double'], battlefield: ['Bushy Bodyguard', "Zinnia, Valley's Voice", ...Array(6).fill('Island')] } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Spark Double', 'hand') });
  s = answer(s, { kind: 'yesNo', yes: true });
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  s = pass(pass(s));
  s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Bushy Bodyguard', 'battlefield')] });
  s = drain(s);
  expect(tokens(s).length).toBe(1); // engine: 2
}, 30000);
