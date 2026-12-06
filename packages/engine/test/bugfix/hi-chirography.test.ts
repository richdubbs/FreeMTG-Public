import { describe, expect, it } from 'vitest';
import { applyAction, createGame, type GameState } from '../../src/index';
import { historyPatternForms } from '../../src/rules/history';
import { capabilitiesOfDef } from '../../src/model/cap-walk';
import { ENGINE_CAPABILITIES } from '../../src/model/capabilities';
import { compiledDef, compiledDefs } from '../fixtures';
import { clone } from '../../src/util/clone';
import { scenario, castAuto, find, findAll, put } from '../m3/scenario';

/**
 * Intermediate Chirography (p1) at level 3 and Grizzly Bears (of `bears`), with a +1/+1 counter or an Aura / Equipment of `by` attached; Lightning Bolt kills the
 * Bears, then the turn is passed until the next turn begins (the end step's trigger resolved).
 */
function boltBears(o: { counter?: true; attach?: string; by?: 'p1' | 'p2'; bears?: 'p1' | 'p2' } = {}): GameState {
  const bears = o.bears ?? 'p1';
  const extra = o.attach !== undefined ? [o.attach] : [];
  const by = o.by ?? 'p1';
  let s = scenario(['Intermediate Chirography', 'Mountain', 'Lightning Bolt', 'Grizzly Bears', ...extra], { stops: { fullControl: true },
    p1: { hand: ['Lightning Bolt'], battlefield: ['Intermediate Chirography', 'Mountain', ...(bears === 'p1' ? ['Grizzly Bears'] : [])] },
    p2: { battlefield: bears === 'p2' ? ['Grizzly Bears'] : [] } });
  s.objects[find(s, 'Intermediate Chirography', 'battlefield')]!.classLevel = 3;
  const b = find(s, 'Grizzly Bears', 'battlefield', bears);
  if (o.counter) s.objects[b]!.counters = { '+1/+1': 1 };
  if (o.attach !== undefined) s.objects[put(s, by, 'battlefield', o.attach)]!.attachedTo = b;
  s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: b }] }] });
  for (let n = 0; n < 40 && s.pending && s.turn.number === 1; n++) s = applyAction(s, { type: 'pass', player: (s.pending as { player: 'p1' | 'p2' }).player }).state;
  expect(s.turn.number).toBe(2);
  expect(findAll(s, 'Grizzly Bears', 'graveyard', bears).length).toBe(1);
  return s;
}
const inklings = (s: GameState): number => findAll(s, 'Inkling Token', 'battlefield', 'p1').length;

describe('"if a modified creature died under your control this turn" (CR 700.9, 603.10a)', () => {
  it('a creature with no counter and nothing attached that died is not modified: no throw, no Inkling', () => {
    let s: GameState | undefined;
    expect(() => { s = boltBears(); }).not.toThrow();
    expect(inklings(s!)).toBe(0);
  });
  it('a creature that died with a +1/+1 counter on it was modified: the end step makes an Inkling', () => {
    expect(inklings(boltBears({ counter: true }))).toBe(1);
  });
  it('equipped, or enchanted by an Aura its controller controls, is modified; enchanted by an Aura of an opponent is not (CR 700.9)', () => {
    expect(inklings(boltBears({ attach: 'Bonesplitter' }))).toBe(1);
    expect(inklings(boltBears({ attach: 'Pacifism' }))).toBe(1);
    expect(inklings(boltBears({ attach: 'Pacifism', by: 'p2' }))).toBe(0);
  });
  it('a modified creature of an opponent that died is not one that died under your control', () => {
    expect(inklings(boltBears({ counter: true, bears: 'p2' }))).toBe(0);
  });
  it('the history answers "modified" only for a zone change from the battlefield; a counted number of counters stays unanswerable', () => {
    expect(historyPatternForms({ ev: 'zoneChange', subject: { modified: true, types: ['Creature'] }, from: 'battlefield', to: 'graveyard' })).toEqual([]);
    expect(historyPatternForms({ ev: 'zoneChange', subject: { modified: true } })).toEqual(['feature:history.pattern.modified']);
    expect(historyPatternForms({ ev: 'damage', source: { modified: true } })).toEqual(['feature:history.pattern.modified']);
    expect(historyPatternForms({ ev: 'zoneChange', subject: { counters: { kind: '+1/+1', cmp: { op: '>=', value: 2 } } } as never })).toEqual(['feature:history.pattern.counters']);
  });
  it('the capability walker makes a history question the facts cannot answer manual (a form no engine advertises)', () => {
    // the level 3 ability of the card, with the subject (and zone) of its history question replaced
    const level3 = (compiledDef('Intermediate Chirography').faces[0]!.abilities[2] as unknown as { abilities: Record<string, unknown>[] }).abilities[0]!;
    const cond = (subject: object, from?: string): unknown => ({ ...level3, interveningIf: { cond: 'happened', event: { ev: 'zoneChange', subject, ...(from ? { from } : {}), to: 'graveyard' }, scope: 'turn' } });
    const count = (event: object): unknown => ({ ...level3, interveningIf: { cond: 'compare', left: { q: 'happenedCount', event, scope: 'turn' }, op: '>=', right: 1 } });
    const gap = 'feature:history.pattern.unanswerable';
    expect(ENGINE_CAPABILITIES.has(gap)).toBe(false);
    expect(capabilitiesOfDef(cond({ types: ['Creature'], modified: true }, 'battlefield'))).not.toContain(gap);
    expect(capabilitiesOfDef(cond({ types: ['Creature'], modified: true }))).toContain(gap);
    expect(capabilitiesOfDef(cond({ types: ['Creature'], tapped: true }, 'battlefield'))).toContain(gap);
    expect(capabilitiesOfDef(cond({ counters: { kind: '+1/+1', cmp: { op: '>=', value: 2 } } }, 'battlefield'))).toContain(gap);
    expect(capabilitiesOfDef(count({ ev: 'damage', source: { modified: true } }))).toContain(gap);
    expect(capabilitiesOfDef(count({ ev: 'damage', source: { types: ['Creature'] } }))).not.toContain(gap);
    expect(capabilitiesOfDef(cond({ types: ['Creature'], chosen: { quality: 'cardName', link: 'l0' } }, 'battlefield'))).toContain(gap);
    // prowl: a creature that shared a creature type with this spell (answered from the spell's own types)
    expect(capabilitiesOfDef(cond({ types: ['Creature'], sharesWith: { with: { ref: 'self' }, quality: 'creatureType' } }, 'battlefield'))).not.toContain(gap);
    expect(capabilitiesOfDef(cond({ types: ['Creature'], sharesWith: { with: { ref: 'self' }, quality: 'color' } }, 'battlefield'))).toContain(gap);
    expect(compiledDef('Intermediate Chirography').automation.level).toBe('full');
  });
  it('a permanent of a player who leaves the game keeps what was attached to it in its last known information (CR 800.4a, 603.10a)', () => {
    const deck = Array(40).fill('Plains') as string[];
    let s = clone(createGame({ seed: 'leave', players: ['Alice', 'Bob', 'Cara'].map((name) => ({ name, deck })), defs: compiledDefs(['Intermediate Chirography', 'Grizzly Bears', 'Plains']),
      options: { startingPlayer: 'p1', skipMulligans: true, multiplayer: { variant: 'freeForAll', attack: 'multiple' } } }));
    put(s, 'p1', 'battlefield', 'Intermediate Chirography');
    put(s, 'p2', 'battlefield', { name: 'Grizzly Bears', counters: { '+1/+1': 1 } });
    const b = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = applyAction(s, { type: 'concede', player: 'p2' }).state;
    expect(s.objects[b]).toBeUndefined();
    expect(s.lki[b]?.attached?.modified).toBe(true);
  });
});
