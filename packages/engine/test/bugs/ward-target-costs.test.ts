/**
 * CR 702.21a, 601.2f, 702.16b: the target prompt says which offered permanents cost extra to target (ward {2}, ward—pay 3 life, Frost Titan's "unless its
 * controller pays {2}", Kopala's "cost {2} more"), the ward question names the spell it counters, and a protection block names the quality.
 * Real card wordings: Shock, Prodigal Pyromancer, Waterfall Aerialist, Amalia Benavides Aguirre, Frost Titan, Kopala, Warden of Waves, Silver Knight.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, ChooseTargetsDecision, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, legal, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; keywords?: string[]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: o.keywords ?? [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Shock', 'Instant', 'Shock deals 2 damage to any target.', { cost: '{R}', colors: ['R'] }),
  card('Prodigal Pyromancer', 'Creature — Human Wizard', '{T}: Prodigal Pyromancer deals 1 damage to any target.', { pt: ['1', '1'], cost: '{2}{R}' }),
  card('Waterfall Aerialist', 'Creature — Djinn Wizard', 'Flying\nWard {2}', { pt: ['3', '1'], cost: '{3}{U}', keywords: ['Flying', 'Ward'] }),
  card('Amalia Benavides Aguirre', 'Legendary Creature — Vampire Scout', 'Ward—Pay 3 life.', { pt: ['2', '2'], cost: '{W}{B}', keywords: ['Ward'] }),
  card('Frost Titan', 'Creature — Giant', 'Whenever Frost Titan becomes the target of a spell or ability an opponent controls, counter that spell or ability unless its controller pays {2}.', { pt: ['6', '6'], cost: '{4}{U}{U}' }),
  card('Kopala, Warden of Waves', 'Legendary Creature — Merfolk Wizard', 'Spells your opponents cast that target a Merfolk you control cost {2} more to cast.', { pt: ['2', '2'], cost: '{1}{U}' }),
  card('Merfolk Looter', 'Creature — Merfolk Rogue', '', { pt: ['1', '1'], cost: '{1}{U}' }),
  card('Silver Knight', 'Creature — Human Knight', 'First strike, protection from red', { pt: ['2', '2'], cost: '{W}{W}', keywords: ['First strike', 'Protection'] }),
  card('Grizzly Bears', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{1}{G}' }),
];

function shockPrompt(p2: string[], mountains = 1): { s: GameState; d: ChooseTargetsDecision } {
  let s: GameState = scenario(['Mountain'], { p1: { hand: ['Shock'], battlefield: Array(mountains).fill('Mountain') }, p2: { battlefield: p2 }, defs: DEFS });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Shock', 'hand', 'p1') });
  return { s, d: s.pending as ChooseTargetsDecision };
}

describe('the target prompt says what a target costs extra', () => {
  it('ward {2}, ward—pay 3 life and Frost Titan are named with their cost; a plain creature is not', () => {
    const { s, d } = shockPrompt(['Waterfall Aerialist', 'Amalia Benavides Aguirre', 'Frost Titan', 'Grizzly Bears']);
    expect(d.kind).toBe('chooseTargets');
    const why = Object.fromEntries((d.targetCosts ?? []).map((t) => [s.objects[t.id]!.defId, t.why]));
    expect(why).toEqual({
      'Waterfall Aerialist': 'ward: pay {2} or Shock is countered',
      'Amalia Benavides Aguirre': 'ward: pay 3 life or Shock is countered',
      'Frost Titan': 'pay {2} or Shock is countered',
    });
  });

  it('Kopala: a Merfolk target names the cost increase; the player and non-Merfolk do not', () => {
    const { s, d } = shockPrompt(['Kopala, Warden of Waves', 'Merfolk Looter', 'Grizzly Bears'], 3);
    const looter = find(s, 'Merfolk Looter', 'battlefield', 'p2');
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    expect(d.targetCosts?.find((t) => t.id === looter)?.why).toBe('Kopala, Warden of Waves: "Spells your opponents cast that target a Merfolk you control cost {2} more to cast."');
    expect(d.targetCosts?.some((t) => t.id === bears)).toBe(false);
  });

  it('an activated ability at a ward creature: the note names the ability', () => {
    let s: GameState = scenario(['Mountain'], { p1: { battlefield: ['Prodigal Pyromancer'] }, p2: { battlefield: ['Waterfall Aerialist'] }, defs: DEFS });
    const src = find(s, 'Prodigal Pyromancer', 'battlefield', 'p1');
    const la = legal(s, 'p1', 'activate').find((x) => JSON.stringify(x).includes(src))!;
    s = act(s, (la as { action: Parameters<typeof act>[1] }).action);
    const d = s.pending as ChooseTargetsDecision;
    expect(d.targetCosts).toEqual([{ id: find(s, 'Waterfall Aerialist', 'battlefield', 'p2'), why: "ward: pay {2} or Prodigal Pyromancer's ability is countered" }]);
  });

  it('the ward question names the spell it counters', () => {
    let { s } = shockPrompt(['Waterfall Aerialist'], 3);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Waterfall Aerialist', 'battlefield', 'p2') }] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 4 && s.pending?.kind === 'priority'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.prompt).toMatch(/^Waterfall Aerialist: pay \{2\}\? If you don't, Shock is countered\. \(/);
    s = answer(s, { kind: 'yesNo', yes: false } as never);
    expect(s.log.map((l) => l.text)).toEqual(expect.arrayContaining(["Alice doesn't pay {2}.", 'Shock is countered.']));
  });

  it('protection names its quality: "it has protection from red"', () => {
    const { s, d } = shockPrompt(['Silver Knight', 'Grizzly Bears']);
    expect(d.untargetable).toEqual([{ id: find(s, 'Silver Knight', 'battlefield', 'p2'), why: 'it has protection from red' }]);
  });
});
