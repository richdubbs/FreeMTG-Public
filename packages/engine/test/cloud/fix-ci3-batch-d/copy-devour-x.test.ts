/**
 * CR 707.2, 702.82a, 614.12a: a copy of Thromok the Insatiable has its devour ability, "Devour X, where X is the number of creatures devoured this way", as
 * copiable text: Clone entering as a copy of Thromok and devouring two creatures enters with 2 x 2 = 4 +1/+1 counters.
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState } from '../../../src/index';
import { act, answer, find, findAll, scenario } from '../../m3/scenario';

function castClone(s0: GameState, copy: string, devour: string[]): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Clone', 'hand') });
  for (let i = 0; i < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseObjects' && /enters as a copy of/.test(d.prompt)) s = answer(s, { kind: 'chooseObjects', ids: [copy] });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: devour });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
  }
  return s;
}

describe('CR 707.2, 702.82a: Clone copying Thromok the Insatiable', () => {
  it('devouring two creatures enters with four +1/+1 counters, a 4/4', () => {
    const s0 = scenario(['Clone', 'Thromok the Insatiable', 'Island', 'Llanowar Elves'], {
      p1: { hand: ['Clone'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Llanowar Elves', 'Llanowar Elves'] },
      p2: { battlefield: [{ name: 'Thromok the Insatiable', counters: { '+1/+1': 1 } }] },
    } as never);
    const thromok = find(s0, 'Thromok the Insatiable', 'battlefield', 'p2');
    const elves = findAll(s0, 'Llanowar Elves', 'battlefield', 'p1');
    const s = castClone(s0, thromok, elves);
    const clone = find(s, 'Clone', 'battlefield', 'p1');
    expect(s.objects[clone]!.counters['+1/+1']).toBe(4);
    expect(Number(getChars(s, clone)!.power)).toBe(4);
    expect(findAll(s, 'Llanowar Elves', 'battlefield', 'p1')).toHaveLength(0);
  });
  it('devouring nothing enters with no counters', () => {
    const s0 = scenario(['Clone', 'Thromok the Insatiable', 'Island', 'Llanowar Elves'], {
      p1: { hand: ['Clone'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Llanowar Elves'] },
      p2: { battlefield: [{ name: 'Thromok the Insatiable', counters: { '+1/+1': 1 } }] },
    } as never);
    const s = castClone(s0, find(s0, 'Thromok the Insatiable', 'battlefield', 'p2'), []);
    expect(findAll(s, 'Clone', 'battlefield', 'p1')).toHaveLength(0);
  });
});

describe('CR 702.82a, 707.5: the devour question of a copy', () => {
  it('names the keyword, as it does for Thromok itself', () => {
    const s0 = scenario(['Clone', 'Thromok the Insatiable', 'Island', 'Llanowar Elves'], {
      p1: { hand: ['Clone'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Llanowar Elves'] },
      p2: { battlefield: [{ name: 'Thromok the Insatiable', counters: { '+1/+1': 1 } }] },
    } as never);
    const thromok = find(s0, 'Thromok the Insatiable', 'battlefield', 'p2');
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Clone', 'hand') });
    const prompts: string[] = [];
    for (let i = 0; i < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseObjects' && /enters as a copy of/.test(d.prompt)) s = answer(s, { kind: 'chooseObjects', ids: [thromok] });
      else if (d.kind === 'chooseObjects') { prompts.push(d.prompt); s = answer(s, { kind: 'chooseObjects', ids: [] }); }
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toMatch(/\(devour\)/);
  });
});
