/**
 * Creatures with "{T}: ~ deals 1 damage to any target" and tappers on the computer's side: damage from a source with deathtouch destroys any creature
 * (CR 702.2b, 704.5h), so a pinger wearing Basilisk Collar kills the biggest creature; a tapper used in the opponent's upkeep stops that creature
 * attacking (CR 508.1a) and keeps it tapped through the computer's next turn (CR 502.3).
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
type Hook = (s: S) => S | null;
function run(s: S, turn: number, o: { attack?: string[]; block?: [string, string][]; hook?: Hook; attackTurn?: number } = {}): S {
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    const h = o.hook?.(s); if (h) { s = h; continue; }
    if (k === 'declareBlockers') {
      const att = s.combat?.attackers[0]?.id;
      s = ans(s, { kind: k, blocks: (o.block ?? []).filter(() => att).map(([b]) => ({ blocker: find(s, b, 'battlefield', 'p1'), attacker: att })) });
    } else if (k === 'declareAttackers') {
      const atts = s.turn.number === (o.attackTurn ?? 1) ? (o.attack ?? []).map((n) => find(s, n, 'battlefield', 'p1')).filter((id) => !s.objects[id]!.tapped).map((id) => ({ attacker: id, defender: 'p2' })) : [];
      s = ans(s, { kind: k, attacks: atts });
    } else if (k !== 'priority') { const v = viewFor(s, 'p1'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const zone = (s: GameState, name: string, owner: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === owner)?.zone;
function attach(s: S, what: string, to: string) { Object.assign(s.objects[find(s, what, 'battlefield', 'p2')]!, { attachedTo: find(s, to, 'battlefield', 'p2') }); }

describe('ai-pingers', () => {
  it('a Prodigal Sorcerer wearing Basilisk Collar kills Serra Angel instead of pinging the player', () => {
    const s = sc({ p1: { battlefield: ['Serra Angel', 'Grizzly Bears', ...lands(2, 'Plains')] }, p2: { battlefield: ['Prodigal Sorcerer', 'Basilisk Collar', ...lands(2, 'Island')] } });
    attach(s, 'Basilisk Collar', 'Prodigal Sorcerer');
    const t = run(s, 3);
    expect(zone(t, 'Serra Angel', 'p1')).toBe('graveyard');
    expect(t.players[0]!.life).toBe(20);
  });
  it('a Prodigal Sorcerer wearing Basilisk Collar kills Craw Wurm instead of attacking for 1', () => {
    const s = sc({ p1: { battlefield: ['Craw Wurm', ...lands(2, 'Forest')] }, p2: { battlefield: ['Prodigal Sorcerer', 'Basilisk Collar', ...lands(2, 'Island')] } });
    attach(s, 'Basilisk Collar', 'Prodigal Sorcerer');
    expect(zone(run(s, 2), 'Craw Wurm', 'p1')).toBe('graveyard');
  });
  it('the computer equips Basilisk Collar to Prodigal Sorcerer and kills Serra Angel', () => {
    const t = run(sc({ p1: { battlefield: ['Serra Angel', ...lands(2, 'Plains')] }, p2: { battlefield: ['Prodigal Sorcerer', 'Basilisk Collar', ...lands(3, 'Island')] } }), 2);
    expect(zone(t, 'Serra Angel', 'p1')).toBe('graveyard');
  });
  it('without deathtouch Prodigal Sorcerer still picks the 1-toughness creature', () => {
    const t = run(sc({ p1: { battlefield: ['Llanowar Elves', 'Grizzly Bears', ...lands(2, 'Forest')] }, p2: { battlefield: ['Prodigal Sorcerer', ...lands(2, 'Island')] } }), 2);
    expect(zone(t, 'Llanowar Elves', 'p1')).toBe('graveyard');
    expect(zone(t, 'Grizzly Bears', 'p1')).toBe('battlefield');
  });
  it("Gideon's Lawkeeper taps Craw Wurm in the opponent's upkeep, so it cannot attack", () => {
    const t = run(sc({ p1: { battlefield: ['Craw Wurm', ...lands(2, 'Forest')] }, p2: { battlefield: ["Gideon's Lawkeeper", 'Hill Giant', ...lands(3, 'Plains')] } }), 3, { attack: ['Craw Wurm'], attackTurn: 3 });
    expect(t.log.some((e) => e.text.startsWith("Bob activates Gideon's Lawkeeper targeting Craw Wurm"))).toBe(true);
    expect(t.players[1]!.life).toBe(20);
  });
  it("Icy Manipulator taps Craw Wurm in the opponent's upkeep and it stays tapped through the computer's turn", () => {
    const t = run(sc({ p1: { battlefield: ['Craw Wurm', ...lands(2, 'Forest')] }, p2: { battlefield: ['Icy Manipulator', 'Hill Giant', ...lands(3, 'Plains')] } }), 3, { attack: ['Craw Wurm'], attackTurn: 3 });
    expect(t.players[1]!.life).toBe(20);
    expect(t.objects[find(t, 'Craw Wurm', 'battlefield', 'p1')]!.tapped).toBe(true);
  });
});
