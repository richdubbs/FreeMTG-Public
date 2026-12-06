/**
 * Pump-then-fight and pump-then-bite spells (CR 701.14a, 608.2c): the bot counts the spell's own boost (and X) when it judges the fight, and the power
 * of the creature that deals the damage when it judges a bite.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario, type Zones } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (name: string, cost: string, type: string, text: string): CardDef =>
  compileCard({ oracle_id: name, name, layout: 'normal', mana_cost: cost, cmc: 2, type_line: type, oracle_text: text, colors: ['G'], color_identity: ['G'], keywords: [] } as never);
const EXTRA = [
  card('Tail Swipe', '{1}{G}', 'Instant', "Choose target creature you control and target creature you don't control. If you cast this spell during your main phase, the creature you control gets +1/+1 until end of turn. Then those creatures fight each other."),
  card("Domri's Ambush", '{R}{G}', 'Sorcery', "Put a +1/+1 counter on target creature you control. Then that creature deals damage equal to its power to target creature or planeswalker you don't control."),
  card('Prey Upon', '{G}', 'Sorcery', "Target creature you control fights target creature you don't control."),
  card('Rabid Bite', '{1}{G}', 'Sorcery', "Target creature you control deals damage equal to its power to target creature you don't control."),
];
const SYN = new Set(EXTRA.map((d) => d.name));
const name = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;

/** The bot's first main phase: its casts, the targets it chooses (card names), and the opponent's creatures left at the end of it. */
function mainPhase(cards: string[], p1: Zones, p2: Zones): { casts: string[]; targets: string[][]; theirs: string[]; mine: string[] } {
  let s = scenario([...cards.filter((c) => !SYN.has(c)), 'Forest', 'Mountain'], { p1, p2, defs: EXTRA });
  const casts: string[] = [];
  const targets: string[][] = [];
  for (let i = 0; i < 40 && s.pending && !s.result && s.turn.step === 'main1'; i++) {
    const v = viewFor(s, s.pending.player);
    const a = chooseAction(v, v.pending!, 'scenario');
    if (a.type === 'cast') casts.push(name(s, a.card));
    if (a.type === 'answer' && a.answer.kind === 'chooseTargets') targets.push(a.answer.targets.flatMap((t) => (t.kind === 'object' ? [name(s, t.id)] : [])));
    s = act(s, a);
  }
  const on = (p: string): string[] => Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === p && s.defs[o.defId]!.faces[0]!.types.includes('Creature')).map((o) => s.defs[o.defId]!.name);
  return { casts, targets, theirs: on('p2'), mine: on('p1') };
}
const F = (n: number): string[] => Array(n).fill('Forest') as string[];

describe('pump then fight', () => {
  it('Savage Swipe: Grizzly Bears gets +2/+2 and kills Hill Giant', () => {
    const r = mainPhase(['Savage Swipe', 'Grizzly Bears', 'Hill Giant'], { hand: ['Savage Swipe'], battlefield: ['Grizzly Bears', ...F(1)] }, { battlefield: ['Hill Giant'] });
    expect(r.casts).toContain('Savage Swipe');
    expect(r.theirs).not.toContain('Hill Giant');
    expect(r.mine).toContain('Grizzly Bears');
  });

  it('Savage Swipe gives nothing to a creature whose power is not 2: no cast for an even trade (Hill Giant against Hill Giant)', () => {
    const r = mainPhase(['Savage Swipe', 'Hill Giant'], { hand: ['Savage Swipe'], battlefield: ['Hill Giant', ...F(1)] }, { battlefield: ['Hill Giant'] });
    expect(r.casts).not.toContain('Savage Swipe');
  });

  it('Primal Might: X makes Grizzly Bears big enough to win against Hill Giant', () => {
    const r = mainPhase(['Primal Might', 'Grizzly Bears', 'Hill Giant'], { hand: ['Primal Might'], battlefield: ['Grizzly Bears', ...F(3)] }, { battlefield: ['Hill Giant'] });
    expect(r.casts).toContain('Primal Might');
    expect(r.theirs).not.toContain('Hill Giant');
    expect(r.mine).toContain('Grizzly Bears');
  });

  it('Tail Swipe in the main phase: Hill Giant gets +1/+1 and beats the other Hill Giant', () => {
    const r = mainPhase(['Tail Swipe', 'Hill Giant'], { hand: ['Tail Swipe'], battlefield: ['Hill Giant', ...F(2)] }, { battlefield: ['Hill Giant'] });
    expect(r.casts).toContain('Tail Swipe');
    expect(r.theirs).toEqual([]);
    expect(r.mine).toEqual(['Hill Giant']);
  });

  it('Savage Swipe picks the creature the boost applies to (Grizzly Bears, not Llanowar Elves) against Hill Giant', () => {
    const r = mainPhase(['Savage Swipe', 'Grizzly Bears', 'Hill Giant', 'Llanowar Elves'], { hand: ['Savage Swipe'], battlefield: ['Grizzly Bears', 'Llanowar Elves', ...F(1)] }, { battlefield: ['Hill Giant'] });
    expect(r.targets[0]).toEqual(['Grizzly Bears']);
  });
});

describe('a pump first, then a fight spell', () => {
  it('casts Giant Growth on Grizzly Bears, then Prey Upon kills Hill Giant', () => {
    const r = mainPhase(['Prey Upon', 'Giant Growth', 'Grizzly Bears', 'Hill Giant'], { hand: ['Prey Upon', 'Giant Growth'], battlefield: ['Grizzly Bears', ...F(2)] }, { battlefield: ['Hill Giant'] });
    expect(r.casts).toEqual(['Giant Growth', 'Prey Upon']);
    expect(r.theirs).toEqual([]);
    expect(r.mine).toEqual(['Grizzly Bears']);
  });

  it('keeps Giant Growth when there is mana for only one of the two', () => {
    const r = mainPhase(['Prey Upon', 'Giant Growth', 'Grizzly Bears', 'Hill Giant'], { hand: ['Prey Upon', 'Giant Growth'], battlefield: ['Grizzly Bears', ...F(1)] }, { battlefield: ['Hill Giant'] });
    expect(r.casts).toEqual([]);
  });

  it('casts only Prey Upon when it already wins without the pump', () => {
    const r = mainPhase(['Prey Upon', 'Giant Growth', 'Grizzly Bears', 'Llanowar Elves'], { hand: ['Prey Upon', 'Giant Growth'], battlefield: ['Grizzly Bears', ...F(2)] }, { battlefield: ['Llanowar Elves'] });
    expect(r.casts).toEqual(['Prey Upon']);
  });
});

describe('pump then bite', () => {
  it("Domri's Ambush: the +1/+1 counter lets Grizzly Bears deal 3 to Hill Giant", () => {
    const r = mainPhase(["Domri's Ambush", 'Grizzly Bears', 'Hill Giant'], { hand: ["Domri's Ambush"], battlefield: ['Grizzly Bears', 'Mountain', ...F(1)] }, { battlefield: ['Hill Giant'] });
    expect(r.casts).toContain("Domri's Ambush");
    expect(r.theirs).not.toContain('Hill Giant');
  });

  it('Rabid Bite: the bigger creature bites (Craw Wurm deals 6, not Grizzly Bears 2) and kills Hill Giant', () => {
    const r = mainPhase(['Rabid Bite', 'Grizzly Bears', 'Craw Wurm', 'Hill Giant'], { hand: ['Rabid Bite'], battlefield: ['Grizzly Bears', 'Craw Wurm', ...F(2)] }, { battlefield: ['Hill Giant'] });
    expect(r.casts).toContain('Rabid Bite');
    expect(r.theirs).not.toContain('Hill Giant');
  });

  it('Rabid Bite is kept when no creature of the bot can kill anything with it', () => {
    const r = mainPhase(['Rabid Bite', 'Llanowar Elves', 'Hill Giant'], { hand: ['Rabid Bite'], battlefield: ['Llanowar Elves', ...F(2)] }, { battlefield: ['Hill Giant'] });
    expect(r.casts).not.toContain('Rabid Bite');
  });
});
