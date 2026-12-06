/**
 * edh-h-85 (Commander group F, third wave, round edh-h-85): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names and wordings, design 6.10). Alice (p1) controls the card under test. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25, cited from
 * memory: unverified. Scryfall rulings could not be fetched (no network to Scryfall): none is cited.
 *
 *   CR 508.1, 603.4, 603.6a   "At end of combat, if ~ and at least two other creatures attacked this combat, exile ~, then return it to the battlefield transformed under its owner's
 *                              control." (Kytheon, Hero of Akros)
 *   CR 508.1d, 306.2, 611.2a  "+2: Up to one target creature an opponent controls attacks ~ during its controller's next turn if able." (Gideon, Battle-Forged)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type ObjectId } from '../../../src/index';
import { act, advanceTo, card, drive, find, full, resolveAll, scenario } from '../r3-cost/support';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
import { answer, pass } from '../../m3/scenario';
import { compileCard, type OracleCard } from '../../../src/index';

/** Like advanceTo, but a declaration of attackers obeys every requirement it can (the pending decision's own example). */
function advanceObeying(s0: GameState, turn: number, step: GameState['turn']['step']): GameState {
  let s = s0;
  for (let i = 0; i < 600 && !(s.turn.number === turn && s.turn.step === step); i++) {
    const d = s.pending!;
    if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: d.obeying ?? [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else s = pass(s);
  }
  return s;
}

const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const names = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => getChars(s, id).name).sort();

describe('CR 508.1, 603.4: "At end of combat, if ~ and at least two other creatures attacked this combat, ..."', () => {
  const KNIGHT = card('Test Vanguard', 'Creature — Human Soldier', 'At end of combat, if Test Vanguard and at least two other creatures attacked this combat, you gain 5 life.', '{0}', ['2', '2']);
  const defs = [KNIGHT, BEAR];
  /** p1's creatures named in `attackers` (the others stay home) attack; the combat is played to its end and the stack empties. */
  const run = (field: string[], attackers: string[]): GameState => {
    const s0 = scenario([], { defs, p1: { battlefield: field.map((n) => ({ name: n, since: -1 }) as never) }, p2: {} });
    const mine = s0.zones.battlefield.filter((id) => s0.objects[id]!.controller === 'p1');
    const ids: ObjectId[] = [];
    const left = [...attackers];
    for (const id of mine) { const k = left.indexOf(s0.objects[id]!.defId); if (k >= 0) { left.splice(k, 1); ids.push(id); } }
    let s = declareAttackers(toDeclareAttackers(s0), ids.map((id): [ObjectId] => [id]));
    for (let i = 0; i < 60 && !(s.turn.step === 'main2' && s.pending?.kind === 'priority' && s.zones.stack.length === 0); i++) {
      const d = s.pending!;
      if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else s = act(s, { type: 'pass', player: d.player });
    }
    return s;
  };
  it('is full', () => {
    expect(full(KNIGHT)).toBe(true);
    expect(JSON.stringify(KNIGHT.faces[0]!.abilities)).toContain('"interveningIf":{"cond":"all","of":[{"cond":"happened","event":{"ev":"attacks","attacker":{"self":true}},"scope":"combat"},{"cond":"happened","event":{"ev":"attacks","attacker":{"types":["Creature"]}},"scope":"combat","times":{"op":">=","value":3}}]}');
  });
  const life = (s: GameState): number => s.players.find((p) => p.id === 'p1')!.life;
  it('it and two other creatures attack: the ability triggers and resolves', () => {
    expect(life(run(['Test Vanguard', 'Test Bear', 'Test Bear'], ['Test Vanguard', 'Test Bear', 'Test Bear']))).toBe(25);
  });
  it('negative: it and only one other creature attack (two attackers in all)', () => {
    expect(life(run(['Test Vanguard', 'Test Bear', 'Test Bear'], ['Test Vanguard', 'Test Bear']))).toBe(20);
  });
  it('negative: two other creatures attack but it stays home (CR 603.4: it did not attack)', () => {
    expect(life(run(['Test Vanguard', 'Test Bear', 'Test Bear'], ['Test Bear', 'Test Bear']))).toBe(20);
  });
});

describe('CR 508.1d, 306.2, 611.2a: "+2: Up to one target creature an opponent controls attacks ~ during its controller\'s next turn if able."', () => {
  const GIDEON = compileCard({ name: 'Test Gideon Mark', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Gideon', loyalty: '4', colors: [], oracle_text: '+2: Up to one target creature an opponent controls attacks Test Gideon Mark during its controller\'s next turn if able.' } as OracleCard);
  const IMP = card('Test Imp', 'Creature — Imp', '', '{0}', ['1', '1']);
  const defs = [GIDEON, BEAR, IMP];
  const start = (): GameState => scenario([], { defs, p1: { battlefield: [{ name: 'Test Gideon Mark', counters: { loyalty: 4 } } as never] }, p2: { battlefield: ['Test Bear', 'Test Imp'] } });
  const plus = (s0: GameState, target: ObjectId | null): GameState => {
    const g = find(s0, 'Test Gideon Mark', 'battlefield', 'p1');
    return resolveAll(drive(act(s0, { type: 'activate', player: 'p1', source: g, ability: 'p:0:0' } as never), { targets: [target === null ? [] : [{ kind: 'object', id: target }]] }));
  };
  it('is full', () => expect(full(GIDEON)).toBe(true));
  it('the chosen creature must attack Gideon in its controller\'s next turn (an empty declaration or attacking the player instead is refused), the other creature is free', () => {
    const s0 = start();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const s = advanceObeying(plus(s0, bear), 2, 'main1');
    const g = find(s, 'Test Gideon Mark', 'battlefield', 'p1');
    const imp = find(s, 'Test Imp', 'battlefield', 'p2');
    const at = toDeclareAttackers(s);
    expect(() => declareAttackers(at, [])).toThrow();
    expect(() => declareAttackers(at, [[bear, 'p1']])).toThrow();
    expect(() => declareAttackers(at, [[bear, g]])).not.toThrow();
    expect(() => declareAttackers(at, [[bear, g], [imp, 'p1']])).not.toThrow();
  });
  it('negative: up to one: choosing no creature leaves both free; the turn after the next is free again', () => {
    const none = advanceObeying(plus(start(), null), 2, 'main1');
    expect(() => declareAttackers(toDeclareAttackers(none), [])).not.toThrow();
    const s0 = start();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const later = advanceObeying(plus(s0, bear), 4, 'main1');
    expect(() => declareAttackers(toDeclareAttackers(later), [])).not.toThrow();
  });
});
