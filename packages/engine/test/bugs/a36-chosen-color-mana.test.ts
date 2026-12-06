import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, advanceTo, answer, find, labels, passBoth, scenario } from '../m3/scenario';

// "{T}: Add one mana of the chosen color" is an ordinary mana ability: it pays costs (CR 106.1b, 605.1a, 605.3a, 601.2g, 607.2d).
const auto = { kind: 'payCost' as const, auto: true as const };
const target = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id }] });

function haven(color: 'G' | 'U'): GameState {
  let s = scenario(['Uncharted Haven', 'Llanowar Elves', 'Wastes', 'Mana Leak', 'Island'], { p1: { hand: ['Uncharted Haven', 'Llanowar Elves'], battlefield: ['Wastes'] }, p2: { hand: ['Mana Leak'], battlefield: ['Island', 'Island'] } });
  s = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Uncharted Haven', 'hand') });
  s = answer(s, { kind: 'chooseColor', color });
  return advanceTo(s, 3, 'main1');
}

describe('A-36: mana of the chosen color pays', () => {
  it('Uncharted Haven (green) pays for Llanowar Elves', () => {
    const s = haven('G');
    expect(labels(s, 'p1')).toContain('Cast Llanowar Elves');
    let t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Llanowar Elves', 'hand') });
    while (t.pending?.kind === 'payCost') t = answer(t, auto);
    expect(t.zones.stack.length).toBe(1);
    expect(t.objects[find(t, 'Uncharted Haven', 'battlefield')]!.tapped).toBe(true);
  });
  it('Uncharted Haven (blue) does not pay {G}', () => {
    expect(labels(haven('U'), 'p1')).not.toContain('Cast Llanowar Elves');
  });
  it('the Haven pays toward Mana Leak', () => {
    let s = scenario(['Uncharted Haven', 'Ornithopter', 'Wastes', 'Mana Leak', 'Island'], { p1: { hand: ['Uncharted Haven', 'Ornithopter'], battlefield: ['Wastes', 'Wastes'] }, p2: { hand: ['Mana Leak'], battlefield: ['Island', 'Island'] } });
    s = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Uncharted Haven', 'hand') });
    s = answer(s, { kind: 'chooseColor', color: 'G' });
    s = advanceTo(s, 3, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Ornithopter', 'hand') });
    while (s.pending?.kind === 'payCost') s = answer(s, auto);
    s = act(s, { type: 'pass', player: 'p1' });
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Mana Leak', 'hand') });
    s = answer(s, target(find(s, 'Ornithopter', 'stack')));
    while (s.pending?.kind === 'payCost') s = answer(s, auto);
    s = passBoth(s);
    for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'payCost') s = answer(s, auto);
      else if (d.kind === 'yesNo' || d.kind === 'chooseOption') s = answer(s, d.kind === 'yesNo' ? { kind: 'yesNo', yes: true } : { kind: 'chooseOption', id: d.options[0]!.id } as never);
      else break;
    }
    s = passBoth(s);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Ornithopter')).toBe(true);
  });
  it('Throne of Eldraine (green) pays for Craw Wurm', () => {
    let s = scenario(['Throne of Eldraine', 'Craw Wurm', 'Wastes'], { p1: { hand: ['Throne of Eldraine', 'Craw Wurm'], battlefield: Array(5).fill('Wastes') } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Throne of Eldraine', 'hand') });
    while (s.pending?.kind === 'payCost') s = answer(s, auto);
    s = passBoth(s);
    for (let i = 0; i < 4 && s.pending && s.pending.kind !== 'priority'; i++) s = answer(s, { kind: 'chooseColor', color: 'G' });
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Throne of Eldraine')).toBe(true);
    s = advanceTo(s, 3, 'main1');
    expect(labels(s, 'p1')).toContain('Cast Craw Wurm');
  });
});
