/** A-48 (CR 603.10a, 608.2h): "an Aura you controlled that was attached to it" reads the creature as it last existed, whatever happens to its card afterwards. */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { cast, drive, resolveAll, target } from '../cr-examples/helpers';

const setup = (): GameState => {
  let s = scenario(['Hateful Eidolon', 'Holy Strength', 'Hill Giant', 'Murder', 'Swamp', 'Plains', 'Lion Sash'], {
    p1: { hand: ['Murder', 'Holy Strength'], battlefield: ['Hateful Eidolon', 'Hill Giant', 'Swamp', 'Swamp', 'Swamp', 'Plains'] },
    p2: { battlefield: ['Lion Sash', 'Plains'] },
  });
  const giant = find(s, 'Hill Giant', 'battlefield');
  s = resolveAll(cast(s, 'Holy Strength', [target(giant)]));
  s = cast(s, 'Murder', [target(giant)]);
  return pass(pass(s)); // Murder resolves; the Eidolon's trigger is put on the stack
};

describe('A-48: wasAttachedTo after the dead creature card leaves the graveyard', () => {
  it('without a response, Alice draws one', () => {
    const s = resolveAll(setup());
    expect(s.zones.hand['p1']!.length).toBe(1);
  });
  it('the card exiled in response: Alice still draws one', () => {
    let s = setup();
    expect(s.zones.stack.length).toBe(1);
    s = pass(s); // Alice passes; Bob has priority
    const la = legalActions(s, 'p2').find((a) => /Lion Sash/.test(a.label) && a.kind === 'activate');
    expect(la).toBeDefined();
    s = drive(act(s, la!.action), [target(find(s, 'Hill Giant', 'graveyard'))]);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = resolveAll(s);
    expect(find(s, 'Hill Giant', 'exile')).toBeDefined();
    expect(s.zones.hand['p1']!.length).toBe(1);
  });

  it('Cass, Hand of Vengeance: the Aura and the Equipment both go to the target though the card was exiled in response', () => {
    let s = scenario(['Cass, Hand of Vengeance', 'Holy Strength', 'Bonesplitter', 'Hill Giant', 'Murder', 'Swamp', 'Plains', 'Lion Sash'], {
      p1: { hand: ['Murder', 'Holy Strength', 'Bonesplitter'], battlefield: ['Cass, Hand of Vengeance', 'Hill Giant', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Plains', 'Plains', 'Plains'] },
      p2: { battlefield: ['Lion Sash', 'Plains'] },
    });
    const giant = find(s, 'Hill Giant', 'battlefield');
    const cass = find(s, 'Cass, Hand of Vengeance', 'battlefield');
    s = resolveAll(cast(s, 'Holy Strength', [target(giant)]));
    s = resolveAll(cast(s, 'Bonesplitter'));
    const bone = find(s, 'Bonesplitter', 'battlefield');
    const eq = legalActions(s, 'p1').find((a) => a.kind === 'activate' && /Equip/.test(a.label));
    s = resolveAll(drive(act(s, eq!.action), [target(giant)]));
    expect(s.objects[bone]!.attachedTo).toBe(giant);
    s = pass(pass(cast(s, 'Murder', [target(giant)])));
    s = drive(s, [target(cass)]);
    expect(s.zones.stack.length).toBe(1);
    s = pass(s);
    const la = legalActions(s, 'p2').find((a) => /Lion Sash/.test(a.label) && a.kind === 'activate');
    s = drive(act(s, la!.action), [target(find(s, 'Hill Giant', 'graveyard'))]);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = resolveAll(s);
    for (let k = 0; k < 4 && s.pending?.kind === 'chooseObjects'; k++) s = answer(s, { kind: 'chooseObjects', ids: [...s.pending.options] });
    s = resolveAll(s);
    const hs = find(s, 'Holy Strength', 'battlefield');
    expect(s.objects[hs]!.attachedTo).toBe(cass);
    expect(s.objects[bone]!.attachedTo).toBe(cass);
  });
});
