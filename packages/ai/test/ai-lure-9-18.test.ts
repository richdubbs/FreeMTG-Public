/**
 * Block requirements (CR 509.1c): a creature that must block ("blocks each combat if able") takes the block that costs the least and the computer's other
 * blocks stay; and an attack with a creature every blocker must block (Taunting Elf, Lure) is seen as lethal when the rest get through.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type CardDef, type GameState, type ObjectId, type OracleCard } from '@openmtg/engine';
import { findAll, put, scenario } from '../../engine/test/m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../engine/test/m4/helpers';
import { chooseAction } from '../src/index';

const card = (name: string, text: string, p: string | undefined, t: string | undefined, cost: string, type: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], power: p, toughness: t } as OracleCard);
const defs = [
  card('Craw Wurm', '', '6', '4', '{4}{G}{G}', 'Creature — Wurm'), card('Grizzly Bears', '', '2', '2', '{1}{G}', 'Creature — Bear'),
  card('Hill Giant', '', '3', '3', '{3}{R}', 'Creature — Giant'), card('Serra Angel', 'Flying, vigilance', '4', '4', '{3}{W}{W}', 'Creature — Angel'),
  card('Razorgrass Screen', 'Defender (This creature can\'t attack.)\nThis creature blocks each combat if able.', '2', '1', '{1}', 'Artifact Creature — Wall'),
  card('Spirespine', 'This creature blocks each combat if able.', '4', '1', '{2}{G}', 'Creature — Beast'),
  card('Taunting Elf', 'All creatures able to block this creature do so.', '0', '1', '{G}', 'Creature — Elf'),
  card('Lure', 'Enchant creature\nAll creatures able to block enchanted creature do so.', undefined, undefined, '{1}{G}{G}', 'Enchantment — Aura'),
];

function blocks(atk: string[], blk: string[], life = 20): string[] {
  const s0 = scenario([], { p1: { battlefield: atk }, p2: { battlefield: blk }, defs, life });
  const ids = [...new Set(atk)].flatMap((n) => findAll(s0, n, 'battlefield', 'p1'));
  const s = passUntil(declareAttackers(toDeclareAttackers(s0), ids.map((x) => [x] as [ObjectId])), (x) => x.pending?.kind === 'declareBlockers', 'the declare blockers decision');
  const v = viewFor(s, 'p2');
  const a = chooseAction(v, v.pending!, 'ai-lure-9-18');
  if (a.type !== 'answer' || a.answer.kind !== 'declareBlockers') throw new Error('not a declaration');
  expect(applyAction(s, a).error).toBeUndefined();
  return a.answer.blocks.map((b) => `${s.objects[b.blocker]!.defId} -> ${s.objects[b.attacker]!.defId}`).sort();
}

function attacks(s: GameState): string[] {
  const t = toDeclareAttackers(s);
  const v = viewFor(t, 'p1');
  const a = chooseAction(v, v.pending!, 'ai-lure-9-18');
  if (a.type !== 'answer' || a.answer.kind !== 'declareAttackers') throw new Error('not a declaration');
  return a.answer.attacks.map((x) => t.objects[x.attacker]!.defId!).sort();
}

describe('the computer obeys a block requirement with the block that costs the least (CR 509.1c)', () => {
  it('Razorgrass Screen must block: it trades with the Bears, not chump the Craw Wurm, and the Hill Giant still blocks', () => {
    const out = blocks(['Craw Wurm', 'Grizzly Bears'], ['Razorgrass Screen', 'Hill Giant']);
    expect(out).not.toContain('Razorgrass Screen -> Craw Wurm');
    expect(out).toContain('Hill Giant -> Grizzly Bears');
    expect(out).toContain('Razorgrass Screen -> Grizzly Bears');
  });
  it('Razorgrass Screen must block: the Serra Angel still blocks and kills the Hill Giant', () => {
    expect(blocks(['Craw Wurm', 'Hill Giant'], ['Serra Angel', 'Razorgrass Screen'])).toContain('Serra Angel -> Hill Giant');
  });
  it('Spirespine (4/1) must block: it takes the Hill Giant down with it rather than the Bears', () => {
    expect(blocks(['Grizzly Bears', 'Hill Giant'], ['Spirespine'])).toEqual(['Spirespine -> Hill Giant']);
  });
  it('at 5 life the Screen still chumps the Craw Wurm (needed to live) and the Hill Giant blocks the Bears', () => {
    expect(blocks(['Craw Wurm', 'Grizzly Bears'], ['Hill Giant', 'Razorgrass Screen'], 5)).toEqual(['Hill Giant -> Grizzly Bears', 'Razorgrass Screen -> Craw Wurm']);
  });
});

describe('the computer attacks with a creature all blockers must block when that makes the attack lethal (CR 509.1c)', () => {
  it('Taunting Elf + Craw Wurm into Hill Giant + Grizzly Bears at 6 life: both attack', () => {
    expect(attacks(scenario([], { p1: { battlefield: ['Taunting Elf', 'Craw Wurm'] }, p2: { battlefield: ['Hill Giant', 'Grizzly Bears'] }, defs, life: 6 }))).toEqual(['Craw Wurm', 'Taunting Elf']);
  });
  it('Taunting Elf + Grizzly Bears into a Hill Giant at 2 life: both attack', () => {
    expect(attacks(scenario([], { p1: { battlefield: ['Taunting Elf', 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] }, defs, life: 2 }))).toEqual(['Grizzly Bears', 'Taunting Elf']);
  });
  it('Lure on one Grizzly Bears, another Grizzly Bears, into a Hill Giant and a Grizzly Bears at 2 life: both attack', () => {
    const s = scenario([], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant', 'Grizzly Bears'] }, defs, life: 2 });
    s.objects[put(s, 'p1', 'battlefield', 'Lure')]!.attachedTo = findAll(s, 'Grizzly Bears', 'battlefield', 'p1')[0]!;
    expect(attacks(s)).toEqual(['Grizzly Bears', 'Grizzly Bears']);
  });
  it('not lethal (20 life): the Taunting Elf stays home and the Craw Wurm attacks alone', () => {
    expect(attacks(scenario([], { p1: { battlefield: ['Taunting Elf', 'Craw Wurm'] }, p2: { battlefield: ['Hill Giant', 'Grizzly Bears'] }, defs }))).toEqual(['Craw Wurm']);
  });
});
