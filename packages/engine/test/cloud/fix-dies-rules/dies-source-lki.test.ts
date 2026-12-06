/**
 * CR 608.2h, 113.7a, 603.10a (cited from memory, unverified): "When this creature dies / leaves the battlefield, it deals damage" is dealt by the creature as it
 * last existed on the battlefield: its keywords (deathtouch, lifelink, infect, wither from an Equipment, CR 702.2e, 702.15d, 702.90d, 702.80c), its controller
 * (a stolen creature, CR 702.15b), its colour; a token that ceased to exist (CR 111.7, 704.5d) is still that source. Real cards; the ones the fixture lacks are
 * copied from the Scryfall index (oracle.ts).
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { answer, castAuto, find, life, scenario } from '../../m3/scenario';
import { activate, resolveAll, target } from '../../m5/cr-examples/helpers';
import { def, defs, full } from './oracle';

const yes = { kind: 'yesNo' as const, yes: true };
const poison = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.poison;
const gy = (s: GameState, p: 'p1' | 'p2'): string[] => s.zones.graveyard[p]!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const logs = (s: GameState): string[] => s.log.map((l) => l.text);
const equip = (s: GameState, equipment: string, to: ObjectId): GameState => resolveAll(activate(s, find(s, equipment, 'battlefield'), [target(to)]));

describe('the cards compile fully', () => {
  it.each(['Goblin Arsonist', 'Basilisk Collar', 'Blight Sickle', 'Grafted Exoskeleton', 'Spitebellows', 'Torbran, Thane of Red Fell', 'Cackling Counterpart', 'Juri, Master of the Revue'])('%s', (n) => {
    expect(full(def(n))).toBe(true);
  });
});

describe('CR 608.2h, 702.2e, 702.15d: a dies trigger deals damage with the deathtouch and lifelink the creature had as it died', () => {
  it('Goblin Arsonist with Basilisk Collar: Serra Angel dies, Alice gains 1', () => {
    let s = scenario(['Serra Angel', 'Murder', 'Swamp'], { defs: defs('Basilisk Collar', 'Goblin Arsonist'),
      p1: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Basilisk Collar', 'Goblin Arsonist'] }, p2: { battlefield: ['Serra Angel'] } });
    const ars = find(s, 'Goblin Arsonist', 'battlefield');
    s = equip(s, 'Basilisk Collar', ars);
    s = castAuto(s, 'Murder', { answers: [target(ars)] });
    s = resolveAll(s, [target(find(s, 'Serra Angel', 'battlefield')), yes]);
    expect(gy(s, 'p2')).toContain('Serra Angel');
    expect(life(s, 'p1')).toBe(21);
  });
  it('Juri, Master of the Revue with Basilisk Collar at Bob: Alice gains 1', () => {
    let s = scenario(['Murder', 'Swamp', 'Mountain'], { defs: defs('Basilisk Collar', 'Juri, Master of the Revue'),
      p1: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Basilisk Collar', 'Juri, Master of the Revue'] } });
    const juri = find(s, 'Juri, Master of the Revue', 'battlefield');
    s = equip(s, 'Basilisk Collar', juri);
    s = castAuto(s, 'Murder', { answers: [target(juri)] });
    s = resolveAll(s, [target('p2')]);
    expect([life(s, 'p1'), life(s, 'p2')]).toEqual([21, 19]);
  });
});

describe('CR 608.2h, 702.90b, 702.80a: infect and wither from an Equipment', () => {
  it('Grafted Exoskeleton: the Arsonist gives Bob a poison counter, no life loss', () => {
    let s = scenario(['Grafted Exoskeleton', 'Murder', 'Swamp'], { defs: defs('Goblin Arsonist'),
      p1: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Grafted Exoskeleton', 'Goblin Arsonist'] } });
    const ars = find(s, 'Goblin Arsonist', 'battlefield');
    s = equip(s, 'Grafted Exoskeleton', ars);
    s = castAuto(s, 'Murder', { answers: [target(ars)] });
    s = resolveAll(s, [target('p2'), yes]);
    expect([life(s, 'p2'), poison(s, 'p2')]).toEqual([20, 1]);
  });
  it('Blight Sickle: Serra Angel gets a -1/-1 counter and no damage', () => {
    let s = scenario(['Serra Angel', 'Murder', 'Swamp'], { defs: defs('Goblin Arsonist', 'Blight Sickle'),
      p1: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Blight Sickle', 'Goblin Arsonist'] }, p2: { battlefield: ['Serra Angel'] } });
    const ars = find(s, 'Goblin Arsonist', 'battlefield');
    s = equip(s, 'Blight Sickle', ars);
    s = castAuto(s, 'Murder', { answers: [target(ars)] });
    const ang = find(s, 'Serra Angel', 'battlefield');
    s = resolveAll(s, [target(ang), yes]);
    const o = s.objects[ang]!;
    expect([o.damage ?? 0, o.counters?.['-1/-1'] ?? 0]).toEqual([0, 1]);
  });
});

describe('CR 608.2h, 702.15b: a stolen creature deals its dies-trigger damage as the source its last controller controlled', () => {
  const stolen = (extra: string[], p2: string[]) => {
    let s = scenario(['Act of Treason', 'Murder', 'Swamp', 'Mountain'], { defs: defs('Goblin Arsonist', ...extra),
      p1: { hand: ['Act of Treason', 'Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', ...extra.filter((n) => n === 'Torbran, Thane of Red Fell')] },
      p2: { battlefield: ['Goblin Arsonist', ...p2] } });
    const ars = find(s, 'Goblin Arsonist', 'battlefield');
    s = resolveAll(castAuto(s, 'Act of Treason', { answers: [target(ars)] }));
    return resolveAll(castAuto(s, 'Murder', { answers: [target(ars)] }), [target('p2'), yes]);
  };
  it('Torbran, Thane of Red Fell adds 2: Bob loses 3', () => {
    expect(life(stolen(['Torbran, Thane of Red Fell'], []), 'p2')).toBe(17);
  });
  it('Protection of the Hekma prevents 1 of it: Bob stays at 20', () => {
    expect(life(stolen(['Protection of the Hekma'], ['Protection of the Hekma']), 'p2')).toBe(20);
  });
  it('Phyrexian Obliterator dealt the damage: Alice, the source\'s controller, sacrifices, not Bob', () => {
    let s = scenario(['Act of Treason', 'Murder', 'Swamp', 'Mountain'], { defs: defs('Goblin Arsonist', 'Phyrexian Obliterator'),
      p1: { hand: ['Act of Treason', 'Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'] },
      p2: { battlefield: ['Goblin Arsonist', 'Phyrexian Obliterator', 'Swamp'] } });
    const ars = find(s, 'Goblin Arsonist', 'battlefield');
    s = resolveAll(castAuto(s, 'Act of Treason', { answers: [target(ars)] }));
    const ob = find(s, 'Phyrexian Obliterator', 'battlefield');
    s = resolveAll(castAuto(s, 'Murder', { answers: [target(ars)] }), [target(ob), yes]);
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      const p = s.pending as unknown as { kind: string; player: string; options?: string[] };
      expect(p.player).toBe('p1');
      s = answer(s, { kind: 'chooseObjects', ids: [p.options![0]!] } as DecisionAnswer);
      s = resolveAll(s);
    }
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2').length).toBe(2);
    expect(s.zones.graveyard.p1!.length).toBe(3); // Act of Treason, Murder and the sacrificed permanent
  });
  it('Piru, the Volatile stolen: Alice, its controller as it died, gains the lifelink', () => {
    let s = scenario(['Act of Treason', 'Murder', 'Swamp', 'Mountain', 'Grizzly Bears'], { defs: defs('Piru, the Volatile'),
      p1: { hand: ['Act of Treason', 'Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Grizzly Bears'] },
      p2: { battlefield: ['Piru, the Volatile', 'Grizzly Bears'] } });
    const piru = find(s, 'Piru, the Volatile', 'battlefield');
    s = resolveAll(castAuto(s, 'Act of Treason', { answers: [target(piru)] }));
    s = resolveAll(castAuto(s, 'Murder', { answers: [target(piru)] }));
    expect([life(s, 'p1'), life(s, 'p2')]).toEqual([34, 20]);
  });
});

describe('CR 608.2h, 111.7: a token that ceased to exist is still the source of its dies-trigger damage', () => {
  it('a token copy of Goblin Arsonist with Torbran: the log names it, Bob loses 3', () => {
    let s = scenario(['Murder', 'Swamp', 'Island'], { defs: defs('Cackling Counterpart', 'Goblin Arsonist', 'Torbran, Thane of Red Fell'),
      p1: { hand: ['Cackling Counterpart', 'Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Island', 'Island', 'Island', 'Goblin Arsonist', 'Torbran, Thane of Red Fell'] } });
    const ars = find(s, 'Goblin Arsonist', 'battlefield');
    s = resolveAll(castAuto(s, 'Cackling Counterpart', { answers: [target(ars)] }));
    const tok = s.zones.battlefield.filter((id) => id !== ars && s.defs[s.objects[id]!.defId]!.name === 'Goblin Arsonist')[0]!;
    s = resolveAll(castAuto(s, 'Murder', { answers: [target(tok)] }), [target('p2'), yes]);
    expect(logs(s).some((l) => l.startsWith('Something deals'))).toBe(false);
    expect(life(s, 'p2')).toBe(17);
  });
});

describe('CR 608.2h, 603.10a: a leaves-the-battlefield trigger reads the source as it last existed when it is exiled too', () => {
  it('Spitebellows with Basilisk Collar under Swords to Plowshares: Alice gains the 6 of lifelink', () => {
    let s = scenario(['Swords to Plowshares', 'Serra Angel', 'Plains', 'Mountain'], { defs: defs('Basilisk Collar', 'Spitebellows'),
      p1: { hand: ['Swords to Plowshares'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Mountain', 'Mountain', 'Basilisk Collar', 'Spitebellows'] },
      p2: { battlefield: ['Serra Angel'] } });
    const sp = find(s, 'Spitebellows', 'battlefield');
    s = equip(s, 'Basilisk Collar', sp);
    const ang = find(s, 'Serra Angel', 'battlefield');
    s = resolveAll(castAuto(s, 'Swords to Plowshares', { answers: [target(sp)] }), [target(ang)]);
    expect(life(s, 'p1')).toBe(32);
  });
});

describe('CR 702.16e, 608.2h: a player\'s protection judges a dies-trigger source by its last known information', () => {
  const scorpionDies = (protector: string, name?: string): GameState => {
    let s = scenario(['Murder', 'Swamp', 'Runed Halo', 'Plains'], { defs: defs('Serrated Scorpion', 'Absolute Virtue'),
      p1: { hand: ['Murder', ...(protector === 'Runed Halo' ? ['Runed Halo'] : [])], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Plains', 'Plains', ...(protector === 'Absolute Virtue' ? ['Absolute Virtue'] : [])] },
      p2: { battlefield: ['Serrated Scorpion'] } });
    if (name !== undefined) s = answer(resolveAll(castAuto(s, 'Runed Halo')), { kind: 'chooseName', name });
    return resolveAll(castAuto(s, 'Murder', { answers: [target(find(s, 'Serrated Scorpion', 'battlefield'))] }));
  };
  it('Absolute Virtue: Serrated Scorpion\'s 2 damage is stopped', () => {
    expect(life(scorpionDies('Absolute Virtue'), 'p1')).toBe(20);
  });
  it('Runed Halo naming Serrated Scorpion: its 2 damage is stopped', () => {
    expect(life(scorpionDies('Runed Halo', 'Serrated Scorpion'), 'p1')).toBe(20);
  });
  it('no protection (control): Alice takes the 2', () => {
    expect(life(scorpionDies('none'), 'p1')).toBe(18);
  });
});
