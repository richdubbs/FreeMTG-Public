/**
 * A state-based death names what caused it (CR 704.3, 704.5f-h): the spell or ability whose -X/-X effect lowered the toughness (Toxic Deluge, Languish,
 * Dismember, Grasp of Darkness), -1/-1 counters, a static "get -N/-N" ability, and the sources whose damage is lethal (Lightning Bolt, a blocker, a deathtouch
 * creature). Real card wordings from the Scryfall index.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, castAuto, find, pass, scenario } from '../m3/scenario';
import { runCombat } from '../m4/helpers';

function card(name: string, cost: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: name === 'Toxic Deluge' || name === 'Languish' ? 'Sorcery' : 'Instant', oracle_text: text, colors: ['B'], keywords: [] } as OracleCard);
}
const DEFS = [
  card('Toxic Deluge', '{2}{B}', 'As an additional cost to cast this spell, pay X life.\nAll creatures get -X/-X until end of turn.'),
  card('Languish', '{2}{B}{B}', 'All creatures get -4/-4 until end of turn.'),
  card('Dismember', '{1}{B/P}{B/P}', '({B/P} can be paid with either {B} or 2 life.)\nTarget creature gets -5/-5 until end of turn.'),
  card('Grasp of Darkness', '{B}{B}', 'Target creature gets -4/-4 until end of turn.'),
  compileCard({ name: 'Elesh Norn, Grand Cenobite', layout: 'normal', mana_cost: '{5}{W}{W}', type_line: 'Legendary Creature — Phyrexian Praetor', power: '4', toughness: '7', oracle_text: 'Vigilance\nOther creatures you control get +2/+2.\nCreatures your opponents control get -2/-2.', colors: ['W'], keywords: ['Vigilance'] } as OracleCard),
];
const target = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id }] });
const resolve = (s: GameState): GameState => { for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s); return s; };
const lines = (s: GameState, from = 0): string[] => s.log.slice(from).map((l) => l.text);
const swamps = (n: number): string[] => Array.from({ length: n }, () => 'Swamp');

describe('state-based deaths name the card that caused them', () => {
  it('CR 704.5f: Toxic Deluge (-X/-X to all creatures) is named on each death', () => {
    let s = scenario(['Grizzly Bears', 'Hill Giant', 'Swamp'], { defs: DEFS, p1: { hand: ['Toxic Deluge'], battlefield: [...swamps(3), 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] } });
    s = castAuto(s, 'Toxic Deluge');
    if (s.pending?.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 3 });
    while (s.pending && s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = resolve(s);
    expect(lines(s)).toContain("Grizzly Bears is put into its owner's graveyard (toughness 0 or less from Toxic Deluge).");
    expect(lines(s)).toContain("Hill Giant is put into its owner's graveyard (toughness 0 or less from Toxic Deluge).");
  });
  it('CR 704.5f: Languish, Dismember and Grasp of Darkness', () => {
    for (const [spell, mana] of [['Languish', 4], ['Dismember', 3], ['Grasp of Darkness', 2]] as const) {
      let s = scenario(['Hill Giant', 'Swamp'], { defs: DEFS, p1: { hand: [spell], battlefield: swamps(mana) }, p2: { battlefield: ['Hill Giant'] } });
      s = resolve(castAuto(s, spell, spell === 'Languish' ? {} : { answers: [target(find(s, 'Hill Giant', 'battlefield'))] }));
      expect(lines(s)).toContain(`Hill Giant is put into its owner's graveyard (toughness 0 or less from ${spell}).`);
    }
  });
  it('CR 704.5f: a shrink spell on a creature with -1/-1 counters names both', () => {
    let s = scenario(['Craw Wurm', 'Swamp'], { defs: DEFS, p1: { hand: ['Grasp of Darkness'], battlefield: swamps(2) }, p2: { battlefield: [{ name: 'Craw Wurm', counters: { '-1/-1': 0 } }] } });
    const wurm = find(s, 'Craw Wurm', 'battlefield');
    s.objects[wurm]!.counters['-1/-1'] = 2; // a 6/4 with two -1/-1 counters is a 4/2
    s = resolve(castAuto(s, 'Grasp of Darkness', { answers: [target(wurm)] }));
    expect(lines(s)).toContain("Craw Wurm is put into its owner's graveyard (toughness 0 or less from Grasp of Darkness and -1/-1 counters).");
  });
  it('CR 704.5f: -1/-1 counters alone', () => {
    const s = scenario(['Grizzly Bears'], { p2: { battlefield: [{ name: 'Grizzly Bears', counters: { '-1/-1': 2 } }] } });
    expect(lines(s)).toContain("Grizzly Bears is put into its owner's graveyard (toughness 0 or less from -1/-1 counters).");
  });
  it('CR 704.5f: a static "get -N/-N" ability is named (Elesh Norn, Grand Cenobite)', () => {
    const s = pass(scenario(['Grizzly Bears'], { defs: DEFS, p1: { battlefield: ['Elesh Norn, Grand Cenobite'] }, p2: { battlefield: ['Grizzly Bears'] } }));
    expect(lines(s)).toContain("Grizzly Bears is put into its owner's graveyard (toughness 0 or less from Elesh Norn, Grand Cenobite).");
  });
  it('CR 704.5g: Lightning Bolt and a blocker are named as the lethal damage', () => {
    let s = scenario(['Lightning Bolt', 'Grizzly Bears', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = resolve(castAuto(s, 'Lightning Bolt', { answers: [target(find(s, 'Grizzly Bears', 'battlefield'))] }));
    expect(lines(s)).toContain('Grizzly Bears is destroyed (lethal damage from Lightning Bolt).');
    const s0 = scenario(['Hill Giant', 'Grizzly Bears'], { p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const c = runCombat(s0, { attack: [[find(s0, 'Hill Giant', 'battlefield')]], block: [[find(s0, 'Grizzly Bears', 'battlefield'), find(s0, 'Hill Giant', 'battlefield')]] });
    expect(lines(c)).toContain('Grizzly Bears is destroyed (lethal damage from Hill Giant).');
  });
  it('CR 704.5h: the deathtouch creature is named', () => {
    const s0 = scenario(['Hill Giant', 'Typhoid Rats'], { p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Typhoid Rats'] } });
    const giant = find(s0, 'Hill Giant', 'battlefield');
    const s = runCombat(s0, { attack: [[giant]], block: [[find(s0, 'Typhoid Rats', 'battlefield'), giant]] });
    expect(lines(s)).toContain('Hill Giant is destroyed (deathtouch damage from Typhoid Rats).');
    expect(lines(s)).toContain('Typhoid Rats is destroyed (lethal damage from Hill Giant).');
  });
});
