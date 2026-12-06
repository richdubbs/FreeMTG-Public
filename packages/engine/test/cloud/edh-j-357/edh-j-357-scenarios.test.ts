/**
 * edh-j-357 (Commander replacement worker): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory and listed as unverified in the record.
 *
 *   CR 603.7, 508.4, 509.1b, 611.2a   "{0}: Exile ~. Return it to the battlefield under its owner's control tapped and attacking at the beginning of that player's next declare attackers step. It can't be blocked that combat."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { answer, find, findAll, pass, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { activate, resolveAll } from '../../m5/cr-examples/helpers';

function mk(name: string, type: string, text: string, p?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;

const BLINK = mk('Test Phantom', 'Creature — Spirit', "{0}: Exile ~. Return it to the battlefield under its owner's control tapped and attacking at the beginning of that player's next declare attackers step. It can't be blocked that combat.", ['3', '3']);
const WALL = mk('Test Wall', 'Creature — Wall', 'Defender', ['0', '4']);
const BEAR = mk('Test Bear', 'Creature — Bear', '', ['1', '1']);
const DEFS = [BLINK, WALL, BEAR];

describe("CR 603.7, 508.4, 509.1b: \"Return it ... tapped and attacking at the beginning of that player's next declare attackers step. It can't be blocked that combat.\"", () => {
  it('the synthetic creature is automated', () => expect(full(BLINK), JSON.stringify(BLINK.automation)).toBe(true));
  it('fail closed: a version whose return is for you or at the end step, or whose second sentence says another duration, stays manual', () => {
    const t = (txt: string) => full(mk('Test A', 'Creature — Spirit', txt, ['1', '1']));
    expect(t("{0}: Exile ~. Return it to the battlefield under its owner's control tapped and attacking at the beginning of your next declare attackers step. It can't be blocked that combat.")).toBe(false);
    expect(t("{0}: Exile ~. Return it to the battlefield under its owner's control tapped and attacking at the beginning of that player's next end step. It can't be blocked that combat.")).toBe(false);
    expect(t("{0}: Exile ~. Return it to the battlefield under its owner's control tapped and attacking at the beginning of that player's next declare attackers step. It can't be blocked that turn.")).toBe(false);
  });

  /** p1 activates in the first main phase; the Phantom is exiled; p2 has a Wall that could block. */
  function start(): { s: GameState; id: string } {
    let s = scenario(['Island'], { defs: DEFS, p1: { battlefield: ['Test Phantom', 'Test Bear'] }, p2: { battlefield: ['Test Wall'] } });
    const id = find(s, 'Test Phantom', 'battlefield');
    s = activate(s, id, [], /Exile/i);
    s = resolveAll(s);
    expect(s.zones.exile.some((x) => s.objects[x]!.defId === 'Test Phantom'), 'exiled').toBe(true);
    return { s, id };
  }

  it('returns at the owner\'s declare attackers step tapped and attacking, and cannot be blocked that combat', () => {
    let { s } = start();
    s = declareAttackers(toDeclareAttackers(s), [[find(s, 'Test Bear', 'battlefield')]]);
    // the delayed trigger waits on the stack at the beginning of the declare attackers step
    s = passUntil(s, (x) => x.zones.battlefield.some((b) => x.objects[b]!.defId === 'Test Phantom') || x.pending?.kind === 'declareBlockers', 'the return', 20);
    const ph = find(s, 'Test Phantom', 'battlefield');
    expect(s.objects[ph]!.tapped, 'tapped').toBe(true);
    expect(s.combat?.attackers?.some((a: { id: string }) => a.id === ph) ?? false, 'attacking').toBe(true);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'blockers', 20);
    // the Wall may not block the returned creature
    const wall = find(s, 'Test Wall', 'battlefield');
    expect(() => declareBlockers(s, [[wall, ph]])).toThrow();
    s = declareBlockers(s, [[wall, find(s, 'Test Bear', 'battlefield')]]); // the Wall blocks the Bear, the only creature it may block
    s = passUntil(s, (x) => x.turn.step === 'endCombat' || x.turn.step === 'main2', 'damage', 20);
    expect(life(s, 'p2'), 'the Phantom dealt 3 unblocked; the Bear was blocked').toBe(17);
  });

  it('ruling 2025-10-02: it returns during its owner\'s declare attackers step even if its owner declares no attackers (it is back that turn, tapped)', () => {
    let { s } = start();
    s = declareAttackers(toDeclareAttackers(s), []); // the owner declares no attackers
    s = passUntil(s, (x) => x.turn.step === 'main2' && x.pending?.kind === 'priority', 'the second main phase', 40);
    const ph = find(s, 'Test Phantom', 'battlefield');
    expect(s.objects[ph]!.tapped, 'it returned tapped this turn').toBe(true);
    expect(s.turn.number, 'in the same turn').toBe(start().s.turn.number);
  });

  it('negative: activated after combat, it does not return in that turn (the next declare attackers step is a later turn)', () => {
    let s = scenario(['Island'], { defs: DEFS, p1: { battlefield: ['Test Phantom', 'Test Bear'] }, p2: { battlefield: ['Test Wall'] } });
    const id = find(s, 'Test Phantom', 'battlefield');
    s = declareAttackers(toDeclareAttackers(s), []);
    s = passUntil(s, (x) => x.turn.step === 'main2' && x.pending?.kind === 'priority', 'main 2', 30);
    s = activate(s, id, [], /Exile/i);
    s = resolveAll(s);
    s = passUntil(s, (x) => x.turn.activePlayer === 'p2', "p2's turn", 40);
    expect(findAll(s, 'Test Phantom', 'battlefield').length, 'not back during the opponent turn').toBe(0);
    expect(s.zones.exile.some((x) => s.objects[x]!.defId === 'Test Phantom'), 'still exiled').toBe(true);
    // it does return at p1's next declare attackers step (a later turn)
    s = passUntil(s, (x) => x.turn.activePlayer === 'p1' && x.turn.step === 'declareAttackers', "p1's next declare attackers step", 80);
    s = declareAttackers(s, []);
    s = passUntil(s, (x) => x.turn.activePlayer === 'p1' && x.turn.step === 'main2' && x.pending?.kind === 'priority', "p1's next second main phase", 80);
    expect(findAll(s, 'Test Phantom', 'battlefield').length, 'back on the later turn').toBe(1);
  });
});

describe('CR 506.3e, 509.3a, 508.4: "Whenever ~ blocks a creature, you may return ~ to its owner\'s hand. If you do, you may put a creature card from your hand onto the battlefield blocking that creature."', () => {
  const SHIFTER = mk('Test Shifter', 'Creature — Illusion', "Whenever this creature blocks a creature, you may return this creature to its owner's hand. If you do, you may put a creature card from your hand onto the battlefield blocking that creature.", ['1', '1']);
  const GIANT = mk('Test Giant', 'Creature — Giant', '', ['5', '5']);
  const DEFS2 = [SHIFTER, GIANT, BEAR];
  it('the synthetic creature is automated', () => expect(full(SHIFTER), JSON.stringify(SHIFTER.automation)).toBe(true));

  /** p1 attacks with the Bear; p2's Shifter blocks it; p2 answers the trigger with `yes`, then picks the Giant (or nothing). */
  function play(yes: boolean, pick: boolean): GameState {
    let s = scenario(['Island'], { defs: DEFS2, p1: { battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Shifter'], hand: ['Test Giant'] } });
    const bear = find(s, 'Test Bear', 'battlefield');
    const shifter = find(s, 'Test Shifter', 'battlefield');
    s = declareAttackers(toDeclareAttackers(s), [[bear]]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'blockers', 20);
    s = declareBlockers(s, [[shifter, bear]]);
    for (let i = 0; i < 30 && s.pending?.kind !== undefined; i++) {
      const k = s.pending.kind;
      if (k === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
      else if (k === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: pick ? [find(s, 'Test Giant', 'hand')] : [] });
      else if (k === 'priority' && s.zones.stack.length > 0) s = pass(s);
      else break;
    }
    return s;
  }

  it('puts the creature card onto the battlefield blocking the attacker the Shifter blocked', () => {
    const s = play(true, true);
    const giant = find(s, 'Test Giant', 'battlefield');
    const bear = find(s, 'Test Bear', 'battlefield');
    expect(findAll(s, 'Test Shifter', 'hand').length, 'the Shifter went back to its owner hand').toBe(1);
    expect(s.combat!.blockers.some((b) => b.id === giant && b.blocking.includes(bear)), 'the Giant blocks the Bear').toBe(true);
    expect(s.combat!.attackers.find((a) => a.id === bear)!.blockedBy).toContain(giant);
  });
  it('negative: declining the return puts nothing onto the battlefield and the Shifter keeps blocking', () => {
    const s = play(false, true);
    expect(findAll(s, 'Test Giant', 'battlefield').length).toBe(0);
    expect(findAll(s, 'Test Shifter', 'battlefield').length).toBe(1);
  });
  it('negative: choosing no card puts nothing onto the battlefield', () => {
    const s = play(true, false);
    expect(findAll(s, 'Test Giant', 'battlefield').length).toBe(0);
    expect(findAll(s, 'Test Giant', 'hand').length).toBe(1);
  });
});
