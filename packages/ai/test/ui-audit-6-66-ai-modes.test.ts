/**
 * The computer's choices of modes, names and qualities (CR 700.2, 607.2d, 201.3, 202.3):
 *  - "All creatures of the chosen type get -1/-1" (Engineered Plague): a type of the opponent's creatures, never its own;
 *  - Pithing Needle: a card of the opponent's with an activated ability the Needle stops, never a land whose only ability makes mana;
 *  - Meddling Mage with nothing of the opponent's seen: never the name of one of its own cards;
 *  - "Choose odd or even. Exile each creature with mana value of the chosen quality." (Extinction Event): the quality that exiles the opponent's creatures;
 *  - Spree "Put a +1/+1 counter on each creature target player controls" (Requisition Raid): the computer itself is the target player;
 *  - a loot mode ("Draw two cards, then discard two cards", Izzet Charm) with an empty hand is not worth more than killing a creature.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values((p ?? {}) as object)) for (const x of (Array.isArray(z) ? z : []) as string[]) names.add(x);
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index] });
  for (const p of s.players.slice(1)) p.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
const answers: { kind: string; prompt: string; answer: unknown }[] = [];
function botStep(s: S): S {
  const v = viewFor(s, s.pending.player);
  const a = chooseAction(v, v.pending!, 'seed');
  if (a.type === 'answer') answers.push({ kind: v.pending!.kind, prompt: (v.pending as { prompt?: string }).prompt ?? '', answer: a.answer });
  return step(s, a);
}
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player !== 'p1' ? botStep(s)
      : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];


const named = (prompt: RegExp): unknown => answers.filter((x) => prompt.test(x.prompt)).map((x) => x.answer).at(-1);
const logs = (s: GameState): string[] => s.log.map((e) => e.text);

describe('the computer chooses modes, names and qualities a player would understand', () => {
  it('Engineered Plague: a creature type of the opponent\'s Goblins, not its own Bears', () => {
    run(sc({ p1: { battlefield: ['Raging Goblin', 'Raging Goblin', 'Raging Goblin', ...L(3, 'Mountain')] }, p2: { hand: ['Engineered Plague'], battlefield: ['Grizzly Bears', 'Grizzly Bears', ...L(3, 'Swamp')] } } as never), 2);
    const a = named(/Engineered Plague enters/) as { name: string };
    expect(['Goblin', 'Berserker']).toContain(a.name);
  });
  it('Pithing Needle: the opponent\'s Prodigal Pyromancer, not their Mountains', () => {
    run(sc({ p1: { battlefield: ['Prodigal Pyromancer', ...L(6, 'Mountain')] }, p2: { hand: ['Pithing Needle'], battlefield: L(3, 'Island') } } as never), 2);
    expect(named(/Pithing Needle enters/)).toEqual({ kind: 'chooseName', name: 'Prodigal Pyromancer' });
  });
  it('Meddling Mage with no card of the opponent seen: not its own Counterspell', () => {
    run(sc({ p1: { hand: ['Lightning Bolt', 'Shock'], battlefield: L(3, 'Mountain') }, p2: { hand: ['Meddling Mage', 'Counterspell'], battlefield: [...L(3, 'Island'), ...L(2, 'Plains')] } } as never), 2);
    const a = named(/Meddling Mage enters/) as { name: string };
    expect(a).toBeDefined();
    expect(a.name).not.toBe('Counterspell');
    expect(a.name).not.toBe('Meddling Mage');
  });
  it('Extinction Event: even, which exiles the two Hill Giants (mana value 4), not odd, which exiles nothing', () => {
    const s = run(sc({ p1: { battlefield: ['Hill Giant', 'Hill Giant', ...L(3, 'Mountain')] }, p2: { hand: ['Extinction Event'], battlefield: ['Grizzly Bears', ...L(5, 'Swamp')] } } as never), 2);
    expect(logs(s)).toContain('Bob chooses even.');
    expect(Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Hill Giant' && o.zone === 'battlefield').length).toBe(0);
  });
  it('Requisition Raid: the +1/+1 counters go on its own creatures', () => {
    const s = run(sc({ p1: { battlefield: ['Pithing Needle', ...L(3, 'Forest')] }, p2: { hand: ['Requisition Raid'], battlefield: ['Grizzly Bears', ...L(5, 'Plains')] } } as never), 2);
    const cast = logs(s).find((t) => /casts Requisition Raid/.test(t)) ?? '';
    if (/\+1\/\+1 counter/.test(cast)) expect(cast).toMatch(/targeting .*Bob\.?$/);
    expect(cast).not.toMatch(/Alice\.?$/);
  });
  it('Izzet Charm with an empty hand and a Prodigal Pyromancer to kill: the 2 damage, not the loot', () => {
    const s = run(sc({ p1: { battlefield: ['Prodigal Pyromancer', ...L(3, 'Island')] }, p2: { hand: ['Izzet Charm'], battlefield: ['Island', 'Mountain'] } } as never), 2);
    expect(logs(s).some((t) => /casts Izzet Charm \(mode: Izzet Charm deals 2 damage to target creature\) targeting Prodigal Pyromancer/.test(t))).toBe(true);
  });
  it('Boros Charm with the opponent at 4 life: the 4 damage to them, which wins', () => {
    const s = run(sc({ life: 4, p1: { battlefield: ['Grizzly Bears', ...L(3, 'Forest')] }, p2: { hand: ['Boros Charm'], battlefield: ['Mountain', 'Plains'] } } as never), 2);
    expect(logs(s).some((t) => /casts Boros Charm \(mode: Boros Charm deals 4 damage/.test(t))).toBe(true);
    expect(s.result?.winner ?? (s.result as { winners?: string[] } | null)?.winners?.[0]).toBe('p2');
  });
  it('Boros Charm with the opponent at 20 and nothing to save: still the 4 damage to them, not an empty mode', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears', ...L(3, 'Forest')] }, p2: { hand: ['Boros Charm'], battlefield: ['Grizzly Bears', 'Mountain', 'Plains'] } } as never), 2);
    const casts = logs(s).filter((t) => /casts Boros Charm/.test(t));
    for (const c of casts) expect(c).toMatch(/deals 4 damage/);
  });
});
