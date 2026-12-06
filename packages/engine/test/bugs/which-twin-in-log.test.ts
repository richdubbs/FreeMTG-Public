/**
 * Two permanents of the same name are told apart in the log (CR 400.2: the battlefield and the stack are public): "Serra Angel (Bob's) blocks Serra Angel
 * (Alice's)", and a player's token copy is "Serra Angel (token copy)" beside their card, two cards alike "Serra Angel (#2)".
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, findAll, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const ANGEL = card('Serra Angel', 'Creature — Angel', 'Flying\nVigilance', '{3}{W}{W}', ['4', '4']);
const COUNTERPART = card('Cackling Counterpart', 'Instant', "Create a token that's a copy of target creature you control.\nFlashback {5}{U}{U} (You may cast this card from your graveyard for its flashback cost. Then exile it.)", '{1}{U}{U}');
const SOVEREIGN = card('Luminarch Aspirant', 'Creature — Human Cleric', 'At the beginning of combat on your turn, put a +1/+1 counter on target creature you control.', '{1}{W}', ['1', '1']);
const BLADE = card('Doom Blade', 'Instant', 'Destroy target nonblack creature.', '{1}{B}');
const lines = (s: GameState): string[] => s.log.map((l) => l.text);

function cast(s: GameState, spell: string, target: string): GameState {
  s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } as DecisionAnswer);
    else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else break;
  }
  for (let i = 0; i < 12 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('which of two cards of the same name', () => {
  it('a blocker and an attacker of the same name say whose each is, in the block and damage lines', () => {
    let s = scenario([], { p1: { battlefield: ['Serra Angel'] }, p2: { battlefield: ['Serra Angel'] }, defs: [ANGEL] });
    for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    const mine = find(s, 'Serra Angel', 'battlefield', 'p1');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: mine, defender: 'p2' }] } as DecisionAnswer);
    expect(lines(s)).toContain('Alice attacks with Serra Angel (attacking Bob).');
    for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = pass(s);
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: find(s, 'Serra Angel', 'battlefield', 'p2'), attacker: mine }] } as DecisionAnswer);
    expect(lines(s)).toContain("Bob blocks: Serra Angel (Bob's) blocks Serra Angel (Alice's).");
    for (let i = 0; i < 20 && !lines(s).some((l) => /combat damage/.test(l)); i++) s = pass(s);
    expect(lines(s)).toEqual(expect.arrayContaining(["Serra Angel (Alice's) deals 4 combat damage to Serra Angel (Bob's).", "Serra Angel (Bob's) deals 4 combat damage to Serra Angel (Alice's)."]));
  });

  it('a token copy beside the card it copies is "(token copy)"', () => {
    let s = scenario(['Island', 'Swamp'], { p1: { battlefield: ['Serra Angel', ...Array(9).fill('Island'), ...Array(3).fill('Swamp')], hand: ['Cackling Counterpart', 'Doom Blade'] }, defs: [ANGEL, COUNTERPART, BLADE] });
    s = cast(s, 'Cackling Counterpart', find(s, 'Serra Angel', 'battlefield', 'p1'));
    const angels = findAll(s, 'Serra Angel', 'battlefield', 'p1');
    expect(angels).toHaveLength(2);
    const token = angels.find((id) => s.objects[id]!.kind === 'token')!;
    const n = s.log.length;
    s = cast(s, 'Doom Blade', token);
    const after = lines(s).slice(n);
    expect(after.some((l) => /Doom Blade targeting Serra Angel \(token copy\)/.test(l))).toBe(true);
    expect(after).toContain('Doom Blade resolves: Serra Angel (token copy) is destroyed.');
  });

  it('two cards alike under one player are numbered in board order', () => {
    let s = scenario(['Swamp'], { p1: { battlefield: [...Array(2).fill('Swamp')], hand: ['Doom Blade'] }, p2: { battlefield: ['Serra Angel', 'Serra Angel'] }, defs: [ANGEL, BLADE] });
    const second = findAll(s, 'Serra Angel', 'battlefield', 'p2')[1]!;
    const n = s.log.length;
    s = cast(s, 'Doom Blade', second);
    const after = lines(s).slice(n);
    expect(after.some((l) => /Doom Blade targeting Serra Angel \(#2\)/.test(l))).toBe(true);
    expect(after).toContain('Doom Blade resolves: Serra Angel (#2) is destroyed.');
  });

  it('two of one name under one player trigger: the log says which one put each ability on the stack', () => {
    let s = scenario([], { p1: { battlefield: ['Luminarch Aspirant', 'Luminarch Aspirant'] }, defs: [SOVEREIGN] });
    const first = findAll(s, 'Luminarch Aspirant', 'battlefield', 'p1')[0]!;
    for (let i = 0; i < 40 && !(s.zones.stack.length === 2 && s.pending?.kind === 'priority'); i++) {
      if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: first }] } as DecisionAnswer);
      else if (s.pending?.kind === 'order') s = answer(s, { kind: 'order', ids: s.pending.items.map((x) => x.id) } as DecisionAnswer);
      else s = pass(s);
    }
    expect(lines(s).some((l) => /Alice puts Luminarch Aspirant \(#1\)'s triggered ability on the stack/.test(l))).toBe(true);
    expect(lines(s).some((l) => /Alice puts Luminarch Aspirant \(#2\)'s triggered ability on the stack/.test(l))).toBe(true);
  });
});
