/**
 * edh-h-47 (Commander group F, round edh-h-47): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * design 6.10). Alice (p1) controls the card under test. CR cites are from memory: unverified.
 *
 *   CR 702.154a, 508.1, 603.4   "Whenever a creature you control attacks, if it enlisted a creature this combat, the creature that attacked gains double strike until end of turn.
 *                                If that creature's power is 4 or greater, draw a card." (Aradesh, the Founder)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { getChars } from '../../../src/index';
import { find, scenario } from '../../m3/scenario';
import { card, full, settle, resolveAll } from '../cmd3/helpers';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

describe('CR 702.154a, 508.1, 603.4: "Whenever a creature you control attacks, if it enlisted a creature this combat, the creature that attacked gains double strike until end of turn. If that creature\'s power is 4 or greater, draw a card." (Aradesh, the Founder)', () => {
  const ARA = card('Test Founder', 'Legendary Creature — Human Soldier', "Whenever a creature you control attacks, if it enlisted a creature this combat, the creature that attacked gains double strike until end of turn. If that creature's power is 4 or greater, draw a card.", ['2', '2']);
  const GUARD = card('Test Enlister', 'Creature — Human Soldier', 'Enlist', ['4', '4']);
  const SMALL = card('Test Small', 'Creature — Human Soldier', 'Enlist', ['2', '2']);
  const PLAIN = card('Test Plain', 'Creature — Human Soldier', '', ['2', '2']);
  const PAL = card('Test Pal', 'Creature — Human', '', ['2', '2']);
  const BIG = card('Test Big', 'Creature — Human', '', ['3', '3']);
  const hasDS = (s: GameState, id: ObjectId): boolean => getChars(s, id)!.keywords.some((k) => k.keyword === 'double strike');
  const run = (who: 'Test Enlister' | 'Test Small' | 'Test Plain', yes: boolean, pal: string): { s: GameState; id: ObjectId; other: ObjectId } => {
    const s0 = scenario([], { defs: [ARA, GUARD, SMALL, PLAIN, PAL, BIG], p1: { battlefield: ['Test Founder', who, pal] } });
    const id = find(s0, who, 'battlefield', 'p1');
    let s = declareAttackers(toDeclareAttackers(s0), [[id]]);
    for (let i = 0; i < 8 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending as { kind: string; options?: ObjectId[] };
      s = d.kind === 'chooseObjects' ? settle(s, { objects: yes ? d.options!.filter((o) => s.objects[o]!.defId === pal).slice(0, 1) : [] }) : settle(s);
    }
    return { s: resolveAll(s), id, other: find(s0, 'Test Founder', 'battlefield', 'p1') };
  };
  it('is full', () => expect(full(ARA)).toBe(true));
  it('a 4-power attacker that enlisted a creature: it gains double strike, and its power is 4 or greater, so you draw a card (the enlisted creature stays out of it, only the order of the two triggers would show)', () => {
    const { s, id } = run('Test Enlister', true, 'Test Pal');
    expect(hasDS(s, id)).toBe(true);
    expect(s.zones.hand['p1']!.length).toBe(1);
  });
  it('negative: an attacker that did not enlist (it had no enlist, or the option was declined) gets no double strike and you draw nothing', () => {
    const none = run('Test Plain', false, 'Test Pal');
    expect(hasDS(none.s, none.id)).toBe(false);
    expect(none.s.zones.hand['p1']!.length).toBe(0);
    const declined = run('Test Enlister', false, 'Test Pal');
    expect(hasDS(declined.s, declined.id)).toBe(false);
    expect(declined.s.zones.hand['p1']!.length).toBe(0);
  });
  it('a 2-power attacker that enlisted a 1-power creature (3 at most): double strike, but no card', () => {
    const SMALLPAL = card('Test Mite', 'Creature — Human', '', ['1', '1']);
    const s0 = scenario([], { defs: [ARA, SMALL, SMALLPAL], p1: { battlefield: ['Test Founder', 'Test Small', 'Test Mite'] } });
    const id = find(s0, 'Test Small', 'battlefield', 'p1');
    let s = declareAttackers(toDeclareAttackers(s0), [[id]]);
    for (let i = 0; i < 8 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending as { kind: string; options?: ObjectId[] };
      s = d.kind === 'chooseObjects' ? settle(s, { objects: d.options!.filter((o) => s.objects[o]!.defId === 'Test Mite') }) : settle(s);
    }
    s = resolveAll(s);
    expect(hasDS(s, id)).toBe(true);
    expect(s.zones.hand['p1']!.length).toBe(0);
  });
  it('the attacker is the creature that attacked, not the Founder: with the Founder itself as a non-enlisting bystander it gets no double strike', () => {
    const { s, other } = run('Test Enlister', true, 'Test Pal');
    expect(hasDS(s, other)).toBe(false);
  });
});
