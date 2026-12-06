/** CR 601.2b-c, 107.3a: when the number of targets is X, the X offered is limited to the number of legal targets. */
import { expect, it } from 'vitest';
import { legalActions } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

it('Renew of Rot-Curse Rakshasa ("each of X target creatures") offers X up to the number of creatures', () => {
  let s = scenario(['Rot-Curse Rakshasa', 'Swamp', 'Grizzly Bears'], { p1: { graveyard: ['Rot-Curse Rakshasa'], battlefield: Array(12).fill('Swamp') }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } });
  const g = find(s, 'Rot-Curse Rakshasa', 'graveyard', 'p1');
  s = act(s, legalActions(s, 'p1').find((a: any) => a.object === g && a.kind === 'activate')!.action);
  expect(s.pending!.kind).toBe('chooseNumber');
  expect((s.pending as any).max).toBe(2);
  s = answer(s, { kind: 'chooseNumber', n: 2 });
  expect(s.pending!.kind).toBe('chooseTargets');
});

it('Gauntlets of Chaos: a first target the second target ("shares one of those types with it") has no choice for is not offered (CR 601.2c)', () => {
  let s = scenario(['Gauntlets of Chaos', 'Plains', 'Grizzly Bears', 'Hill Giant'], { p1: { battlefield: ['Gauntlets of Chaos', 'Grizzly Bears', ...Array(6).fill('Plains')] }, p2: { battlefield: ['Hill Giant'] } });
  const gauntlets = find(s, 'Gauntlets of Chaos', 'battlefield', 'p1');
  s = act(s, legalActions(s, 'p1').find((a: any) => a.object === gauntlets && a.kind === 'activate' && !a.isMana)!.action);
  while (s.pending!.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  expect(s.pending!.kind).toBe('chooseTargets');
  const names = ((s.pending as any).objects as string[]).map((i) => s.defs[s.objects[i]!.defId]!.name);
  expect(names).toEqual(['Grizzly Bears']);
});
