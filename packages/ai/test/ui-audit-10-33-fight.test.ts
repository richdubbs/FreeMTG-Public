/**
 * Fight and bite spells against a board with deathtouch on the bot's side (CR 701.14a, 702.2b, 120.3).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario, type Zones } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (name: string, cost: string, type: string, text: string): CardDef =>
  compileCard({ oracle_id: name, name, layout: 'normal', mana_cost: cost, cmc: 2, type_line: type, oracle_text: text, colors: ['G'], color_identity: ['G'], keywords: [] } as never);
const EXTRA = [
  card('Prey Upon', '{G}', 'Sorcery', "Target creature you control fights target creature you don't control."),
  card('Rabid Bite', '{1}{G}', 'Sorcery', "Target creature you control deals damage equal to its power to target creature you don't control."),
];
const SYN = new Set(EXTRA.map((d) => d.name));
const name = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;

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

describe('bites and fights with a deathtouch creature', () => {
  it('Rabid Bite: Typhoid Rats bites Hill Giant (one card), not Grizzly Bears twice', () => {
    const r = mainPhase(['Rabid Bite', 'Grizzly Bears', 'Typhoid Rats', 'Hill Giant', 'Darksteel Myr'],
      { hand: ['Rabid Bite', 'Rabid Bite'], battlefield: ['Grizzly Bears', 'Typhoid Rats', ...F(4)] }, { battlefield: ['Hill Giant', 'Darksteel Myr'] });
    expect(r.theirs).not.toContain('Hill Giant');
    expect(r.casts).toEqual(['Rabid Bite']);
    expect(r.targets[0]).toEqual(['Typhoid Rats']);
  });

  it('Rabid Bite: the deathtouch creature bites even when a bigger creature of the bot could not kill (Typhoid Rats, not Grizzly Bears, on Hill Giant)', () => {
    const r = mainPhase(['Rabid Bite', 'Grizzly Bears', 'Typhoid Rats', 'Hill Giant'],
      { hand: ['Rabid Bite'], battlefield: ['Grizzly Bears', 'Typhoid Rats', ...F(2)] }, { battlefield: ['Hill Giant'] });
    expect(r.targets[0]).toEqual(['Typhoid Rats']);
    expect(r.theirs).toEqual([]);
  });

  it('Rabid Bite is kept when the only creature across is indestructible (Darksteel Myr), deathtouch or not', () => {
    const r = mainPhase(['Rabid Bite', 'Typhoid Rats', 'Darksteel Myr'],
      { hand: ['Rabid Bite'], battlefield: ['Typhoid Rats', ...F(2)] }, { battlefield: ['Darksteel Myr'] });
    expect(r.casts).not.toContain('Rabid Bite');
  });
});

describe('pump-then-fight spells with nothing to fight', () => {
  it('Primal Might is kept when the opponent has no creature (no X = 0 cast on its own Glistener Elf)', () => {
    const r = mainPhase(['Primal Might', 'Glistener Elf'], { hand: ['Primal Might'], battlefield: ['Glistener Elf', ...F(2)] }, { battlefield: [] });
    expect(r.casts).not.toContain('Primal Might');
  });
});
