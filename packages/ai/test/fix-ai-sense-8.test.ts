/**
 * The computer's combat estimate counts what happens as soon as a creature blocks or becomes blocked (CR 509.1h, 509.3), not only bushido:
 *  - flanking: each blocking creature without flanking gets -1/-1 (CR 702.25a);
 *  - rampage N: +N/+N for each creature blocking it beyond the first (CR 702.23a);
 *  - "when this creature blocks a creature, destroy that creature (and this creature)" and "whenever ~ blocks or becomes blocked by a creature,
 *    destroy that creature (at end of combat)" (Loyal Sentry, Alaborn Zealot, Engulfing Slagwurm, Cockatrice);
 *  - "whenever ~ blocks or becomes blocked by one or more blue and/or black creatures, ~ gets +3/+3" (Amphibious Kavu): the pump only against
 *    the creatures it names.
 * And "As this enters, pay any amount of life" is not cast when the computer would pay 0 (CR 119.4, 614.12a).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { battlefieldNames, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';
import { makeCtx } from '../src/context';
import { fight, fighter } from '../src/fight';

/** p1 = the computer; p2 attacks with everything and blocks the first attacker it can with its first creature. */
function combat(s: GameState, last: number): GameState {
  for (let n = 0; n < 300 && !s.result && s.turn.number <= last; n++) {
    const d: any = s.pending!; const v = viewFor(s, d.player); let a: any;
    if (d.player === 'p1') a = chooseAction(v, v.pending!, 'k');
    else if (d.kind === 'declareAttackers') a = { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: d.candidates.map((c: any) => ({ attacker: c.id, defender: 'p1' })) } };
    else if (d.kind === 'declareBlockers') { const at = s.combat!.attackers[0]!.id; const c = d.candidates.find((c: any) => c.attackers.includes(at)); a = { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareBlockers', blocks: c ? [{ blocker: c.id, attacker: at }] : [] } }; }
    else a = d.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'k');
    s = applyAction(s, a).state;
  }
  return s;
}

const card = (name: string, type: string, text: string, colors: string[], power: string, toughness: string, cost = '{0}'): ReturnType<typeof compileCard> =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, power, toughness } as OracleCard);
// real cards that are not in the fixture, compiled from their Oracle text
const WOLVERINE_PACK = card('Wolverine Pack', 'Creature — Wolverine', 'Rampage 2 (Whenever this creature becomes blocked, it gets +2/+2 until end of turn for each creature blocking it beyond the first.)', ['G'], '2', '4', '{2}{G}{G}');
const SLAGWURM = card('Engulfing Slagwurm', 'Creature — Wurm', 'Whenever this creature blocks or becomes blocked by a creature, destroy that creature. You gain life equal to that creature\'s toughness.', ['G'], '7', '7', '{5}{G}{G}');
const COCKATRICE = card('Cockatrice', 'Creature — Cockatrice', 'Flying\nWhenever this creature blocks or becomes blocked by a non-Wall creature, destroy that creature at end of combat.', ['G'], '2', '4', '{3}{G}{G}');

/** Fighters for two creatures put on the battlefield (p1's first, p2's second), read by the computer (p1). */
function pair(p1: string, p2: string[], defs: ReturnType<typeof compileCard>[] = []): { ctx: ReturnType<typeof makeCtx>; a: string; bs: string[] } {
  const synthetic = new Set(defs.map((d) => d.name));
  const s = scenario(['Plains', p1, ...p2].filter((n) => !synthetic.has(n)), { p1: { battlefield: [p1] }, p2: { battlefield: p2 }, defs });
  const v = viewFor(s, 'p1');
  const ctx = makeCtx(v, v.pending!, 'k');
  const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
  const theirs = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2');
  return { ctx, a: mine[0]!, bs: theirs };
}

describe('"when this creature blocks a creature, destroy that creature" in the combat estimate', () => {
  it('the computer does not attack Hill Giant into Loyal Sentry', () => {
    let s = scenario(['Plains', 'Hill Giant', 'Loyal Sentry'], { p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Loyal Sentry'] } });
    s = combat(s, 1);
    expect(battlefieldNames(s, 'p1')).toContain('Hill Giant');
  });
  it('the computer does not attack Hill Giant into Alaborn Zealot', () => {
    let s = scenario(['Plains', 'Hill Giant', 'Alaborn Zealot'], { p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Alaborn Zealot'] } });
    s = combat(s, 1);
    expect(battlefieldNames(s, 'p1')).toContain('Hill Giant');
  });
  it('Loyal Sentry blocking: the attacker dies, deals no damage, and the Sentry dies too', () => {
    const { ctx, a, bs } = pair('Hill Giant', ['Loyal Sentry']);
    const o = fight(fighter(ctx, a), bs.map((b) => fighter(ctx, b)));
    expect(o.attackerDies).toBe(true);
    expect(o.killed).toEqual(bs);
  });
  it('Engulfing Slagwurm attacking: each blocker is destroyed before damage, the Slagwurm takes none', () => {
    const { ctx, a, bs } = pair('Engulfing Slagwurm', ['Craw Wurm', 'Craw Wurm'], [SLAGWURM]);
    const o = fight(fighter(ctx, a), bs.map((b) => fighter(ctx, b)));
    expect(o.attackerDies).toBe(false);
    expect([...o.killed].sort()).toEqual([...bs].sort());
  });
  it('Cockatrice blocking a non-Wall: the attacker dies at end of combat; a Wall is not destroyed', () => {
    const { ctx, a, bs } = pair('Craw Wurm', ['Cockatrice'], [COCKATRICE]);
    const o = fight(fighter(ctx, a), bs.map((b) => fighter(ctx, b)));
    expect(o.attackerDies).toBe(true);
    expect(o.killed).toEqual(bs); // the Wurm's 6 damage still kills the 2/4
    const w = pair('Wall of Stone', ['Cockatrice'], [COCKATRICE]);
    expect(fight(fighter(w.ctx, w.a), w.bs.map((b) => fighter(w.ctx, b))).attackerDies).toBe(false);
  });
  it('an indestructible attacker is not destroyed by the trigger', () => {
    const { ctx, a, bs } = pair('Hill Giant', ['Loyal Sentry']);
    const o = fight({ ...fighter(ctx, a), indestructible: true }, bs.map((b) => fighter(ctx, b)));
    expect(o.attackerDies).toBe(false);
    expect(o.killed).toEqual(bs);
  });
});

describe('flanking in the combat estimate', () => {
  it('the computer does not block an attacking Knight of Valor with Grizzly Bears', () => {
    let s = scenario(['Plains', 'Grizzly Bears', 'Knight of Valor'], { p1: { battlefield: [{ name: 'Grizzly Bears', since: 1 }] }, p2: { battlefield: ['Knight of Valor'] } }); // can't attack on turn 1
    s = combat(s, 2);
    expect(s.log.some((l) => /Bob attacks with Knight of Valor/.test(l.text) || /attacks with Knight of Valor/.test(l.text))).toBe(true);
    expect(battlefieldNames(s, 'p1')).toContain('Grizzly Bears');
  });
  it('the computer attacks with Knight of Valor into Grizzly Bears: a blocking Bears dies, the Knight survives', () => {
    let s = scenario(['Plains', 'Grizzly Bears', 'Knight of Valor'], { p1: { battlefield: ['Knight of Valor'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = combat(s, 1);
    expect(s.log.some((l) => /Alice attacks with Knight of Valor/.test(l.text))).toBe(true);
    expect(battlefieldNames(s, 'p1')).toContain('Knight of Valor');
  });
  it('a blocker with flanking gets no -1/-1', () => {
    const { ctx, a, bs } = pair('Knight of Valor', ['Zhalfirin Crusader']);
    const o = fight(fighter(ctx, a), bs.map((b) => fighter(ctx, b)));
    expect(o.attackerDies).toBe(true);
    expect(o.killed).toEqual(bs);
  });
});

describe('rampage in the combat estimate', () => {
  it('two Grizzly Bears blocking Wolverine Pack: the Pack (a 4/6 then) survives and kills both', () => {
    const { ctx, a, bs } = pair('Wolverine Pack', ['Grizzly Bears', 'Grizzly Bears'], [WOLVERINE_PACK]);
    const o = fight(fighter(ctx, a), bs.map((b) => fighter(ctx, b)));
    expect(o.attackerDies).toBe(false);
    expect(o.killed.length).toBe(2);
    expect(fight(fighter(ctx, a), [fighter(ctx, bs[0]!)]).attackerDies).toBe(false); // one blocker: no bonus, a 2/4 survives a 2/2
  });
  it('the computer does not double-block an attacking Wolverine Pack with two Grizzly Bears', () => {
    let s = scenario(['Plains', 'Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Wolverine Pack'] }, defs: [WOLVERINE_PACK] });
    s = combat(s, 2);
    expect(battlefieldNames(s, 'p1').filter((n) => n === 'Grizzly Bears').length).toBe(2);
  });
});

describe('a block pump only against the creatures it names (Amphibious Kavu)', () => {
  it('the computer does not attack a black 3/3 into Amphibious Kavu', () => {
    let s = scenario(['Plains', 'Twilight Diviner', 'Amphibious Kavu'], { p1: { battlefield: ['Twilight Diviner'] }, p2: { battlefield: ['Amphibious Kavu'] } });
    s = combat(s, 1);
    expect(battlefieldNames(s, 'p1')).toContain('Twilight Diviner');
  });
  it('the computer still attacks Hill Giant (red) into Amphibious Kavu', () => {
    let s = scenario(['Plains', 'Hill Giant', 'Amphibious Kavu'], { p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Amphibious Kavu'] } });
    s = combat(s, 1);
    expect(s.log.some((l) => /Alice attacks with Hill Giant/.test(l.text))).toBe(true);
  });
});

describe('"As this enters, pay any amount of life" at very low life', () => {
  it('at 2 life the computer does not cast Minion of the Wastes (it would pay 0 and the creature would die)', () => {
    let s = scenario(['Swamp', 'Minion of the Wastes', 'Grizzly Bears'], { p1: { hand: ['Minion of the Wastes'], battlefield: Array(6).fill('Swamp') }, p2: { battlefield: ['Grizzly Bears'] }, life: 2 });
    for (let n = 0; n < 100 && s.turn.number <= 1; n++) {
      const d = s.pending!; const v = viewFor(s, d.player);
      s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player }).state;
    }
    expect(s.log.some((l) => /pays 0 life as Minion of the Wastes enters/.test(l.text))).toBe(false);
    expect(battlefieldNames(s, 'p1')).not.toContain('Minion of the Wastes');
  });
  it('at 20 life it still casts it and pays life', () => {
    let s = scenario(['Swamp', 'Minion of the Wastes', 'Grizzly Bears'], { p1: { hand: ['Minion of the Wastes'], battlefield: Array(6).fill('Swamp') }, p2: { battlefield: ['Grizzly Bears'] } });
    for (let n = 0; n < 100 && s.turn.number <= 1; n++) {
      const d = s.pending!; const v = viewFor(s, d.player);
      s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player }).state;
    }
    expect(battlefieldNames(s, 'p1')).toContain('Minion of the Wastes');
  });
});

describe('conditions and marked damage', () => {
  const TRACKER = card('Wildwood Tracker', 'Creature — Human Warrior', 'Whenever this creature attacks or blocks, if you control another non-Human creature, this creature gets +1/+1 until end of turn.', ['G'], '1', '1', '{G}');
  it('a block pump with an intervening "if" is not counted (Wildwood Tracker alone)', () => {
    const { ctx, bs } = pair('Grizzly Bears', ['Wildwood Tracker'], [TRACKER]);
    const f = fighter(ctx, bs[0]!);
    expect(f.asBlocker).toBeUndefined();
    expect(f.pumpsVs).toBeUndefined();
  });
  it('a blocker with damage marked dies to flanking before combat damage', () => {
    const { ctx, a, bs } = pair('Knight of Valor', ['Hill Giant']);
    const giant = { ...fighter(ctx, bs[0]!), damage: 2 }; // a 3/3 with 2 damage becomes a 2/2 with 2 damage
    const o = fight(fighter(ctx, a), [giant]);
    expect(o.attackerDies).toBe(false);
    expect(o.killed).toEqual(bs);
  });
});
