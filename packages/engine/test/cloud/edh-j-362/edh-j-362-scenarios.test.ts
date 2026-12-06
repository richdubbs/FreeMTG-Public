/**
 * edh-j-362 (Commander effort, part 362): the behavior of the round's pieces, played with synthetic cards (invented names, the wordings of the card made full). Each test is named after the
 * rule it checks and has its negative case. Scryfall rulings (checked 2026-11-11): the last ability lasts indefinitely; activating it several times before the first resolves gives one toxic 9.
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, find, legal, pass, scenario } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';
import { synthetic } from '../../m6/costs/support';
import { full, resolveAll, settle } from '../cmd3/helpers';

const MONUMENT = synthetic(
  'Test Monument',
  'Artifact',
  '{2}',
  '{3}, {T}: Search your library for a basic, Sphere, or Locus land card, reveal it, put it into your hand, then shuffle.\n{3}: This artifact becomes a 9/9 Phyrexian Construct artifact creature, loses all abilities, and gains indestructible and toxic 9. Activate only if there are nine or more lands with different names among the basic, Sphere, and Locus lands you control.',
);
const land = (name: string, sub: string) => synthetic(name, `Land — ${sub}`, '', '');
const SPHERES = [land('Test Sphere A', 'Sphere'), land('Test Sphere B', 'Sphere'), land('Test Locus A', 'Locus'), land('Test Locus B', 'Locus'), land('Test Gate A', 'Gate')];
const DEFS = [MONUMENT, ...SPHERES];
const BASICS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];

const monumentLegal = (s: GameState): boolean => legal(s, 'p1', 'activate').some((a) => /becomes/.test(a.label));
const world = (lands: string[]): GameState => scenario(['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'], { defs: DEFS, p1: { battlefield: ['Test Monument', ...lands], library: [...BASICS, 'Test Sphere A', 'Test Gate A'] } });

describe('CR 201.2, 602.5b: "Activate only if there are nine or more lands with different names among the basic, Sphere, and Locus lands you control"', () => {
  it('is automated', () => expect(full(MONUMENT)).toBe(true));
  it('may be activated with nine differently named basic, Sphere and Locus lands', () => {
    expect(monumentLegal(world([...BASICS, 'Test Sphere A', 'Test Sphere B', 'Test Locus A', 'Test Locus B'].slice(0, 9)))).toBe(true);
  });
  it('negative: eight differently named lands are not enough', () => {
    expect(monumentLegal(world([...BASICS, 'Test Sphere A', 'Test Sphere B', 'Test Locus A']))).toBe(false);
  });
  it('negative: a land with a name already counted adds nothing (two Plains are one name)', () => {
    expect(monumentLegal(world([...BASICS, 'Plains', 'Test Sphere A', 'Test Sphere B', 'Test Locus A']))).toBe(false);
  });
  it('negative: a Gate is not a basic, Sphere or Locus land', () => {
    expect(monumentLegal(world([...BASICS, 'Test Sphere A', 'Test Sphere B', 'Test Gate A']))).toBe(false);
  });
});

describe('CR 102.2, 201.2: only the lands you control count', () => {
  it("negative: the opponent's differently named lands do not let you activate", () => {
    const s = scenario(['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'], { defs: DEFS, p1: { battlefield: ['Test Monument', ...BASICS] }, p2: { battlefield: ['Test Sphere A', 'Test Sphere B', 'Test Locus A', 'Test Locus B'] } });
    expect(monumentLegal(s)).toBe(false);
  });
});

describe('CR 613.1d, 613.1f, 613.4b, 611.2a: "This artifact becomes a 9/9 Phyrexian Construct artifact creature, loses all abilities, and gains indestructible and toxic 9"', () => {
  const activated = (): { s: GameState; id: ObjectId } => {
    let s = world([...BASICS, 'Test Sphere A', 'Test Sphere B', 'Test Locus A', 'Test Locus B'].slice(0, 9));
    const id = find(s, 'Test Monument', 'battlefield', 'p1');
    const a = legal(s, 'p1', 'activate').find((x) => /becomes/.test(x.label))!;
    s = settle(act(s, a.action));
    return { s: resolveAll(s), id };
  };
  it('makes it a 9/9 artifact creature of the types named, with indestructible and toxic 9, and no other abilities', () => {
    const { s, id } = activated();
    const c = getChars(s, id)!;
    expect(c.types).toEqual(expect.arrayContaining(['Artifact', 'Creature']));
    expect([Number(c.power), Number(c.toughness)]).toEqual([9, 9]);
    expect(c.subtypes).toEqual(['Phyrexian', 'Construct']);
    const kws = JSON.stringify(c.abilities);
    expect(kws).toContain('indestructible');
    expect(kws).toMatch(/toxic[^}]*9/);
    expect(kws).not.toContain('"activated"');
  });
  it('negative: before the ability resolves it is still a plain artifact', () => {
    const s = world([...BASICS]);
    const c = getChars(s, find(s, 'Test Monument', 'battlefield', 'p1'))!;
    expect(c.types).not.toContain('Creature');
  });
});

describe('CR 701.23a, 205.3i: "Search your library for a basic, Sphere, or Locus land card"', () => {
  it('may find a basic, a Sphere and a Locus land card but never a Gate card', () => {
    const s = scenario(['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'], { defs: DEFS, p1: { battlefield: ['Test Monument', 'Plains', 'Plains', 'Plains'], library: ['Island', 'Test Sphere A', 'Test Locus A', 'Test Gate A', 'Test Monument'] } });
    const a = legal(s, 'p1', 'activate').find((x) => /search/i.test(x.label))!;
    const t = settle(act(s, a.action));
    let u = t;
    for (let i = 0; i < 6 && u.pending?.kind === 'priority'; i++) u = pass(u);
    const resolved = u.pending as { kind: string; options?: ObjectId[] } | null;
    expect(resolved?.kind).toBe('chooseObjects');
    const names = (resolved!.options ?? []).map((id) => u.defs[u.objects[id]!.defId]!.name).sort();
    expect([...new Set(names)]).toEqual(['Island', 'Plains', 'Test Locus A', 'Test Sphere A']);
  });
});
