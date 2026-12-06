/**
 * The computer's mode choices on its own modal spells (CR 700.2, 700.2d, 702.120a):
 *  - Abzan Charm at 2 life with nothing to exile: not cast (its only open mode, "draw two cards and lose 2 life", would kill it); with a creature to
 *    exile it is still cast;
 *  - Mystic Confluence against one creature: one bounce and two cards, not the same creature bounced three times;
 *  - Fiery Confluence against two 1/1s with its own 2/2 out: one ping and 4 damage to the opponent, not three pings that kill its own creature;
 *    against a 3-toughness creature three pings;
 *  - Collective Brutality (escalate, discard a card): never more modes than it has cards to discard, and not its good cards for small extra modes.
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
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const cast = (s: GameState, name: string): string | undefined => logs(s).find((t) => t.startsWith(`Bob casts ${name}`));

describe('the computer picks the modes of its modal spells sensibly', () => {
  it('Abzan Charm at 2 life with nothing to exile: kept, not cast to draw two and die', () => {
    const s0 = sc({ p1: { battlefield: [...L(2, 'Plains')] }, p2: { hand: ['Abzan Charm'], battlefield: ['Plains', 'Swamp', 'Forest'] } } as never);
    s0.players[1]!.life = 2;
    const s = run(s0, 4);
    expect(cast(s, 'Abzan Charm')).toBeUndefined();
    expect(s.result).toBeFalsy();
    expect(s.players[1]!.life).toBe(2);
  });
  it('Abzan Charm at 2 life with a Serra Angel to exile: cast on the Angel', () => {
    const s0 = sc({ p1: { battlefield: ['Serra Angel', ...L(2, 'Plains')] }, p2: { hand: ['Abzan Charm'], battlefield: ['Plains', 'Swamp', 'Forest'] } } as never);
    s0.players[1]!.life = 2;
    expect(cast(run(s0, 4), 'Abzan Charm')).toMatch(/Exile target creature/);
  });
  it('Mystic Confluence against one Serra Angel: bounce it once and draw two', () => {
    const s = run(sc({ p1: { battlefield: ['Serra Angel', ...L(2, 'Plains')] }, p2: { hand: ['Mystic Confluence'], battlefield: [...L(5, 'Island')] } } as never), 4);
    expect(cast(s, 'Mystic Confluence')).toMatch(/modes: Return target creature to its owner's hand; Draw a card; Draw a card\)/);
  });
  it('Fiery Confluence against two Llanowar Elves with its own Grizzly Bears out: one ping, 4 to the face, the Bears live', () => {
    const s = run(sc({ p1: { battlefield: ['Llanowar Elves', 'Llanowar Elves', ...L(2, 'Plains')] }, p2: { hand: ['Fiery Confluence'], battlefield: ['Grizzly Bears', ...L(4, 'Mountain')] } } as never), 2);
    const line = cast(s, 'Fiery Confluence')!;
    expect(line.match(/1 damage to each creature/g)).toHaveLength(1);
    expect(line.match(/2 damage to each opponent/g)).toHaveLength(2);
    expect(s.zones.battlefield.some((id) => s.objects[id]?.controller === 'p2' && s.defs[s.objects[id]!.defId]?.name === 'Grizzly Bears')).toBe(true);
  });
  it('Fiery Confluence against a Hill Giant: three pings kill it', () => {
    const s = run(sc({ p1: { battlefield: ['Hill Giant', ...L(2, 'Plains')] }, p2: { hand: ['Fiery Confluence'], battlefield: [...L(4, 'Mountain')] } } as never), 2);
    expect(cast(s, 'Fiery Confluence')!.match(/1 damage to each creature/g)).toHaveLength(3);
  });
  it('Collective Brutality with no card to discard: one mode, a cast the game accepts', () => {
    const s = run(sc({ p1: { battlefield: [...L(2, 'Plains')] }, p2: { hand: ['Collective Brutality'], battlefield: ['Grizzly Bears', ...L(2, 'Swamp')] } } as never), 2);
    expect(cast(s, 'Collective Brutality')).toMatch(/\(mode: /);
  });
  it('Collective Brutality does not discard its Serra Angel and Hill Giant for two small extra modes', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears', ...L(2, 'Plains')], hand: ['Lightning Bolt'] }, p2: { hand: ['Collective Brutality', 'Serra Angel', 'Hill Giant'], battlefield: [...L(2, 'Swamp')] } } as never), 2);
    expect(cast(s, 'Collective Brutality')).toMatch(/\(mode: Target creature gets -2\/-2/);
    expect(logs(s).some((t) => /discards (Serra Angel|Hill Giant)/.test(t))).toBe(false);
  });
});
