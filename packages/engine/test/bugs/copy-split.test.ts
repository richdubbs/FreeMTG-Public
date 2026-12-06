/**
 * CR 707.10, 707.9b, 709.3, 702.102 (cites from memory, unverified): a copy of a split spell copies the half that was cast (both halves for a fused split
 * spell), and a copy's exceptions ("except that the copy is red", Fork) apply to what it copies; the copy resolves by itself.
 */
import { describe, expect, it } from 'vitest';
import { getChars, legalActions, type GameState } from '../../src/index';
import { act, pass, scenario } from '../m3/scenario';
import { drive, target } from '../m5/cr-examples/helpers';

const LANDS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].flatMap((b) => Array(6).fill(b) as string[]);
/** Answer "choose new targets for the copy?" with keep (CR 707.10c). */
const keepTargets = (s: GameState): GameState => (s.pending?.kind === 'yesNo' ? drive(s, [{ kind: 'yesNo', yes: false }]) : s);
const castBy = (s: GameState, label: RegExp): GameState => act(s, legalActions(s, 'p1').find((a) => label.test(a.label))!.action);

describe('Fork on a split spell (CR 707.10, 709.3)', () => {
  it('Fork copies the cast half (Fire), the copy is red and resolves by itself', () => {
    let s: GameState = scenario(['Fire // Ice', 'Fork', 'Plains', 'Island', 'Swamp', 'Mountain', 'Forest'], {
      p1: { hand: ['Fire // Ice', 'Fork'], battlefield: LANDS },
    });
    s = drive(castBy(s, /^Cast Fire$/), [target('p2')]);
    const fire = s.zones.stack[0]!;
    s = drive(castBy(s, /^Cast Fork$/), [target(fire)]);
    s = pass(pass(s)); // Fork resolves: the copy is put on the stack
    expect((s.pending as { kind: string }).kind).not.toBe('manualResolve');
    s = keepTargets(s);
    const copy = s.zones.stack.find((id) => s.objects[id]!.kind === 'spellCopy')!;
    expect(copy).toBeDefined();
    const c = getChars(s, copy);
    expect(c.name).toBe('Fire');
    expect(c.colors).toEqual(['R']);
    const life = s.players.find((p) => p.id === 'p2')!.life;
    s = pass(pass(s)); // the copy resolves: 2 damage to p2
    s = keepTargets(s);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(life - 2);
  });

  it('Fork copies Ice: a red Ice', () => {
    let s: GameState = scenario(['Fire // Ice', 'Fork', 'Serra Angel', 'Plains', 'Island', 'Swamp', 'Mountain', 'Forest'], {
      p1: { hand: ['Fire // Ice', 'Fork'], battlefield: LANDS, library: Array(5).fill('Island') }, p2: { battlefield: ['Serra Angel'] },
    });
    const angel = s.zones.battlefield.find((id) => s.objects[id]!.defId.includes('Serra') || getChars(s, id).name === 'Serra Angel')!;
    s = drive(castBy(s, /^Cast Ice$/), [target(angel)]);
    const ice = s.zones.stack[0]!;
    s = drive(castBy(s, /^Cast Fork$/), [target(ice)]);
    s = pass(pass(s));
    expect((s.pending as { kind: string }).kind).not.toBe('manualResolve');
    s = keepTargets(s);
    const copy = s.zones.stack.find((id) => s.objects[id]!.kind === 'spellCopy')!;
    expect(getChars(s, copy)).toMatchObject({ name: 'Ice', colors: ['R'] });
  });

  it('Fork copies a fused Wear // Tear: both halves, red, and both resolve', () => {
    const lands = ['Plains', 'Mountain'].flatMap((b) => Array(6).fill(b) as string[]);
    let s: GameState = scenario(['Wear // Tear', 'Fork', 'Plains', 'Mountain', 'Sol Ring', 'Glorious Anthem', 'Ornithopter'], {
      p1: { hand: ['Wear // Tear', 'Fork'], battlefield: lands }, p2: { battlefield: ['Sol Ring', 'Glorious Anthem', 'Ornithopter'] },
    });
    const ring = s.zones.battlefield.find((id) => getChars(s, id).name === 'Sol Ring')!;
    const anthem = s.zones.battlefield.find((id) => getChars(s, id).name === 'Glorious Anthem')!;
    const thopter = s.zones.battlefield.find((id) => getChars(s, id).name === 'Ornithopter')!;
    s = drive(castBy(s, /^Cast Wear \/\/ Tear \(fused\)$/), [target(ring), target(anthem)]);
    const wt = s.zones.stack[0]!;
    s = drive(castBy(s, /^Cast Fork$/), [target(wt)]);
    s = pass(pass(s));
    expect((s.pending as { kind: string }).kind).not.toBe('manualResolve');
    if (s.pending?.kind === 'yesNo') s = drive(s, [{ kind: 'yesNo', yes: false }]);
    const copy = s.zones.stack.find((id) => s.objects[id]!.kind === 'spellCopy')!;
    const c = getChars(s, copy);
    expect(c.colors).toEqual(['R']);
    expect(c.name).toContain('Wear');
    expect(c.name).toContain('Tear');
    s = pass(pass(s)); // the copy resolves: Sol Ring and Glorious Anthem are destroyed
    expect(s.zones.battlefield).not.toContain(ring);
    expect(s.zones.battlefield).not.toContain(anthem);
    expect(s.zones.battlefield).toContain(thopter);
  });
});
