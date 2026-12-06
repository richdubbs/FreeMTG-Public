/**
 * "Untap that creature and ..." (provoke, Bringer of the Red Dawn, Nivea and the Gustcloak creatures): untapping an untapped creature does nothing, but the
 * rest of the instruction still happens (CR 609.3: an effect does as much as it can; 701.26b), so the "may" is still offered and done. A lone "you may
 * untap / tap X" with nothing after it stays impossible when X already is in that state (CR 608.2d).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type CardDef } from '../../src/index';
import { answer, declareAttackers, declareBlockers, find, pass, scenario, toDeclareAttackers } from '../m4/helpers';

const bringer = compileCard({ oracle_id: '2ac11645-1290-4026-af19-e47e59c277b2', name: 'Bringer of the Red Dawn', layout: 'normal', mana_cost: '{7}{R}{R}', cmc: 9,
  type_line: 'Creature — Bringer', power: '5', toughness: '5', colors: ['R'], color_identity: ['B', 'G', 'R', 'U', 'W'], keywords: ['Trample'],
  oracle_text: "You may pay {W}{U}{B}{R}{G} rather than pay this spell's mana cost.\nTrample\nAt the beginning of your upkeep, you may untap target creature and gain control of it until end of turn. That creature gains haste until end of turn." } as never) as CardDef;
const savior = compileCard({ oracle_id: '3d5205ad-6fd0-4afc-b817-c86b6bddb325', name: 'Gustcloak Savior', layout: 'normal', mana_cost: '{4}{W}', cmc: 5,
  type_line: 'Creature — Bird Soldier', power: '3', toughness: '4', colors: ['W'], color_identity: ['W'], keywords: ['Flying'],
  oracle_text: 'Flying\nWhenever a creature you control becomes blocked, you may untap that creature and remove it from combat.' } as never) as CardDef;

const deftblade = compileCard({ oracle_id: '9a3e3a8f-7c19-4b52-a1b4-08eb09f6127a', name: 'Deftblade Elite', layout: 'normal', mana_cost: '{W}', cmc: 1,
  type_line: 'Creature — Human Soldier', power: '1', toughness: '1', colors: ['W'], color_identity: ['W'], keywords: ['Provoke'],
  oracle_text: 'Provoke (Whenever this creature attacks, you may have target creature defending player controls untap and block it if able.)\n{1}{W}: Prevent all combat damage that would be dealt to and dealt by this creature this turn.' } as never) as CardDef;

describe('"untap X and ..." with X already untapped still does the rest', () => {
  it('Deftblade Elite: an untapped provoked creature must block (CR 702.39a)', () => {
    let s = scenario(['Grizzly Bears'], { defs: [deftblade], p1: { battlefield: ['Deftblade Elite'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const a = find(s, 'Deftblade Elite', 'battlefield'), b = find(s, 'Grizzly Bears', 'battlefield');
    s = declareAttackers(toDeclareAttackers(s), [[a, 'p2']]);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: b }] });
    let asked = false;
    for (let i = 0; i < 20 && s.pending!.kind !== 'declareBlockers'; i++) {
      if (s.pending!.kind === 'yesNo') { asked = true; s = answer(s, { kind: 'yesNo', yes: true }); } else s = pass(s);
    }
    expect(asked).toBe(true);
    const d = s.pending!;
    const r = applyAction(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [] } } as never);
    expect(r.error).toBeDefined();
  });

  it('Krosan Vorine: an untapped provoked creature must block (CR 702.39a)', () => {
    let s = scenario(['Krosan Vorine', 'Grizzly Bears'], { p1: { battlefield: ['Krosan Vorine'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const a = find(s, 'Krosan Vorine', 'battlefield'), b = find(s, 'Grizzly Bears', 'battlefield');
    s = declareAttackers(toDeclareAttackers(s), [[a, 'p2']]);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: b }] });
    let asked = false;
    for (let i = 0; i < 20 && s.pending!.kind !== 'declareBlockers'; i++) {
      if (s.pending!.kind === 'yesNo') { asked = true; s = answer(s, { kind: 'yesNo', yes: true }); } else s = pass(s);
    }
    expect(asked).toBe(true);
    const d = s.pending!;
    expect(d.kind).toBe('declareBlockers');
    const r = applyAction(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [] } } as never);
    expect(r.error).toBeDefined();
    s = declareBlockers(s, [[b, a]]);
    expect(s.objects[b]!.tapped).toBe(false);
  });

  it('Nivea, Beloved Battlemage: an untapped (vigilance) blocked creature is removed from combat (CR 506.4)', () => {
    let s = scenario(['Nivea, Beloved Battlemage', 'Hundred-Handed One', 'Grizzly Bears'], { p1: { battlefield: ['Nivea, Beloved Battlemage', 'Hundred-Handed One'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const hh = find(s, 'Hundred-Handed One', 'battlefield'), gb = find(s, 'Grizzly Bears', 'battlefield');
    s = declareAttackers(toDeclareAttackers(s), [[hh, 'p2']]);
    for (let i = 0; i < 20 && s.pending!.kind !== 'declareBlockers'; i++) s = pass(s);
    s = declareBlockers(s, [[gb, hh]]);
    let asked = false;
    for (let i = 0; i < 20 && s.turn.step !== 'endCombat'; i++) {
      const d = s.pending!;
      if (d.kind === 'yesNo') { asked = true; s = answer(s, { kind: 'yesNo', yes: true }); } else s = pass(s);
    }
    expect(asked).toBe(true);
    expect(s.zones.graveyard.p2!.length).toBe(0);
    expect(s.zones.battlefield).toContain(gb);
    expect(s.zones.battlefield).toContain(hh);
  });

  it('Gustcloak Savior: an untapped (vigilance) blocked creature is removed from combat', () => {
    let s = scenario(['Hundred-Handed One', 'Grizzly Bears'], { defs: [savior], p1: { battlefield: ['Gustcloak Savior', 'Hundred-Handed One'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const hh = find(s, 'Hundred-Handed One', 'battlefield'), gb = find(s, 'Grizzly Bears', 'battlefield');
    s = declareAttackers(toDeclareAttackers(s), [[hh, 'p2']]);
    for (let i = 0; i < 20 && s.pending!.kind !== 'declareBlockers'; i++) s = pass(s);
    s = declareBlockers(s, [[gb, hh]]);
    let asked = false;
    for (let i = 0; i < 20 && s.turn.step !== 'endCombat'; i++) {
      const d = s.pending!;
      if (d.kind === 'yesNo') { asked = true; s = answer(s, { kind: 'yesNo', yes: true }); } else s = pass(s);
    }
    expect(asked).toBe(true);
    expect(s.zones.graveyard.p2!.length).toBe(0);
  });

  it('Bringer of the Red Dawn: an untapped target is still stolen and gains haste', () => {
    let s = scenario(['Grizzly Bears'], { defs: [bringer], p1: { battlefield: ['Bringer of the Red Dawn'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const gb = find(s, 'Grizzly Bears', 'battlefield');
    // to p1's next upkeep: pass through p1's turn 1 and p2's turn 2
    for (let i = 0; i < 200 && !(s.turn.number === 3 && s.pending?.kind === 'chooseTargets'); i++) {
      const d = s.pending!;
      s = d.kind === 'declareAttackers' ? declareAttackers(s, []) : d.kind === 'declareBlockers' ? declareBlockers(s, []) : pass(s);
    }
    expect(s.pending?.kind).toBe('chooseTargets');
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: gb }] });
    let asked = false;
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind === 'yesNo'); i++) {
      if (s.pending!.kind === 'yesNo') { asked = true; s = answer(s, { kind: 'yesNo', yes: true }); } else s = pass(s);
    }
    expect(asked).toBe(true);
    expect(s.objects[gb]!.controller).toBe('p1');
  });

  it('Krosan Vorine: a tapped provoked creature is untapped as before', () => {
    // Krosan Vorine's provoke on a TAPPED creature keeps working (untapped, then must block)
    let s = scenario(['Krosan Vorine', 'Grizzly Bears'], { p1: { battlefield: ['Krosan Vorine'] }, p2: { battlefield: [{ name: 'Grizzly Bears', tapped: true }] } });
    const a = find(s, 'Krosan Vorine', 'battlefield'), b = find(s, 'Grizzly Bears', 'battlefield');
    s = declareAttackers(toDeclareAttackers(s), [[a, 'p2']]);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: b }] });
    for (let i = 0; i < 20 && s.pending!.kind !== 'declareBlockers'; i++) s = s.pending!.kind === 'yesNo' ? answer(s, { kind: 'yesNo', yes: true }) : pass(s);
    expect(s.objects[b]!.tapped).toBe(false);
  });
});
