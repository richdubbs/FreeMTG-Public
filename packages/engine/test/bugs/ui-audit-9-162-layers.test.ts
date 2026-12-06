/**
 * Lasting effects that stack (CR 613): lords and anthems, set-base-power effects, a switch, counters, ability loss, type and colour changes and control
 * changes, each checked against the layer order and timestamps (CR 613.1, 613.4, 613.7, 613.8).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard, getChars } from '../../src/index';
import { advanceTo, castAuto, find, pass, scenario } from '../m3/scenario';

/** Cards that are not in the test fixture, compiled from the card index when it is present (otherwise those tests are skipped). */
const INDEX = fileURLToPath(new URL('../../../../.cache/scryfall/cards.jsonl', import.meta.url));
const extra: CardDef[] = (() => {
  const want = new Set(['Lord of Atlantis', 'Merfolk of the Pearl Trident', 'Turn to Frog', 'Elvish Archdruid', "Akroma's Memorial"]);
  try {
    const out: CardDef[] = [];
    for (const line of readFileSync(INDEX, 'utf8').split('\n')) {
      const name = line.match(/"name":"((?:[^"\\]|\\.)*)"/)?.[1];
      if (name && want.has(name)) { out.push(compileCard(JSON.parse(line) as OracleCard)); want.delete(name); }
    }
    return want.size === 0 ? out : [];
  } catch { return []; }
})();
const withIndex = extra.length > 0 ? it : it.skip;

const BASE = ['Glorious Anthem', 'Humility', 'Opalescence', 'Twisted Image', 'Darksteel Mutation', 'Mycosynth Lattice', "Painter's Servant", 'Control Magic', 'Giant Growth', 'Grizzly Bears', 'Llanowar Elves', 'Wall of Stone', 'Island', 'Forest', 'Plains', 'Serra Angel'];
const tgt = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id }] });
const resolve = (s: GameState) => { for (let i = 0; i < 10 && s.zones.stack.length; i++) s = pass(s); return s; };
const pt = (s: GameState, name: string, owner?: 'p1' | 'p2') => { const c = getChars(s, find(s, name, 'battlefield', owner)); return `${c.power}/${c.toughness}`; };
const chars = (s: GameState, name: string) => getChars(s, find(s, name, 'battlefield'));

describe('layers live check 9-162', () => {
  withIndex('Turn to Frog on a Bears with a +1/+1 counter under Glorious Anthem: 3/3 blue Frog until end of turn, then 4/4 again', () => {
    let s = scenario(BASE, { defs: extra, p1: { battlefield: ['Glorious Anthem', { name: 'Grizzly Bears', counters: { '+1/+1': 1 } }, ...Array(4).fill('Island')], hand: ['Turn to Frog'] } });
    expect(pt(s, 'Grizzly Bears')).toBe('4/4');
    s = resolve(castAuto(s, 'Turn to Frog', { answers: [tgt(find(s, 'Grizzly Bears', 'battlefield'))] }));
    expect(pt(s, 'Grizzly Bears')).toBe('3/3'); // 1/1 (7b) +1 anthem +1 counter (7c)
    expect(chars(s, 'Grizzly Bears').subtypes).toEqual(['Frog']);
    expect(chars(s, 'Grizzly Bears').colors).toEqual(['U']);
    s = advanceTo(s, 2, 'upkeep');
    expect(pt(s, 'Grizzly Bears')).toBe('4/4');
    expect(chars(s, 'Grizzly Bears').subtypes).toEqual(['Bear']);
  });
  it('Opalescence, then Humility: every creature is 1/1, Humility too (later timestamp in 7b)', () => {
    const s = scenario(BASE, { p1: { battlefield: ['Opalescence', 'Humility', 'Serra Angel'] } });
    expect(pt(s, 'Humility')).toBe('1/1');
    expect(pt(s, 'Serra Angel')).toBe('1/1');
    expect(chars(s, 'Serra Angel').keywords ?? []).toEqual([]);
  });
  it('Humility, then Opalescence: Humility is 4/4, other creatures 1/1, Opalescence is no creature', () => {
    const s = scenario(BASE, { p1: { battlefield: ['Humility', 'Opalescence', 'Serra Angel'] } });
    expect(pt(s, 'Humility')).toBe('4/4');
    expect(pt(s, 'Serra Angel')).toBe('1/1');
    expect(chars(s, 'Opalescence').types).not.toContain('Creature');
  });
  it('Humility, Opalescence, a second Humility: the first Humility removes the second one\'s ability in layer 6 (CR 613.8), so the enchantments keep their mana value', () => {
    const s = scenario(BASE, { p1: { battlefield: ['Humility', 'Opalescence', 'Glorious Anthem', 'Humility', 'Grizzly Bears'] } });
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Humility').map((id) => { const c = getChars(s, id); return `${c.power}/${c.toughness}`; })).toEqual(['4/4', '4/4']);
    expect(pt(s, 'Glorious Anthem')).toBe('3/3'); // a creature, so Humility took its +1/+1 ability
    expect(pt(s, 'Grizzly Bears')).toBe('1/1');
  });
  it('Twisted Image on a Wall of Stone with a +1/+1 counter, then Giant Growth: the switch applies last (7d), and both end at end of turn', () => {
    let s = scenario(BASE, { p1: { battlefield: [{ name: 'Wall of Stone', counters: { '+1/+1': 1 } }, ...Array(4).fill('Island'), ...Array(4).fill('Forest')], hand: ['Twisted Image', 'Giant Growth'] } });
    const wall = find(s, 'Wall of Stone', 'battlefield');
    s = resolve(castAuto(s, 'Twisted Image', { answers: [tgt(wall)] }));
    expect(pt(s, 'Wall of Stone')).toBe('9/1');
    s = resolve(castAuto(s, 'Giant Growth', { answers: [tgt(wall)] }));
    expect(pt(s, 'Wall of Stone')).toBe('12/4');
    s = advanceTo(s, 2, 'upkeep');
    expect(pt(s, 'Wall of Stone')).toBe('1/9');
  });
  withIndex('Darksteel Mutation on Lord of Atlantis: a 0/1 Insect artifact creature with indestructible, and the other Merfolk lose the lord\'s bonus', () => {
    let s = scenario(BASE, { defs: extra, p1: { battlefield: ['Lord of Atlantis', 'Merfolk of the Pearl Trident', ...Array(2).fill('Plains')], hand: ['Darksteel Mutation'] } });
    expect(pt(s, 'Merfolk of the Pearl Trident')).toBe('2/2');
    s = resolve(castAuto(s, 'Darksteel Mutation', { answers: [tgt(find(s, 'Lord of Atlantis', 'battlefield'))] }));
    expect(pt(s, 'Lord of Atlantis')).toBe('0/1');
    expect(chars(s, 'Lord of Atlantis').types).toEqual(['Artifact', 'Creature']);
    expect(chars(s, 'Lord of Atlantis').subtypes).toEqual(['Insect']);
    expect(pt(s, 'Merfolk of the Pearl Trident')).toBe('1/1');
  });
  it('Mycosynth Lattice: a creature is also an artifact and colorless', () => {
    const s = scenario(BASE, { p1: { battlefield: ['Mycosynth Lattice', 'Grizzly Bears'] } });
    expect(chars(s, 'Grizzly Bears').types).toContain('Artifact');
    expect(chars(s, 'Grizzly Bears').colors).toEqual([]);
  });
  withIndex("Control Magic on the opponent's Llanowar Elves: Elvish Archdruid now pumps it (CR 613.2 control before 613.4c)", () => {
    let s = scenario(BASE, { defs: extra, p1: { battlefield: ['Elvish Archdruid', ...Array(4).fill('Island')], hand: ['Control Magic'] }, p2: { battlefield: ['Llanowar Elves'] } });
    expect(pt(s, 'Llanowar Elves', 'p2')).toBe('1/1');
    s = resolve(castAuto(s, 'Control Magic', { answers: [tgt(find(s, 'Llanowar Elves', 'battlefield'))] }));
    expect(getChars(s, find(s, 'Llanowar Elves', 'battlefield')).controller).toBe('p1');
    expect(pt(s, 'Llanowar Elves')).toBe('2/2');
  });
  withIndex("Akroma's Memorial and Humility: the later timestamp wins in layer 6", () => {
    let s = scenario(BASE, { defs: extra, p1: { battlefield: ["Akroma's Memorial", 'Grizzly Bears', 'Humility'] } });
    expect(chars(s, 'Grizzly Bears').keywords ?? []).toEqual([]);
    s = scenario(BASE, { defs: extra, p1: { battlefield: ['Humility', "Akroma's Memorial", 'Grizzly Bears'] } });
    expect((chars(s, 'Grizzly Bears').keywords ?? []).map((k) => (k as { keyword: string }).keyword)).toContain('flying');
    expect(pt(s, 'Grizzly Bears')).toBe('1/1');
  });
});
