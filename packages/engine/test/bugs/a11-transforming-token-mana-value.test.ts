import { describe, expect, it } from 'vitest';
import { getChars, type GameState } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

// A token copy of a transforming double-faced permanent has both faces; its back face's mana value is its front face's (CR 707.8a, 202.3b).
const auto = { kind: 'payCost' as const, auto: true as const };
function settle(s: GameState, target?: () => string): GameState {
  let t = s;
  for (let i = 0; i < 80 && (t.zones.stack.length > 0 || t.pending?.kind !== 'priority'); i++) {
    const d = t.pending!;
    if (d.kind === 'priority') t = act(t, { type: 'pass', player: d.player });
    else if (d.kind === 'payCost') t = answer(t, auto);
    else if (d.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: target ? [{ kind: 'object', id: target() }] : [{ kind: 'player', id: 'p2' }] });
    else if (d.kind === 'order') t = answer(t, { kind: 'order', ids: d.items.map((x) => x.id) });
    else if (d.kind === 'yesNo') t = answer(t, { kind: 'yesNo', yes: true });
    else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
  }
  return t;
}

describe('A-11: the back face of a transforming token', () => {
  it('Quasiduplicate on Huntmaster of the Fells, then Moonmist: the token Ravager has mana value 4', () => {
    let s = scenario(['Huntmaster of the Fells // Ravager of the Fells', 'Quasiduplicate', 'Moonmist', 'Island', 'Forest'], {
      p1: { hand: ['Quasiduplicate', 'Moonmist'], battlefield: ['Huntmaster of the Fells // Ravager of the Fells', 'Island', 'Island', 'Island', 'Forest', 'Forest'] },
    });
    const hunt = find(s, 'Huntmaster of the Fells // Ravager of the Fells', 'battlefield');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Quasiduplicate', 'hand') });
    s = settle(s, () => hunt);
    const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token' && getChars(s, id).name === 'Huntmaster of the Fells')!;
    expect(token).toBeDefined();
    expect(getChars(s, token).manaValue).toBe(4);
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Moonmist', 'hand') });
    s = settle(s);
    expect(getChars(s, hunt).name).toBe('Ravager of the Fells');
    expect(getChars(s, token).name).toBe('Ravager of the Fells');
    expect(getChars(s, hunt).manaValue).toBe(4);
    expect(getChars(s, token).manaValue).toBe(4);
  });
  it('a Clone of the transformed token has mana value 0, as a Clone of the transformed card does', () => {
    let s = scenario(['Huntmaster of the Fells // Ravager of the Fells', 'Quasiduplicate', 'Moonmist', 'Clone', 'Island', 'Forest'], {
      p1: { hand: ['Quasiduplicate', 'Moonmist', 'Clone'], battlefield: ['Huntmaster of the Fells // Ravager of the Fells', ...Array(7).fill('Island'), 'Forest', 'Forest'] },
    });
    const hunt = find(s, 'Huntmaster of the Fells // Ravager of the Fells', 'battlefield');
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Quasiduplicate', 'hand') }), () => hunt);
    const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token' && getChars(s, id).name === 'Huntmaster of the Fells')!;
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Moonmist', 'hand') }));
    expect(getChars(s, token).name).toBe('Ravager of the Fells');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Clone', 'hand') });
    for (let i = 0; i < 80 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.kind === 'payCost') s = answer(s, auto);
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [token] });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    const clone = s.zones.battlefield.find((id) => s.objects[id]!.defId === s.objects[find(s, 'Clone', 'battlefield')]?.defId)!;
    expect(getChars(s, clone).name).toBe('Ravager of the Fells');
    expect(getChars(s, clone).manaValue).toBe(0);
  });
});
