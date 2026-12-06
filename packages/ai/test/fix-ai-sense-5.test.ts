/**
 * The computer hurting or killing itself:
 *  - effects that exchange or set its own life total, or set its creatures' base power and toughness, weighed by the numbers they give (CR 119.5, 613.4b);
 *  - a villainous choice it faces: never the option that loses it the game (CR 701.55a);
 *  - an ability that can do nothing (removing counters from a permanent that has none), paid for with life again and again (CR 107.4f);
 *  - "whenever a creature attacks you, its controller loses life" counted before attacking (CR 508.1, 603.2);
 *  - a blocker that can block any number of creatures stops them all in the lethal estimate (CR 509.1a).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { battlefieldNames, castAuto, find, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

/** p1 = the computer, every decision of p2 that is not priority too; p2 passes priority. */
function computerTurns(s: GameState, last: number): GameState {
  for (let n = 0; n < 300 && !s.result && s.turn.number <= last; n++) {
    const d = s.pending!; const v = viewFor(s, d.player);
    s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player }).state;
  }
  return s;
}
const card = (o: Partial<OracleCard>) => compileCard({ layout: 'normal', colors: [], ...o } as OracleCard);
const MISSY = card({ name: 'Missy', mana_cost: '{3}{U}{B}{R}', type_line: 'Legendary Creature — Time Lord Rogue', power: '4', toughness: '5', oracle_text: "Whenever another nonartifact creature dies, return it to the battlefield under your control face down and tapped. It's a 2/2 Cyberman artifact creature.\nAt the beginning of your end step, each opponent faces a villainous choice — Each artifact creature you control deals 1 damage to that opponent, or you draw a card and chaos ensues." });
const HUNDRED = card({ name: 'Hundred-Handed One', mana_cost: '{2}{W}{W}', type_line: 'Creature — Giant', power: '3', toughness: '5', oracle_text: "Vigilance\n{3}{W}{W}{W}: Monstrosity 3. (If this creature isn't monstrous, put three +1/+1 counters on it and it becomes monstrous.)\nAs long as this creature is monstrous, it has reach and can block an additional ninety-nine creatures each combat." });
const UNCTUS = card({ name: 'Unctus, Grand Metatect', mana_cost: '{1}{U}{U}', type_line: 'Legendary Artifact Creature — Phyrexian Vedalken', power: '2', toughness: '4', oracle_text: 'Other blue creatures you control have "Whenever this creature becomes tapped, draw a card, then discard a card."\nOther artifact creatures you control get +1/+1.\n{U/P}: Until end of turn, target creature you control becomes a blue artifact in addition to its other colors and types. Activate only as a sorcery. ({U/P} can be paid with either {U} or 2 life.)' });
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('setting its own life total or its creatures\' base power and toughness', () => {
  it('Evra: the computer does not exchange its 20 life for 4', () => {
    let s = scenario(['Plains', 'Evra, Halcyon Witness', 'Grizzly Bears'], { p1: { hand: ['Evra, Halcyon Witness'], battlefield: Array(10).fill('Plains') }, p2: { battlefield: ['Grizzly Bears'] } });
    s = computerTurns(s, 2);
    expect(battlefieldNames(s, 'p1')).toContain('Evra, Halcyon Witness');
    expect(lifeOf(s, 'p1')).toBeGreaterThanOrEqual(18);
  });
  it('Loxodon Lifechanter: the computer at 20 does not set its life to 6', () => {
    let s = scenario(['Plains', 'Loxodon Lifechanter', 'Grizzly Bears'], { p1: { hand: ['Loxodon Lifechanter'], battlefield: Array(6).fill('Plains') }, p2: { battlefield: ['Grizzly Bears'] } });
    s = computerTurns(s, 1);
    expect(battlefieldNames(s, 'p1')).toContain('Loxodon Lifechanter');
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('Loxodon Lifechanter: the computer at 3 does take the 6', () => {
    let s = scenario(['Plains', 'Loxodon Lifechanter', 'Grizzly Bears'], { p1: { hand: ['Loxodon Lifechanter'], battlefield: Array(6).fill('Plains') }, p2: { battlefield: ['Grizzly Bears'] } });
    s.players.find((p) => p.id === 'p1')!.life = 3;
    s = computerTurns(s, 1);
    expect(lifeOf(s, 'p1')).toBe(6);
  });
  it('Candlekeep Inspiration does not kill the computer\'s own creatures', () => {
    let s = scenario(['Island', 'Candlekeep Inspiration', 'Serra Angel', 'Grizzly Bears', 'Hill Giant'], { p1: { hand: ['Candlekeep Inspiration'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Island', 'Serra Angel', 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] } });
    s = computerTurns(s, 1);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
    expect(battlefieldNames(s, 'p1')).toContain('Grizzly Bears');
  });
});

describe('a villainous choice', () => {
  it('This Is How It Ends: the computer at 5 life shuffles Llanowar Elves away instead of losing 5 life', () => {
    let s = scenario(['Swamp', 'This Is How It Ends', 'Grizzly Bears', 'Llanowar Elves'], { p1: { hand: ['This Is How It Ends'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Grizzly Bears', 'Llanowar Elves'] } });
    s.players.find((p) => p.id === 'p2')!.life = 5;
    s = castAuto(s, 'This Is How It Ends', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield', 'p2') }] } as any] });
    for (let n = 0; n < 30 && !s.result && s.zones.stack.length > 0; n++) {
      const d = s.pending!; const v = viewFor(s, d.player);
      s = applyAction(s, d.kind === 'priority' ? { type: 'pass', player: d.player } : chooseAction(v, v.pending!, 'k')).state;
    }
    expect(s.result ?? undefined).toBeUndefined();
    expect(lifeOf(s, 'p2')).toBe(5);
  });
  it('This Is How It Ends: at 20 life the computer keeps Llanowar Elves and loses 5 life', () => {
    let s = scenario(['Swamp', 'This Is How It Ends', 'Grizzly Bears', 'Llanowar Elves'], { p1: { hand: ['This Is How It Ends'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Grizzly Bears', 'Llanowar Elves'] } });
    s = castAuto(s, 'This Is How It Ends', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield', 'p2') }] } as any] });
    for (let n = 0; n < 30 && !s.result && s.zones.stack.length > 0; n++) {
      const d = s.pending!; const v = viewFor(s, d.player);
      s = applyAction(s, d.kind === 'priority' ? { type: 'pass', player: d.player } : chooseAction(v, v.pending!, 'k')).state;
    }
    expect(lifeOf(s, 'p2')).toBe(15);
  });
  it('Missy: "each opponent faces a villainous choice" at 3 life, three artifact creatures: the computer does not take the 3 damage', () => {
    let s: GameState = scenario(['Ornithopter'], { p1: { battlefield: ['Missy', 'Ornithopter', 'Ornithopter', 'Ornithopter'] }, defs: [MISSY] });
    s.players.find((p) => p.id === 'p2')!.life = 3;
    for (let n = 0; n < 300 && !s.result && s.turn.number <= 1; n++) {
      const d: any = s.pending!; const v = viewFor(s, d.player);
      if (d.player === 'p1' && d.kind === 'declareAttackers') { s = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } } as any).state; continue; }
      s = applyAction(s, d.kind === 'priority' && d.player === 'p1' ? { type: 'pass', player: 'p1' } : chooseAction(v, v.pending!, 'k')).state;
    }
    expect(s.log.some((l) => /Bob faces a villainous choice and chooses: You draw a card and chaos ensues \(Missy\)/.test(l.text))).toBe(true);
    expect(lifeOf(s, 'p2')).toBe(3);
  });
});

describe('an ability that can do nothing, paid for with life', () => {
  it('Unctus: the computer pays 2 life for its sorcery-speed ability at most once a turn', () => {
    let s: GameState = scenario(['Grizzly Bears', 'Hill Giant'], { p1: { battlefield: ['Unctus, Grand Metatect', 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] }, defs: [UNCTUS] });
    s = computerTurns(s, 1);
    expect(s.log.filter((l) => /^Alice loses 2 life \(paying \{U\/P\} with life\)/.test(l.text)).length).toBeLessThanOrEqual(1);
  });
  it('Hex Parasite: the computer does not pay life over and over to remove counters that are not there', () => {
    const lands = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];
    let s: GameState = scenario([...lands, 'Hex Parasite', 'Llanowar Elves', 'Hill Giant'], { p1: { hand: ['Hex Parasite'], battlefield: [...lands, ...lands] }, p2: { battlefield: ['Llanowar Elves', 'Hill Giant'] } });
    for (let n = 0; n < 300 && !s.result && s.turn.number <= 2; n++) { // p2 attacks with everything, never blocks, passes
      const d: any = s.pending!; const v = viewFor(s, d.player);
      if (d.player === 'p2' && d.kind === 'declareAttackers') s = applyAction(s, { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: d.candidates.map((c: any) => ({ attacker: c.id, defender: 'p1' })) } } as any).state;
      else s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: 'p2' }).state;
    }
    expect(s.log.filter((l) => l.text.startsWith('Alice loses 2 life (paying {B/P} with life for ')).length).toBeLessThanOrEqual(1);
    expect(s.log.filter((l) => /Alice activates Hex Parasite/.test(l.text)).length).toBe(0);
  });
});

describe('attacks', () => {
  it('Revenge of Ravens: the computer at 2 life does not attack with three creatures', () => {
    let s: GameState = scenario(['Plains', 'Grizzly Bears', 'Revenge of Ravens'], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Revenge of Ravens'] } });
    s.players.find((p) => p.id === 'p1')!.life = 2;
    s = computerTurns(s, 1);
    expect(s.result ?? undefined).toBeUndefined();
    expect(lifeOf(s, 'p1')).toBeGreaterThanOrEqual(1);
  });
  it('Revenge of Ravens: at 20 life the computer still attacks', () => {
    let s: GameState = scenario(['Plains', 'Grizzly Bears', 'Revenge of Ravens'], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Revenge of Ravens'] } });
    s = computerTurns(s, 1);
    expect(s.log.some((l) => l.text.startsWith('Alice attacks '))).toBe(true);
  });
  it('Hundred-Handed One that is not monstrous blocks one creature: three Hill Giants attack for lethal', () => {
    let s: GameState = scenario(['Hill Giant'], { p1: { battlefield: ['Hill Giant', 'Hill Giant', 'Hill Giant'] }, p2: { battlefield: ['Hundred-Handed One'] }, defs: [HUNDRED] });
    s.players.find((p) => p.id === 'p2')!.life = 4;
    s = computerTurns(s, 1);
    expect(s.result?.winner).toBe('p1');
  });
  it('Thoughtweft Trio: the computer does not swing three Grizzly Bears into it', () => {
    let s: GameState = scenario(['Plains', 'Grizzly Bears', 'Thoughtweft Trio'], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Thoughtweft Trio'] } });
    s.players.find((p) => p.id === 'p2')!.life = 4;
    s = computerTurns(s, 1);
    expect(s.log.some((l) => l.text.startsWith('Alice attacks '))).toBe(false);
  });
});
