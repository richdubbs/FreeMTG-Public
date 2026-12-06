/** CR 201.4b, 709.4a: the computer names one half of a split card it sees, never both names together (the engine refuses "Fire // Ice"). */
import { describe, expect, it } from 'vitest';
import { applyAction, viewFor } from '@openmtg/engine';
import { act, answer, find, pass, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

describe('computer: naming a split card', () => {
  it('Pithing Needle with an opponent\'s Fire // Ice in view: names one half, and the engine takes it', () => {
    let s = scenario(['Pithing Needle', 'Plains', 'Fire // Ice'], { p1: { hand: ['Pithing Needle'], battlefield: ['Plains'] }, p2: { graveyard: ['Fire // Ice'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Pithing Needle', 'hand') });
    for (let i = 0; i < 10 && s.pending?.kind !== 'chooseName'; i++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    const d = s.pending!;
    expect(d.kind).toBe('chooseName');
    const a = chooseAction(viewFor(s, d.player), d, 'seed');
    const name = (a as { answer: { name: string } }).answer.name;
    expect(['Fire', 'Ice']).toContain(name);
    expect(applyAction(s, a).error).toBeUndefined();
  });
});
