/**
 * edh-k-5: played through applyAction with synthetic cards compiled by the default compiler (invented names, design 6.10).
 *
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { answer, castAuto, find, passBoth, scenario } from '../../m3/scenario';
import { lifeOf } from '../../m4/helpers';

function card(name: string, type: string, text: string, cost = '{0}', pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const manual = (d: CardDef): boolean => JSON.stringify(d.faces.map((f) => f.abilities)).includes('"kind":"manual"') || JSON.stringify(d.faces.map((f) => f.abilities)).includes('"op":"manual"');


// ---- "As ~ enters, each player chooses war or peace" (CR 614.12a, 101.4, 607.2d, 608.2d) ------------------------------------------------------------------

import { getChars } from '../../../src/rules/characteristics';

const ANGEL = card('Test Strife Angel', 'Creature — Angel', 'As this creature enters, each player chooses war or peace.\nCreatures controlled by players who chose war get +3/+0.\nCreatures controlled by players who chose peace get +0/+3.', '{0}', ['3', '3']);
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const stat = (s: GameState, id: string): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };

describe('edh-k-5: Archangel of Strife (CR 614.12a, 101.4, 607.2d)', () => {
  const play = (p1: string, p2: string): GameState => {
    let s = scenario([], { defs: [ANGEL, BEAR], p1: { hand: ['Test Strife Angel'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear'] } });
    s = castAuto(s, 'Test Strife Angel');
    s = passBoth(s);
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending as { kind: string; player: string };
      if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [d.player === 'p1' ? p1 : p2] });
      else break;
    }
    return s;
  };
  it('the card is understood', () => expect(manual(ANGEL)).toBe(false));
  it('each player chose for themselves: war gives +3/+0 to the creatures its chooser controls, peace +0/+3 to the other player\'s', () => {
    const s = play('war', 'peace');
    expect(stat(s, find(s, 'Test Bear', 'battlefield', 'p1'))).toBe('5/2');
    expect(stat(s, find(s, 'Test Bear', 'battlefield', 'p2'))).toBe('2/5');
    expect(stat(s, find(s, 'Test Strife Angel', 'battlefield', 'p1'))).toBe('6/3');
  });
  it('negative: when both chose peace nobody gets the war bonus; the choices swapped swap the bonuses', () => {
    const s = play('peace', 'peace');
    expect(stat(s, find(s, 'Test Bear', 'battlefield', 'p1'))).toBe('2/5');
    expect(stat(s, find(s, 'Test Bear', 'battlefield', 'p2'))).toBe('2/5');
    const t = play('peace', 'war');
    expect(stat(t, find(t, 'Test Bear', 'battlefield', 'p1'))).toBe('2/5');
    expect(stat(t, find(t, 'Test Bear', 'battlefield', 'p2'))).toBe('5/2');
  });
});

// ---- Siren's Call: the active player's creatures attack if able, the idle non-Walls are destroyed at the next end step (CR 508.1d, 603.7, 302.6) ------------------------------

import { applyAction } from '../../../src/index';
import { inGraveyard, onBattlefield, toDeclareAttackers, toStep, tweak, declareAttackers as declareAtk } from '../../m4/helpers';
import { act } from '../../m3/scenario';
import { pass } from '../../m3/scenario';

const SIREN = card('Test Siren Call', 'Instant', 'Cast this spell only during an opponent\'s turn, before attackers are declared.\nCreatures the active player controls attack this turn if able.\nAt the beginning of the next end step, destroy all non-Wall creatures that player controls that didn\'t attack this turn. Ignore this effect for each creature the player didn\'t control continuously since the beginning of the turn.', '{0}');
const WALL = card('Test Wall', 'Creature — Wall', 'Defender', '{0}', ['0', '4']);
const LATE = card('Test Latecomer', 'Creature — Bear', '', '{0}', ['2', '2']);
const FLASHBEAR = card('Test Flash Bear', 'Creature — Bear', 'Flash', '{0}', ['2', '2']);

describe("edh-k-5: Siren's Call (CR 508.1d, 603.7, 302.6)", () => {
  const base = (): GameState => scenario([], { defs: [SIREN, WALL, BEAR, LATE, FLASHBEAR], p1: { battlefield: ['Test Bear', 'Test Wall'], hand: ['Test Flash Bear'] }, p2: { hand: ['Test Siren Call'] } });
  it('the card is understood', () => expect(manual(SIREN)).toBe(false));

  it('only during an opponent\'s turn: its own controller cannot cast it on their turn', () => {
    const s = scenario([], { defs: [SIREN], p1: { hand: ['Test Siren Call'] } });
    expect(applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'Test Siren Call', 'hand', 'p1') }).error).toBeDefined();
  });

  it('cast on the opponent\'s turn before attackers: the Bear must attack (an empty declaration is refused) and survives; the Wall cannot attack and is not destroyed', () => {
    let s = base();
    s = pass(s); // p1 passes in main 1: p2 has priority with an empty stack
    s = passBoth(castAuto(s, 'Test Siren Call', { player: 'p2' }));
    s = toDeclareAttackers(s);
    expect(() => answer(s, { kind: 'declareAttackers', attacks: [] })).toThrow();
    s = declareAtk(s, [[find(s, 'Test Bear', 'battlefield', 'p1')]]);
    s = toStep(s, 'end');
    s = passBoth(s);
    expect(onBattlefield(s, 'Test Bear', 'p1')).toBe(true); // it attacked: not destroyed
    expect(onBattlefield(s, 'Test Wall', 'p1')).toBe(true); // a Wall is never destroyed by it
  });

  it('negative: a non-Wall creature that does not attack (it is tapped) is destroyed at the next end step; a Wall is not', () => {
    let s = base();
    s = tweak(s, (t) => { t.objects[find(t, 'Test Bear', 'battlefield', 'p1')]!.tapped = true; });
    s = pass(s);
    s = passBoth(castAuto(s, 'Test Siren Call', { player: 'p2' }));
    s = toStep(s, 'end');
    s = passBoth(s);
    expect(inGraveyard(s, 'Test Bear', 'p1')).toBe(true);
    expect(onBattlefield(s, 'Test Wall', 'p1')).toBe(true);
  });

  it('negative: a creature that came under the player\'s control after the turn began is left alone', () => {
    let s = base();
    s = tweak(s, (t) => { t.objects[find(t, 'Test Bear', 'battlefield', 'p1')]!.tapped = true; });
    s = pass(s);
    s = passBoth(castAuto(s, 'Test Siren Call', { player: 'p2' }));
    s = passBoth(castAuto(s, 'Test Flash Bear', { player: 'p1' })); // flashed in after the spell resolved: it cannot attack (summoning sick) and was not controlled since the turn began
    s = toStep(s, 'end');
    s = passBoth(s);
    expect(inGraveyard(s, 'Test Bear', 'p1')).toBe(true); // the one that was there all turn and did not attack
    expect(onBattlefield(s, 'Test Flash Bear', 'p1')).toBe(true);
  });
});

// ---- Frenetic Sliver: a flip that happens only if the permanent is on the battlefield; win: exile and return at the next end step, lose: sacrifice (CR 705.2, 608.2c, 603.7) -------

import { activatedAbilities } from '../../../src/index';

const SLIVER = card('Test Flipping Sliver', 'Creature — Sliver', 'All Slivers have "{0}: If this permanent is on the battlefield, flip a coin. If you win the flip, exile this permanent and return it to the battlefield under its owner\'s control at the beginning of the next end step. If you lose the flip, sacrifice it."', '{0}', ['2', '2']);

describe('edh-k-5: Frenetic Sliver (CR 705.2, 608.2c, 603.7, 400.7)', () => {
  it('the card is understood', () => expect(manual(SLIVER)).toBe(false));
  it('over several games each flip either sacrifices the Sliver (graveyard) or exiles it and returns it at the next end step; never both, never neither', () => {
    const seen = new Set<string>();
    for (let n = 0; n < 24 && seen.size < 2; n++) {
      let s = scenario([], { seed: `k5-flip-${n}`, defs: [SLIVER], p1: { battlefield: ['Test Flipping Sliver'] } });
      const src = find(s, 'Test Flipping Sliver', 'battlefield', 'p1');
      s = passBoth(act(s, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key }));
      if (s.pending?.kind === 'chooseOption') s = passBoth(answer(s, { kind: 'chooseOption', ids: ['heads'] })); // the call (CR 705.2)
      const inYard = s.zones.graveyard['p1']!.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Flipping Sliver');
      const inExile = s.zones.exile.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Flipping Sliver');
      const onBf = s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Flipping Sliver');
      expect([inYard, inExile, onBf].filter(Boolean)).toHaveLength(1);
      if (inYard) { seen.add('lose'); continue; }
      expect(inExile, `n=${n} yard=${inYard} bf=${onBf} step=${s.turn.step} delayed=${JSON.stringify((s as unknown as { delayed?: unknown }).delayed ?? null).slice(0, 300)}`).toBe(true); // won: exiled, back at the next end step
      s = toStep(s, 'end');
      expect(s.zones.exile.length === 0 || s.zones.stack.length > 0, `at end: ${s.turn.step} exile ${s.zones.exile.length} stack ${s.zones.stack.length}`).toBe(true);
      s = passBoth(s);
      expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Flipping Sliver' && s.objects[id]!.controller === 'p1')).toBe(true);
      seen.add('win');
    }
    expect([...seen].sort()).toEqual(['lose', 'win']);
  });
});
