/**
 * CR 616.1 (from memory, unverified): the affected player chooses the order of the replacement effects that apply to an event. Two effects that are the same
 * ability of two copies of a card (two Rest in Peace, also under different players) or two plain effects that do the same (Rest in Peace and Leyline of the
 * Void: exile instead) give the same result in either order, so there is nothing to choose; effects that read what their source is attached to (Pariah,
 * Infinite Reflection) are still ordered by the player.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { pass, scenario } from '../m5/helpers';
import { cast, resolveAll, resolveTop, target } from '../m5/cr-examples/helpers';

const lands = (n: number): string[] => Array.from({ length: n }, () => 'Swamp');
const asked = (s: GameState): boolean => s.pending?.kind === 'chooseReplacement';
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => s.objects[id]!.defId).sort();

describe('two copies of the same replacement effect need no order', () => {
  it('two Rest in Peace: Murder and the creature go to exile without a question', () => {
    let s = scenario(['Rest in Peace', 'Murder', 'Grizzly Bears', 'Swamp'], {
      p1: { hand: ['Murder'], battlefield: ['Rest in Peace', 'Rest in Peace', ...lands(3)] }, p2: { battlefield: ['Grizzly Bears'] },
    });
    const bears = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Grizzly Bears')!;
    s = resolveTop(cast(s, 'Murder', [target(bears)]));
    expect(asked(s)).toBe(false);
    expect(exiled(s)).toEqual(['Grizzly Bears', 'Murder']);
  });

  it('Rest in Peace under each player: still no question', () => {
    let s = scenario(['Rest in Peace', 'Murder', 'Grizzly Bears', 'Swamp'], {
      p1: { hand: ['Murder'], battlefield: ['Rest in Peace', ...lands(3)] }, p2: { battlefield: ['Rest in Peace', 'Grizzly Bears'] },
    });
    const bears = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Grizzly Bears')!;
    s = resolveTop(cast(s, 'Murder', [target(bears)]));
    expect(asked(s)).toBe(false);
    expect(exiled(s)).toEqual(['Grizzly Bears', 'Murder']);
  });

  it('Rest in Peace and Leyline of the Void both only exile the card: no question, the card is exiled', () => {
    let s = scenario(['Rest in Peace', 'Leyline of the Void', 'Murder', 'Grizzly Bears', 'Swamp'], {
      p1: { hand: ['Murder'], battlefield: ['Rest in Peace', ...lands(3)] }, p2: { battlefield: ['Leyline of the Void', 'Grizzly Bears'] },
    });
    const bears = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Grizzly Bears')!;
    s = resolveTop(cast(s, 'Murder', [target(bears)]));
    expect(asked(s)).toBe(false);
    expect(exiled(s)).toEqual(['Grizzly Bears', 'Murder']);
  });
  it('two Pariahs on different creatures read what each is attached to: the player chooses which creature is dealt the damage', () => {
    let s = scenario(['Pariah', 'Hill Giant', 'Grizzly Bears', 'Shock', 'Mountain', 'Plains'], {
      p1: { hand: ['Pariah', 'Pariah'], battlefield: ['Hill Giant', 'Grizzly Bears', ...Array.from({ length: 6 }, () => 'Plains')] }, p2: { hand: ['Shock'], battlefield: ['Mountain'] },
    });
    const on = (n: string): string => s.zones.battlefield.find((id) => s.objects[id]!.defId === n)!;
    const giant = on('Hill Giant');
    const bears = on('Grizzly Bears');
    s = resolveTop(cast(s, 'Pariah', [target(giant)]));
    s = resolveTop(cast(s, 'Pariah', [target(bears)]));
    s = pass(s);
    s = resolveTop(cast(s, 'Shock', [target('p1')], 'p2'));
    expect(asked(s)).toBe(true);
  });

  it('two Infinite Reflections on different creatures: the player chooses what the entering creature copies', () => {
    let s = scenario(['Infinite Reflection', 'Hill Giant', 'Grizzly Bears', 'Ornithopter', 'Island'], {
      p1: { hand: ['Infinite Reflection', 'Infinite Reflection', 'Ornithopter'], battlefield: Array.from({ length: 12 }, () => 'Island') }, p2: { battlefield: ['Hill Giant', 'Grizzly Bears'] },
    });
    const on = (n: string): string => s.zones.battlefield.find((id) => s.objects[id]!.defId === n)!;
    s = resolveAll(cast(s, 'Infinite Reflection', [target(on('Hill Giant'))]));
    s = resolveAll(cast(s, 'Infinite Reflection', [target(on('Grizzly Bears'))]));
    s = resolveTop(cast(s, 'Ornithopter'));
    expect(asked(s)).toBe(true);
  });
});

