/**
 * Bug C4-7: Intrepid Paleontologist ("You may cast Dinosaur creature spells from among cards you own exiled with this creature"): a changeling card exiled
 * with it is a Dinosaur creature card there, so it can be cast (CR 702.73a, 604.3, 601.3e).
 */
import { expect, it } from 'vitest';
import { legalActions } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';
import { drive, resolveAll, target } from '../m5/cr-examples/helpers';

function exiled(name: string) {
  let s = scenario(['Intrepid Paleontologist', name, 'Mountain'], {
    p1: { battlefield: [...Array(10).fill('Mountain'), 'Intrepid Paleontologist'], graveyard: [name] } });
  const ab = legalActions(s, 'p1').find((a) => a.kind === 'activate' && /Exile/.test(a.label))!;
  s = drive(act(s, ab.action), [target(find(s, name, 'graveyard'))]);
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  s = resolveAll(s);
  find(s, name, 'exile');
  return s;
}

it('a changeling exiled with Intrepid Paleontologist is castable', () => {
  const s = exiled('Changeling Berserker');
  const cast = legalActions(s, 'p1').find((a) => a.kind === 'cast' && a.label.startsWith('Cast Changeling Berserker'));
  expect(cast).toBeDefined();
  const t = act(s, cast!.action);
  expect(t.zones.stack.some((id) => t.objects[id]!.defId === 'Changeling Berserker')).toBe(true);
});

it('a real Dinosaur exiled the same way stays castable', () => {
  const s = exiled('Amped Raptor');
  expect(legalActions(s, 'p1').some((a) => a.kind === 'cast' && a.label.startsWith('Cast Amped Raptor'))).toBe(true);
});
