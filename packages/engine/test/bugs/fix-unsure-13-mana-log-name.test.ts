/** A mana ability of an object with no name (a face-down creature, CR 708.2) logs a name for it, never an empty one: "taps a face-down card for {G}". */
import { describe, expect, it } from 'vitest';
import { charsOfObject } from '../../src/rules/characteristics';
import { act, answer, find, reject, scenario } from '../m3/scenario';

describe('mana log line of a nameless permanent', () => {
  it('a face-down creature granted a mana ability by Elven Chorus', () => {
    let s = scenario(['Elven Chorus', 'Grizzly Bears', 'Forest'], {
      p1: { battlefield: ['Elven Chorus', 'Grizzly Bears'] },
    });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    Object.assign(s.objects[bears]!, { faceDown: true, faceDownInfo: { by: 'manifest', profile: 'plain' } });
    const key = charsOfObject(s, s.objects[bears]!).abilities.find((a) => a.def.kind === 'activated')!.key;
    const from = s.log.length;
    s = act(s, { type: 'activate', player: 'p1', source: bears, ability: key } as never);
    for (let i = 0; i < 3 && s.pending && s.pending.kind === 'chooseColor'; i++) s = answer(s, { kind: 'chooseColor', color: 'G' } as never);
    const lines = s.log.slice(from).map((l) => l.text);
    const tap = lines.find((t) => / taps /.test(t));
    expect(tap).toBeDefined();
    expect(tap).not.toMatch(/taps  for/);
    expect(tap).toMatch(/taps a face-down card for/);
  });
  it('the summoning sickness refusal names it too', () => {
    const s = scenario(['Elven Chorus', 'Grizzly Bears', 'Forest'], { p1: { battlefield: ['Elven Chorus', { name: 'Grizzly Bears', since: 1 }] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    Object.assign(s.objects[bears]!, { faceDown: true, faceDownInfo: { by: 'manifest', profile: 'plain' } });
    const key = charsOfObject(s, s.objects[bears]!).abilities.find((a) => a.def.kind === 'activated')!.key;
    expect(reject(s, { type: 'activate', player: 'p1', source: bears, ability: key } as never).message).toMatch(/^A face-down card came under your control this turn/);
  });
});
