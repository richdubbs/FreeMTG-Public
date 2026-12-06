/**
 * Abilities used from the hand by discarding the card itself (CR 602.2): channel (Otawara, Soaring City; Boseiju, Who Endures) when the land is not needed
 * as a land drop, and bloodrush (Ghor-Clan Rampager) when the boost wins the game and so is worth more than casting the card.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;


function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const used = (s: GameState, name: string): string[] => logs(s).filter((t) => t.startsWith(`Bob activates ${name}`));

describe('ai-hand-abilities', () => {
  it('Otawara\'s channel bounces the opponent\'s Baneslayer Angel when the computer has six lands', () => {
    let s = sc({ p1: { battlefield: [...lands(7, 'Plains'), 'Baneslayer Angel'] }, p2: { hand: ['Otawara, Soaring City'], battlefield: [...lands(6, 'Island'), 'Grizzly Bears'] } });
    s = run(s, 2);
    expect(used(s, 'Otawara, Soaring City')).toHaveLength(1);
    expect(zone(s, 'Baneslayer Angel')).toBe('hand');
  });
  it('Boseiju\'s channel destroys the opponent\'s Glorious Anthem when another land is in the hand', () => {
    let s = sc({ p1: { battlefield: [...lands(3, 'Plains'), 'Glorious Anthem', 'Savannah Lions'] }, p2: { hand: ['Boseiju, Who Endures', 'Forest'], battlefield: lands(4, 'Forest') } });
    s = run(s, 2, (x) => zone(x, 'Glorious Anthem') === 'graveyard'); // stops before Alice's "may search" question
    expect(used(s, 'Boseiju, Who Endures')).toHaveLength(1);
    expect(zone(s, 'Glorious Anthem')).toBe('graveyard');
  });
  it('a channel land is kept to be played as a land when the computer has three lands and no other', () => {
    let s = sc({ p1: { battlefield: [...lands(3, 'Plains'), 'Glorious Anthem', 'Savannah Lions'] }, p2: { hand: ['Boseiju, Who Endures'], battlefield: lands(3, 'Forest') } });
    s = run(s, 1);
    expect(used(s, 'Boseiju, Who Endures')).toHaveLength(0);
    expect(zone(s, 'Boseiju, Who Endures')).toBe('hand');
  });
  it('bloodrush wins the game when the boost makes an unblocked attacker lethal', () => {
    let s = sc({ life: 6, p2: { hand: ['Ghor-Clan Rampager'], battlefield: ['Forest', 'Mountain', 'Grizzly Bears'] } });
    s = run(s, 2);
    expect(used(s, 'Ghor-Clan Rampager')).toHaveLength(1);
    expect(s.result?.winner).toBe('p2');
  });
  it('without the win, Ghor-Clan Rampager is cast as a creature, not discarded for bloodrush', () => {
    let s = sc({ p2: { hand: ['Ghor-Clan Rampager'], battlefield: [...lands(2, 'Forest'), ...lands(2, 'Mountain'), 'Grizzly Bears'] } });
    s = run(s, 2);
    expect(used(s, 'Ghor-Clan Rampager')).toHaveLength(0);
    expect(zone(s, 'Ghor-Clan Rampager')).toBe('battlefield');
  });
});
