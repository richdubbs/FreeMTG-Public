/**
 * What the computer takes with a tutor (CR 701.23a): a card it can cast over a bigger one of a color none of its mana makes (Worldly Tutor, Vampiric
 * Tutor), and the removal spell that stops a lethal attack over its biggest threat (Demonic Tutor). A search into the graveyard (Entomb) still takes the
 * biggest card.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const BYNAME = new Map<string, string>(); for (const l of LINES) { const n = (JSON.parse(l) as { name: string }).name; if (!BYNAME.has(n)) BYNAME.set(n, l); }
const indexCard = (name: string): CardDef => compileCard(JSON.parse(BYNAME.get(name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: NonNullable<Opts>, life = 20): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  s.players[1]!.life = life;
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const zone = (s: GameState, z: string) => Object.values(s.objects).filter((o) => o.zone === z && o.owner === 'p2').map((o) => s.defs[o.defId]!.name).sort().join(', ');
const lib = (xs: string[]) => ['Swamp', 'Swamp', ...xs, 'Swamp', 'Swamp'];
const turn2 = (opts: NonNullable<Opts>, life = 20) => run(sc(opts, life), 2);

describe('a tutor takes the card the computer can use', () => {
  it('Worldly Tutor with four Forests: Craw Wurm, not Shivan Dragon', () => {
    const s = turn2({ p2: { hand: ['Worldly Tutor'], battlefield: ['Forest', 'Forest', 'Forest', 'Forest'], library: lib(['Shivan Dragon', 'Craw Wurm']) } });
    expect(zone(s, 'hand')).toBe('Craw Wurm');
  });
  it('Vampiric Tutor with two Swamps: Sengir Vampire, not Shivan Dragon', () => {
    const s = turn2({ p2: { hand: ['Vampiric Tutor'], battlefield: ['Swamp', 'Swamp'], library: lib(['Shivan Dragon', 'Sengir Vampire']) } });
    expect(zone(s, 'hand')).toBe('Sengir Vampire');
  });
  it('Demonic Tutor at 4 life facing Serra Angel: Murder, and the Angel dies', () => {
    const s = turn2({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Demonic Tutor'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'], library: lib(['Sengir Vampire', 'Murder', 'Griselbrand']) } }, 4);
    expect(zone(s, 'graveyard')).toBe('Demonic Tutor, Murder');
    expect(Object.values(s.objects).some((o) => o.zone === 'battlefield' && s.defs[o.defId]!.name === 'Serra Angel')).toBe(false);
  });
  it('Demonic Tutor with no lethal attack coming: its biggest castable threat', () => {
    const s = turn2({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Demonic Tutor'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'], library: lib(['Sengir Vampire', 'Murder', 'Griselbrand']) } });
    expect(zone(s, 'hand')).toBe('Griselbrand');
  });
  it('Entomb with Reanimate still puts the biggest creature into the graveyard, whatever its color', () => {
    const s = turn2({ p2: { hand: ['Entomb', 'Reanimate'], battlefield: ['Swamp', 'Swamp'], library: ['Swamp', 'Swamp', 'Sengir Vampire', 'Shivan Dragon', 'Swamp'] } });
    expect(zone(s, 'battlefield')).toContain('Shivan Dragon');
  });
});
