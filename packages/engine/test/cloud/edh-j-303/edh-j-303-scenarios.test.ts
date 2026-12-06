/**
 * Round edh-j-303: the behaviour it added, played through the engine with synthetic cards (invented names, the printed wordings), compiled by the game's default
 * compiler, in four-player games.
 *
 *   CR 608.2b, 202.3, 400.7, 603.7, 506.4, 510.1 (cites from memory, unverified)   Sphere of Annihilation; Delif's Cube
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';
import { answer, pass } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
import { card, full } from '../cmd3/helpers';
import { activate, bfOf, run } from './helpers';

const SPHERE = card('Orb of Voiding', 'Artifact', 'This artifact enters with X void counters on it.\nAt the beginning of your upkeep, exile this artifact, all creatures and planeswalkers with mana value less than or equal to the number of void counters on it, and all creature and planeswalker cards in graveyards with mana value less than or equal to the number of void counters on it.', undefined, '{X}{X}');
const SMALL = card('Testmouse', 'Creature — Mouse', '', ['1', '1'], '{2}');
const MID = card('Testcrab', 'Creature — Crab', '', ['2', '2'], '{3}');
const BIG = card('Testwyrm', 'Creature — Wyrm', '', ['5', '5'], '{5}');
const TINY = card('Testgnat', 'Creature — Insect', '', ['1', '1'], '{1}');
const WALKER = card('Testwalker', 'Legendary Planeswalker — Test', '', undefined, '{3}');

describe('CR 608.2b, 608.2h, 202.3, 400.7: Sphere of Annihilation ("exile this artifact, all creatures and planeswalkers with mana value less than or equal to the number of void counters on it, and all ... cards in graveyards ...")', () => {
  it('compiles full', () => expect(full(SPHERE)).toBe(true));
  const upkeep = (s: GameState): GameState => run(s, { until: (x) => x.turn.number === 5 && x.turn.step === 'draw' });
  const start = (): GameState => {
    const s = structuredClone(mpScenario({ defs: [SPHERE, SMALL, MID, BIG, WALKER, TINY], zones: {
      p1: { battlefield: ['Orb of Voiding', 'Testmouse', 'Testwyrm', 'Testgnat'], graveyard: ['Testcrab', 'Testwyrm'] },
      p2: { battlefield: ['Testcrab', 'Testwalker'], graveyard: ['Testmouse'] },
    } }));
    s.objects[bfOf(s, SPHERE.id, 'p1')[0]!]!.counters['void'] = 3;
    return s;
  };
  const inZone = (s: GameState, zone: 'battlefield' | 'exile', defId: string): number => (zone === 'battlefield' ? s.zones.battlefield : (s.zones.exile as unknown as string[])).filter((id) => s.objects[id]?.defId === defId).length;
  it('with 3 void counters: the artifact, every creature and planeswalker of mana value 3 or less (any controller) and every such card in any graveyard are exiled; larger ones stay', () => {
    const s = upkeep(start());
    expect(bfOf(s, SPHERE.id).length).toBe(0);
    expect(bfOf(s, SMALL.id).length).toBe(0);
    expect(bfOf(s, MID.id).length).toBe(0);
    expect(bfOf(s, WALKER.id).length).toBe(0);
    expect(bfOf(s, BIG.id, 'p1').length).toBe(1);
    expect(s.zones.graveyard['p1']!.map((id) => s.objects[id]!.defId).sort()).toEqual([BIG.id]);
    expect(s.zones.graveyard['p2']!.length).toBe(0);
  });
  it('with 1 void counter: only mana value 1 or less would go: the creatures stay, the artifact is exiled alone (the count is read before it leaves)', () => {
    const s0 = start();
    s0.objects[bfOf(s0, SPHERE.id, 'p1')[0]!]!.counters['void'] = 1;
    const s = upkeep(s0);
    expect(bfOf(s, SPHERE.id).length).toBe(0);
    expect(bfOf(s, TINY.id).length).toBe(0); // mana value 1 <= the 1 counter it had when the trigger resolved
    expect(bfOf(s, SMALL.id).length).toBe(1);
    expect(bfOf(s, MID.id, 'p2').length).toBe(1);
    expect(s.zones.graveyard['p1']!.length).toBe(2);
  });
});

const CUBE = card('Delta Cube', 'Artifact', '{2}, {T}: This turn, when target creature you control attacks and isn\'t blocked, it assigns no combat damage this turn and you put a cube counter on this artifact.\n{2}, Remove a cube counter from this artifact: Regenerate target creature.');
const BEAR = card('Plain Bear', 'Creature — Bear', '', ['2', '2']);
const RAM = card('Hasty Testram', 'Creature — Ram', 'Haste', ['3', '3'], '{3}');

describe('CR 603.7, 506.4, 510.1, 122.1: Delif\'s Cube (an unblocked attacker deals no combat damage and the Cube gets a cube counter)', () => {
  it('compiles full', () => expect(full(CUBE)).toBe(true));
  const setup = (): GameState => mpScenario({ defs: [CUBE, RAM, BEAR], cards: ['Swamp'], zones: {
    p1: { battlefield: ['Delta Cube', 'Hasty Testram', 'Hasty Testram', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Plain Bear'] },
  } });
  const attack = (s0: GameState, who: string[], block = false): GameState => {
    let s = toDeclareAttackers(s0);
    s = declareAttackers(s, who.map((id) => [id, 'p2'] as [string, string]));
    for (let i = 0; i < 100 && s.turn.step !== 'end' && s.turn.step !== 'main2'; i++) {
      if (s.pending?.kind === 'declareBlockers') {
        const bear = bfOf(s, BEAR.id, 'p2')[0]!;
        s = answer(s, { kind: 'declareBlockers', blocks: block ? [{ blocker: bear, attacker: who[0]! }] : [] } as never);
        continue;
      }
      if (s.pending?.kind === 'priority') s = pass(s); else s = run(s, { noPass: true });
    }
    return s;
  };
  const armed = (s0: GameState, target: string): GameState => run(activate(s0, bfOf(s0, CUBE.id, 'p1')[0]!, /^\{2\}, \{T\}: This turn/i), { targets: [target] });
  it('armed, the target attacks unblocked: no combat damage and one cube counter on the Cube (CR 510.1)', () => {
    let s = setup();
    const [a] = bfOf(s, RAM.id, 'p1');
    s = armed(s, a!);
    s = attack(s, [a!]);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(s.objects[bfOf(s, CUBE.id, 'p1')[0]!]!.counters['cube']).toBe(1);
  });
  it('not armed: the attacker deals its damage and there is no counter', () => {
    const s0 = setup();
    const [a] = bfOf(s0, RAM.id, 'p1');
    const s = attack(s0, [a!]);
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(s.objects[bfOf(s, CUBE.id, 'p1')[0]!]!.counters['cube'] ?? 0).toBe(0);
  });
  it('armed for one creature: another unblocked attacker still deals its damage and gives no counter', () => {
    let s = setup();
    const [a, b] = bfOf(s, RAM.id, 'p1');
    s = armed(s, a!);
    s = attack(s, [a!, b!]);
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(s.objects[bfOf(s, CUBE.id, 'p1')[0]!]!.counters['cube']).toBe(1);
  });
  it('armed, the target is blocked: no counter (it did not attack unblocked)', () => {
    let s = setup();
    const [a] = bfOf(s, RAM.id, 'p1');
    s = armed(s, a!);
    s = attack(s, [a!], true);
    expect(s.objects[bfOf(s, CUBE.id, 'p1')[0]!]!.counters['cube'] ?? 0).toBe(0);
  });
});
