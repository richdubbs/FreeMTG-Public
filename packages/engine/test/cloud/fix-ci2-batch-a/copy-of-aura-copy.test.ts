/**
 * CR 707.2, 707.3, 303.4f: a permanent that is a copy of an Aura (Clever Impersonator that entered as a copy of Control Magic) has Control Magic's copiable
 * values, so another Clever Impersonator may enter as a copy of it and choose a creature to enchant as it enters, exactly as when it copies the printed card.
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState } from '../../../src/index';
import { act, answer, find, findAll, scenario } from '../../m3/scenario';
import { defs } from './oracle';

const pass = (s: GameState): GameState => act(s, { type: 'pass', player: s.pending!.player });

/** Cast the first Clever Impersonator of Alice's hand; `pickCopy` chooses what it copies, `pickHost` what it enchants. */
function castImpersonator(s0: GameState, pickCopy: (options: string[], s: GameState) => string, pickHost: (options: string[], s: GameState) => string): { s: GameState; offered: string[] } {
  let s = act(s0, { type: 'cast', player: 'p1', card: findAll(s0, 'Clever Impersonator', 'hand')[0]! });
  let offered: string[] = [];
  for (let i = 0; i < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseObjects' && /enters as a copy of/.test(d.prompt)) { offered = [...d.options]; s = answer(s, { kind: 'chooseObjects', ids: [pickCopy(d.options, s)] }); }
    else if (d.kind === 'chooseObjects' && /enchants/.test(d.prompt)) s = answer(s, { kind: 'chooseObjects', ids: [pickHost(d.options, s)] });
    else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
  }
  return { s, offered };
}

describe('CR 707.2, 303.4f: Clever Impersonator copies a copy of Control Magic', () => {
  it('the first Impersonator copies Control Magic, the second copies the first and takes another creature', () => {
    let s = scenario(['Grizzly Bears', 'Island', 'Hill Giant'], {
      defs: defs('Clever Impersonator', 'Control Magic'),
      p1: { hand: ['Clever Impersonator', 'Clever Impersonator', 'Control Magic'], battlefield: Array(12).fill('Island') },
      p2: { battlefield: ['Grizzly Bears', 'Hill Giant', 'Grizzly Bears'] },
    });
    const [bear1, bear2] = findAll(s, 'Grizzly Bears', 'battlefield');
    const giant = find(s, 'Hill Giant', 'battlefield');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Control Magic', 'hand') });
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear1! }] });
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    const magic = find(s, 'Control Magic', 'battlefield');
    expect(s.objects[bear1!]!.controller).toBe('p1');
    const first = castImpersonator(s, () => magic, () => giant);
    s = first.s;
    const imp1 = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Clever Impersonator')!;
    expect(getChars(s, imp1).name).toBe('Control Magic');
    expect(s.objects[imp1]!.attachedTo).toBe(giant);
    expect(s.objects[giant]!.controller).toBe('p1');
    const second = castImpersonator(s, (options) => (options.includes(imp1) ? imp1 : options[0]!), (options) => (options.includes(bear2!) ? bear2! : options[0]!));
    expect(second.offered).toContain(imp1);
    s = second.s;
    const imp2 = s.zones.battlefield.find((id) => id !== imp1 && s.objects[id]!.defId === 'Clever Impersonator')!;
    expect(getChars(s, imp2).name).toBe('Control Magic');
    expect(s.objects[imp2]!.attachedTo).toBe(bear2);
    expect(getChars(s, bear2!).controller ?? s.objects[bear2!]!.controller).toBe('p1');
    expect(s.log.some((l) => l.text.includes("can't be copied by the engine yet"))).toBe(false);
  });
});
