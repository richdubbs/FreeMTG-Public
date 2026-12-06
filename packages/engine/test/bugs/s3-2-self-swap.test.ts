/**
 * The render gate refuses a model in which one reference to a target, a found object or an event object is replaced by the object
 * itself, when the printed text names that other object there (CR 608.2c, 201.5; the unique-candidate rule): a repeated reference to
 * the object itself after another singular object was named is "~", not "it".
 */
import { describe, expect, it } from 'vitest';
import { renderGate } from '../../src/index';
import { compiledDef } from '../fixtures';

type Path = (string | number)[];
const isSwappable = (v: any): boolean => v !== null && typeof v === 'object' && (v.ref === 'target' || v.ref === 'bound' || v.ref === 'event');

function refPaths(o: any, at: Path = [], out: Path[] = []): Path[] {
  if (o === null || typeof o !== 'object') return out;
  if (isSwappable(o) && at.length > 0) out.push(at);
  for (const [k, v] of Object.entries(o)) refPaths(v, [...at, Array.isArray(o) ? Number(k) : k], out);
  return out;
}

function acceptedSwaps(name: string): { gated: number; accepted: string[] } {
  const d: any = compiledDef(name);
  const faces = d.faces ?? [d];
  const out: string[] = [];
  let gated = 0;
  for (const f of faces) {
    const ctx = { selfNames: [f.name ?? name, 'this token'], selfTypes: [...(f.types ?? d.types ?? []), ...(f.subtypes ?? d.subtypes ?? [])] } as any;
    for (const ab of f.abilities ?? []) {
      if (ab.kind === 'keyword' || typeof ab.text !== 'string') continue;
      const lines = String(ab.text).split('\n');
      if (!renderGate(ab, lines, ctx).ok) continue;
      gated++;
      for (const p of refPaths(ab)) {
        const a = JSON.parse(JSON.stringify(ab));
        const parent = p.slice(0, -1).reduce((x: any, k) => x[k], a);
        parent[p[p.length - 1]!] = { ref: 'self' };
        let ok = false;
        try { ok = renderGate(a, lines, ctx).ok; } catch { ok = false; }
        if (ok) out.push(p.join('.'));
      }
    }
  }
  return { gated, accepted: out };
}

// every single swap is refused
const CARDS = ['Captain Marvel, Shooting Star', 'Arbalest Engineers', 'General Tazri', 'Complicate', 'Sage-Eye Avengers', 'Sensational Spider-Man',
  // "~ deals ... damage to it" aimed at ~ ("itself" in English), "its controller" of ~ after a target, an object in a player's place, the player of "it connives",
  // "that player's next end step" of ~'s owner after a target
  'Electrostatic Bolt', 'Purifying Dragon', 'Essence Backlash', 'Fractured Identity', 'Sawtusk Demolisher', 'Forbidden Ritual', 'Tyrant of Discord', 'Kamiz, Obscura Oculus', 'The Eternal Wanderer'];
// these swaps are refused (the card has others the gate still accepts)
const SWAPS: [string, string][] = [['Electrostatic Bolt', 'effect.steps.0.cond.object']];

describe('a reference to the object itself in place of another named object', () => {
  for (const name of CARDS) {
    it(`${name}: no single swap to the object itself passes the gate`, () => {
      const r = acceptedSwaps(name);
      expect(r.gated).toBeGreaterThan(0);
      expect(r.accepted).toEqual([]);
    });
  }
  for (const [name, path] of SWAPS) {
    it(`${name}: ${path} swapped to the object itself is refused`, () => {
      const r = acceptedSwaps(name);
      expect(r.gated).toBeGreaterThan(0);
      expect(r.accepted).not.toContain(path);
    });
  }
});

const creatureTarget = { id: 't0', kind: 'object', min: 1, max: 1, text: 'target creature', filter: { types: ['Creature'] } };
const isArtifactCreature = (object: unknown) => ({ cond: 'matches', object, filter: { allTypes: ['Artifact', 'Creature'] } });
const t0 = { ref: 'target', id: 't0' };
const self = { ref: 'self' };
const gate = (ab: any, text: string, types: string[]) => renderGate({ ...ab, text }, [text], { selfNames: ['Test Card'], selfTypes: types } as any).ok;

describe('the object itself in a condition after a named target', () => {
  it('"~ deals 3 damage to target creature if it\'s an artifact creature": "it" is the target, said in printed order', () => {
    const text = "~ deals 1 damage to you. ~ deals 3 damage to target creature if it's an artifact creature.";
    const model = (object: unknown) => ({ kind: 'spell', effect: { targets: [creatureTarget], steps: [
      { op: 'damage', source: self, to: { ref: 'you' }, amount: 1 },
      { op: 'if', cond: isArtifactCreature(object), then: [{ op: 'damage', source: self, to: t0, amount: 3 }] },
    ] } });
    for (const types of [['Instant'], ['Creature']]) expect(gate(model(self), text, types)).toBe(false);
  });
  it('an instant or sorcery with a subtype is a spell too: the target is a rival of "it"', () => {
    const text = "~ deals 2 damage to target creature. If it's an artifact creature, ~ deals 4 damage to it instead.";
    const model = (object: unknown) => ({ kind: 'spell', effect: { targets: [creatureTarget], steps: [
      { op: 'if', cond: isArtifactCreature(object), then: [{ op: 'damage', source: self, to: t0, amount: 4 }], else: [{ op: 'damage', source: self, to: t0, amount: 2 }] },
    ] } });
    for (const types of [['Instant'], ['Instant', 'Arcane'], ['Sorcery', 'Lesson'], ['Kindred', 'Instant', 'Elf']]) expect(gate(model(self), text, types)).toBe(false);
  });
});

describe('"it" right after a condition about the spell\'s own cast is the spell (CR 608.2c, 702.174k)', () => {
  const model = (cond: unknown) => ({ kind: 'spell', effect: { targets: [creatureTarget], steps: [
    { op: 'damage', source: self, to: t0, amount: 2 },
    { op: 'if', cond, then: [{ op: 'damage', source: self, to: { ref: 'you' }, amount: 2 }] },
  ] } });
  it('"If the gift was promised, it also deals 2 damage to you." after a target creature passes the gate', () => {
    const text = '~ deals 2 damage to target creature. If the gift was promised, it also deals 2 damage to you.';
    expect(gate(model({ cond: 'wasCast', kicked: 'gift' }), text, ['Instant'])).toBe(true);
  });
  it('the same words do not pass for a condition that is not about the cast', () => {
    const text = '~ deals 2 damage to target creature. If you control an artifact, it also deals 2 damage to you.';
    expect(gate(model({ cond: 'controls', who: { ref: 'you' }, filter: { types: ['Artifact'] } }), text, ['Instant'])).toBe(false);
  });
});

describe('"their next upkeep" after "under its owner\'s control" of the object itself (CR 603.7, 608.2c)', () => {
  const text = "When ~ dies, exile target card from a graveyard. Return ~ to the battlefield tapped under its owner's control at the beginning of their next upkeep.";
  const model = (whose: unknown) => ({ kind: 'triggered', trigger: { on: [{ ev: 'zoneChange', subject: { self: true }, from: 'battlefield', to: 'graveyard' }] }, effect: {
    targets: [{ id: 't0', kind: 'object', min: 1, max: 1, text: 'target card from a graveyard', filter: { zone: 'graveyard', isCard: true } }],
    steps: [
      { op: 'move', what: t0, to: { zone: 'exile' } },
      { op: 'delay', when: { at: 'step', step: 'upkeep', next: true, whose }, do: [{ op: 'move', what: { ref: 'event', role: 'subject' }, to: { zone: 'battlefield', controller: 'owner', tapped: true } }] },
    ],
  } });
  it('is the owner of the object itself even after a target was named', () => {
    expect(gate(model({ ref: 'ownerOf', object: self }), text, ['Creature', 'Zombie'])).toBe(true);
  });
});
