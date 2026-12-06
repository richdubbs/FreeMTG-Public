/**
 * CR 616.1, 616.1c, 616.1f (cites from memory, unverified): when two "enters as a copy" replacement effects from other objects apply to one entering creature
 * (two Essence of the Wild-style effects of different objects), the player it enters under chooses their order, and it enters as a copy of the one applied last
 * (Essence of the Wild and Infinite Reflection rulings, 2011-09-22 and 2012-05-01). The entering creature's own copy effect (Clone) never decides the result:
 * applied first it is overridden, applied after a copy effect it is gone (the rulings: "No matter what order these effects are applied, the creature will be a
 * copy of Essence of the Wild").
 */
import { describe, expect, it } from 'vitest';
import type { AbilityDef, GameState } from '../../src/index';
import { equivalent } from '../m5/cr-examples/helpers';
import { cast, drive, find, looks, pick, resolveAll, scenario } from '../m6/copy/support';

const islands = (n: number): string[] => Array(n).fill('Island') as string[];

function essence(name: string, pt: [string, string]): ReturnType<typeof equivalent> {
  return equivalent({ name, type_line: 'Creature — Avatar', mana_cost: '{3}{G}{G}{G}', power: pt[0], toughness: pt[1], colors: ['G'] }, [{
    kind: 'static', text: `Creatures you control enter as a copy of ${name}.`,
    effects: [{
      s: 'replace', replaces: { ev: 'zoneChange', subject: { types: ['Creature'], controller: 'you' }, to: 'battlefield' },
      body: { b: 'enters', copy: { of: { self: true }, optional: false } },
    }],
  } as AbilityDef]);
}

/** Answer the pending chooseReplacement by the label of the effect to apply first; returns the state and the labels offered. */
function orderFirst(s: GameState, label: RegExp): { s: GameState; offered: string[] } {
  const p = s.pending as { kind: string; options?: { id: string; label: string }[] } | undefined;
  if (p?.kind !== 'chooseReplacement') return { s, offered: [] };
  const opt = p.options!.find((o) => label.test(o.label))!;
  return { s: drive(s, [{ kind: 'chooseReplacement', id: opt.id }]), offered: p.options!.map((o) => o.label) };
}

describe('copy order: two copy effects from other objects as a creature enters (CR 616.1)', () => {
  for (const [first, expected] of [[/^Essence of the Wild/, 'Test Essence'], [/^Test Essence/, 'Essence of the Wild']] as const) {
    it(`the player orders them and the one applied last wins (${String(first)} first gives ${expected})`, () => {
      let s = scenario(['Essence of the Wild', 'Grizzly Bears', 'Forest'], {
        p1: { hand: ['Grizzly Bears'], battlefield: [...Array(2).fill('Forest'), 'Essence of the Wild', 'Test Essence'] },
        defs: [essence('Essence of the Wild', ['6', '6']), essence('Test Essence', ['1', '3'])],
      });
      s = cast(s, 'Grizzly Bears');
      s = resolveAll(s);
      const r = orderFirst(s, first);
      expect(r.offered).toHaveLength(2);
      s = resolveAll(r.s);
      const bears = find(s, 'Grizzly Bears', 'battlefield');
      expect(looks(s, bears).name).toBe(expected);
    });
  }

  it('two copy effects that copy the same values ask nothing', () => {
    let s = scenario(['Essence of the Wild', 'Grizzly Bears', 'Forest'], {
      p1: { hand: ['Grizzly Bears'], battlefield: [...Array(2).fill('Forest'), 'Essence of the Wild', 'Essence of the Wild'] },
      defs: [essence('Essence of the Wild', ['6', '6'])],
    });
    s = resolveAll(cast(s, 'Grizzly Bears'));
    expect(s.pending?.kind).not.toBe('chooseReplacement');
    expect(looks(s, find(s, 'Grizzly Bears', 'battlefield')).name).toBe('Essence of the Wild');
  });

  it('Clone under Essence of the Wild is always an Essence of the Wild (ruling 2011-09-22)', () => {
    let s = scenario(['Essence of the Wild', 'Clone', 'Serra Angel', 'Island'], {
      p1: { hand: ['Clone'], battlefield: [...islands(4), 'Essence of the Wild'] }, p2: { battlefield: ['Serra Angel'] },
      defs: [essence('Essence of the Wild', ['6', '6'])],
    });
    s = cast(s, 'Clone');
    s = resolveAll(s);
    for (let i = 0; i < 4 && s.pending && s.pending.kind !== 'priority'; i++) {
      if (s.pending.kind === 'chooseObjects') s = drive(s, [pick(find(s, 'Serra Angel', 'battlefield'))]);
      else if (s.pending.kind === 'chooseReplacement') s = orderFirst(s, /^Clone/).s;
      else break;
    }
    s = resolveAll(s);
    expect(looks(s, find(s, 'Clone', 'battlefield')).name).toBe('Essence of the Wild');
  });
});
