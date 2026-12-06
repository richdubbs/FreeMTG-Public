/**
 * The computer saving its creature from a removal spell aimed at it:
 *  - "Regenerate target creature" (Regenerate) in response to a destroy spell (CR 701.19a), held against an exile one it would not stop;
 *  - a blink (Ephemerate, Cloudshift) in response to any removal that targets the creature: the creature comes back as a new object, so the removal
 *    has no legal target (CR 400.7, 608.2b); held while nothing threatens;
 *  - a creature with a {T} ability (Prodigal Sorcerer) uses it in response to the removal that will kill it, and keeps it untapped otherwise.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type GameState } from '@openmtg/engine';
import { advanceTo, castAuto, pass, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const onField = (s: GameState, name: string): string | undefined => s.zones.battlefield.find((id) => s.objects[id]!.defId === name);
const inHand = (s: GameState, p: string, name: string): boolean => s.zones.hand[p]!.some((id) => s.objects[id]!.defId === name);
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

/** p2 = the computer (every decision of p2, and every non-priority decision of p1); p1 passes priority. Runs while `go` holds. */
function drive(s: GameState, go: (s: GameState) => boolean): GameState {
  for (let n = 0; n < 400 && !s.result && go(s); n++) {
    const d = s.pending!; const v = viewFor(s, d.player);
    const a: Action = d.player === 'p2' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player };
    const r = applyAction(s, a);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

/** p1 casts `spell` at `target` and the stack is played out with the computer answering. */
function removal(s: GameState, spell: string, target: { kind: 'object' | 'player'; id: string }): GameState {
  s = castAuto(s, spell, { answers: [{ kind: 'chooseTargets', targets: [target] } as never] });
  s = pass(s);
  return drive(s, (x) => x.zones.stack.length > 0);
}

describe('Regenerate (the spell)', () => {
  it('cast on Serra Angel in response to Doom Blade: the Angel lives', () => {
    let s = scenario(['Swamp', 'Forest', 'Doom Blade', 'Serra Angel'], { defs: [indexCard('Regenerate')], p1: { hand: ['Doom Blade'], battlefield: ['Swamp', 'Swamp'] }, p2: { hand: ['Regenerate'], battlefield: ['Serra Angel', 'Forest', 'Forest'] } });
    const angel = onField(s, 'Serra Angel')!;
    s = removal(s, 'Doom Blade', { kind: 'object', id: angel });
    expect(s.objects[angel]?.zone).toBe('battlefield');
    expect(inHand(s, 'p2', 'Regenerate')).toBe(false);
  });
  it('held against Swords to Plowshares (exile: no shield stops it)', () => {
    let s = scenario(['Plains', 'Forest', 'Swords to Plowshares', 'Serra Angel'], { defs: [indexCard('Regenerate')], p1: { hand: ['Swords to Plowshares'], battlefield: ['Plains'] }, p2: { hand: ['Regenerate'], battlefield: ['Serra Angel', 'Forest', 'Forest'] } });
    s = removal(s, 'Swords to Plowshares', { kind: 'object', id: onField(s, 'Serra Angel')! });
    expect(inHand(s, 'p2', 'Regenerate')).toBe(true);
  });
});

describe('blink', () => {
  for (const [name, spell, lands] of [['Ephemerate', 'Doom Blade', ['Swamp', 'Swamp']], ['Cloudshift', 'Swords to Plowshares', ['Plains']]] as const) {
    it(`${name} in response to ${spell}: Serra Angel is back on the battlefield`, () => {
      let s = scenario(['Plains', 'Swamp', spell, 'Serra Angel'], { defs: [indexCard(name)], p1: { hand: [spell], battlefield: [...lands] }, p2: { hand: [name], battlefield: ['Serra Angel', 'Plains'] } });
      s = removal(s, spell, { kind: 'object', id: onField(s, 'Serra Angel')! });
      expect(onField(s, 'Serra Angel')).toBeDefined();
      expect(inHand(s, 'p2', name)).toBe(false);
      expect(lifeOf(s, 'p2')).toBe(20); // no Swords life: the spell had no legal target
    });
  }
  it('Ephemerate held while nothing threatens', () => {
    let s = scenario(['Plains', 'Mountain', 'Serra Angel'], { defs: [indexCard('Ephemerate')], p1: { battlefield: ['Mountain'] }, p2: { hand: ['Ephemerate'], battlefield: ['Serra Angel', 'Plains'] } });
    s = drive(s, (x) => x.turn.number === 1);
    expect(inHand(s, 'p2', 'Ephemerate')).toBe(true);
  });
});

describe('a {T} ability used before the creature dies', () => {
  it('Prodigal Sorcerer pings in response to the Lightning Bolt that kills it', () => {
    let s = scenario(['Mountain', 'Lightning Bolt'], { defs: [indexCard('Prodigal Sorcerer')], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Prodigal Sorcerer'] } });
    s = advanceTo(s, 3, 'main1'); // the computer has had a turn: the Sorcerer can tap (CR 302.6)
    s = removal(s, 'Lightning Bolt', { kind: 'object', id: onField(s, 'Prodigal Sorcerer')! });
    expect(onField(s, 'Prodigal Sorcerer')).toBeUndefined();
    expect(lifeOf(s, 'p1')).toBe(19);
  });
  it('kept untapped when the Lightning Bolt goes at the computer instead', () => {
    let s = scenario(['Mountain', 'Lightning Bolt'], { defs: [indexCard('Prodigal Sorcerer')], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Prodigal Sorcerer'] } });
    s = advanceTo(s, 3, 'main1');
    s = removal(s, 'Lightning Bolt', { kind: 'player', id: 'p2' });
    expect(s.objects[onField(s, 'Prodigal Sorcerer')!]?.tapped).toBe(false);
  });
});
