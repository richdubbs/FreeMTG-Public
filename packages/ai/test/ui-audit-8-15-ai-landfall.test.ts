/**
 * The computer's land drop around landfall (CR 305.1, 603.2):
 *  - a spell that would leave too little mana for a landfall permanent waits for it when the land drop then pays for the spell (Lotus Cobra, Bears);
 *  - a landfall creature held for after combat keeps the land drop for after combat too (Grazing Gladehart), unless a landfall permanent is out already.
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
function bot(s: S): S {
  for (let i = 0; i < 60 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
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
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
/** Alice casts, paying automatically, and answers her other decisions with `answers` (by kind). */
function cast(s: S, name: string, answers: Record<string, (s: S) => unknown> = {}): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
    const k = s.pending.kind;
    s = ans(s, answers[k] ? answers[k]!(s) : { kind: 'payCost', auto: true });
  }
  return s;
}

const handOf = (s: GameState, p: string): string[] => s.zones.hand[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const NO_LAND_DRAW = { library: ['Darksteel Colossus'] };


describe('ui-audit-8-15-ai-landfall', () => {
  it('Lotus Cobra and Grizzly Bears on two Forests with a Forest in hand: Cobra first, then the land, then the Bears', () => {
    const s = run(sc({ p2: { ...NO_LAND_DRAW, hand: ['Forest', 'Lotus Cobra', 'Grizzly Bears'], battlefield: ['Forest', 'Forest'] } }), 2);
    expect(zone(s, 'Lotus Cobra')).toBe('battlefield');
    expect(zone(s, 'Grizzly Bears')).toBe('battlefield');
    expect(handOf(s, 'p2')).not.toContain('Forest');
  });
  it('Lotus Cobra and a fetch land: Cobra first, the fetch land cracked at once, two landfall mana pay for Centaur Courser', () => {
    const s = run(sc({ p2: { library: ['Darksteel Colossus', 'Forest', 'Forest'], hand: ['Wooded Foothills', 'Lotus Cobra', 'Centaur Courser'], battlefield: ['Forest', 'Forest', 'Mountain'] } }), 2);
    expect(zone(s, 'Lotus Cobra')).toBe('battlefield');
    expect(zone(s, 'Centaur Courser')).toBe('battlefield');
  });
  it('Grazing Gladehart and Grizzly Bears, four Forests and a Forest in hand: Gladehart before the land, both cast, 2 life', () => {
    const s = run(sc({ p2: { ...NO_LAND_DRAW, hand: ['Forest', 'Grazing Gladehart', 'Grizzly Bears'], battlefield: lands(4, 'Forest') } }), 2);
    expect(zone(s, 'Grazing Gladehart')).toBe('battlefield');
    expect(zone(s, 'Grizzly Bears')).toBe('battlefield');
    expect(lifeOf(s, 'p2')).toBe(22);
  });
  it('Grazing Gladehart held for after combat: the land waits for it too (2 life)', () => {
    const s = run(sc({ p2: { ...NO_LAND_DRAW, hand: ['Forest', 'Grazing Gladehart'], battlefield: ['Forest', 'Forest', 'Forest', 'Grizzly Bears'] } }), 2);
    expect(zone(s, 'Grazing Gladehart')).toBe('battlefield');
    expect(handOf(s, 'p2')).not.toContain('Forest');
    expect(lifeOf(s, 'p1')).toBe(18);
    expect(lifeOf(s, 'p2')).toBe(22);
  });
  it('Steppe Lynx out: the land is still played before combat, the fetch land cracked, the Lynx attacks for 4', () => {
    const s = run(sc({ p2: { library: ['Darksteel Colossus', 'Plains', 'Plains'], hand: ['Marsh Flats'], battlefield: ['Plains', 'Steppe Lynx'] } }), 2);
    expect(lifeOf(s, 'p1')).toBe(16);
  });
});
