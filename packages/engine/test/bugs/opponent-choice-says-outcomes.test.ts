/**
 * Choices another player makes about your spell (CR 608.2d, 101.4): "any player may have Browbeat deal 5 damage to them. If no one does, ...", Vexing Devil's
 * "any opponent may have it deal 4 damage to them. If a player does, sacrifice Vexing Devil.", Choice of Damnations' "Target opponent chooses a number. ...".
 * The question to that player carries the card's words, so it says what happens either way, as the "unless [they pay]" question does; the log says what
 * they chose, for the caster to read.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, castAuto, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const BROWBEAT = card('Browbeat', 'Sorcery', 'Any player may have Browbeat deal 5 damage to them. If no one does, target player draws three cards.', '{0}');
const DEVIL = card('Vexing Devil', 'Creature — Devil', 'When Vexing Devil enters, any opponent may have it deal 4 damage to them. If a player does, sacrifice Vexing Devil.', '{0}', ['4', '3']);
const DAMNATIONS = card('Choice of Damnations', 'Sorcery — Arcane', "Target opponent chooses a number. You may have that player lose that much life. If you don't, that player sacrifices all but that many permanents of their choice.", '{0}');

/** Cast `name` from Alice's hand, answering targets with Bob, and pass until a question goes to Bob. */
function untilBobAsked(name: string): GameState {
  let s = scenario([], { p1: { hand: [name] }, defs: [BROWBEAT, DEVIL, DAMNATIONS] });
  s = castAuto(s, name, { answers: name === 'Vexing Devil' ? [] : [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer] });
  for (let i = 0; i < 20 && s.pending && !(s.pending.player === 'p2' && s.pending.kind !== 'priority'); i++) {
    if (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else s = pass(s);
  }
  return s;
}

describe('a choice made about another player\'s spell says what happens either way', () => {
  it('Browbeat: the question names the damage and the three cards drawn otherwise; the log says Bob declined', () => {
    let s = untilBobAsked('Browbeat');
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.prompt).toContain('Browbeat deal 5 damage to them. Do you?');
    expect(s.pending?.prompt).toContain('If no one does, target player draws three cards.');
    s = answer(s, { kind: 'yesNo', yes: false });
    expect(s.log.some((l) => l.text === 'Bob chooses not to: have Browbeat deal 5 damage to them (Browbeat).')).toBe(true);
  });
  it('Vexing Devil: the opponent sees that taking the damage makes Alice sacrifice it; the log says Bob took it', () => {
    let s = untilBobAsked('Vexing Devil');
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.prompt).toContain('If a player does, sacrifice Vexing Devil.');
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(s.log.some((l) => l.text === 'Bob chooses to: have it deal 4 damage to them (Vexing Devil).')).toBe(true);
    expect(s.log.some((l) => l.text === 'Alice sacrifices Vexing Devil.')).toBe(true);
  });
  it('Choice of Damnations: the number question names both outcomes; the log says the number', () => {
    let s = untilBobAsked('Choice of Damnations');
    expect(s.pending?.kind).toBe('chooseNumber');
    expect(s.pending?.prompt).toMatch(/^Choice of Damnations: choose a number \(.*lose that much life.*sacrifices all but that many permanents/);
    s = answer(s, { kind: 'chooseNumber', n: 3 });
    expect(s.log.some((l) => l.text === 'Bob chooses 3.')).toBe(true);
  });
  it('the caster\'s own "you may" question stays short: only what "No" does is added, not the whole text', () => {
    let s = untilBobAsked('Choice of Damnations');
    s = answer(s, { kind: 'chooseNumber', n: 3 });
    expect(s.pending?.player).toBe('p1');
    expect(s.pending?.prompt).toBe("Choice of Damnations: you may have that player lose that much life. Do you? (If you don't, that player sacrifices all but that many permanents of their choice.)");
  });
});
