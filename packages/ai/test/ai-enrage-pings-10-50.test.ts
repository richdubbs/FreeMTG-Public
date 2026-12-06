/**
 * The computer's pinger and fight abilities with its own "whenever this creature is dealt damage" creatures (enrage, CR 120.3, 603.2): it pings its own
 * Sun-Crowned Hunters (3 damage to the opponent), Ripjaw Raptor (a card) and Ranging Raptors (a land) at the end of the opponent's turn rather than the
 * opponent for 1, but not its Mogg Maniac, which would die for the same 1 damage; and it no longer starts Brash Taunter's fight only to cancel it.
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


const bob = (s: GameState): string[] => s.log.filter((e) => /^Bob /.test(e.text)).map((e) => e.text);
const pyroAt = (s: GameState): string[] => bob(s).filter((t) => t.startsWith('Bob activates Prodigal Pyromancer targeting')).map((t) => t.replace(/^Bob activates Prodigal Pyromancer targeting (.*?):.*$/, '$1'));

describe('ai-enrage-pings (10-50)', () => {
  it("pings its own Sun-Crowned Hunters at the opponent's end step: 3 damage to the opponent instead of 1", () => {
    const t = run(sc({ p1: { battlefield: [...lands(2, 'Plains')] }, p2: { battlefield: ['Prodigal Pyromancer', 'Sun-Crowned Hunters', ...lands(2, 'Mountain')] } }), 3);
    expect(pyroAt(t)).toEqual(['Sun-Crowned Hunters']);
    expect(t.log.some((e) => e.text === 'Sun-Crowned Hunters deals 3 damage to Alice.')).toBe(true);
  });
  it('pings its own Ripjaw Raptor to draw a card', () => {
    const s = sc({ p1: { battlefield: [...lands(2, 'Plains')] }, p2: { battlefield: ['Prodigal Pyromancer', 'Ripjaw Raptor', ...lands(2, 'Forest')] } });
    const t = run(s, 3);
    expect(pyroAt(t)).toEqual(['Ripjaw Raptor']);
    expect(t.log.some((e) => /^The ability of Ripjaw Raptor resolves: Bob draws/.test(e.text))).toBe(true);
    expect(zone(t, 'Ripjaw Raptor', 'p2')).toBe('battlefield');
  });
  it('negative: does not ping its own 1/1 Mogg Maniac, which would die for the same 1 damage; it pings the opponent', () => {
    const t = run(sc({ p1: { battlefield: [...lands(2, 'Plains')] }, p2: { battlefield: ['Prodigal Pyromancer', 'Mogg Maniac', ...lands(2, 'Mountain')] } }), 3);
    expect(pyroAt(t)).toEqual(['Alice']);
    expect(zone(t, 'Mogg Maniac', 'p2')).toBe('battlefield');
  });
  it('negative: does not ping its own Jagged Poppet, whose trigger makes it discard', () => {
    const t = run(sc({ p1: { battlefield: [...lands(2, 'Plains')] }, p2: { battlefield: ['Prodigal Pyromancer', 'Jagged Poppet', ...lands(2, 'Mountain')], hand: ['Mountain', 'Mountain'] } }), 3);
    expect(pyroAt(t)).not.toContain('Jagged Poppet');
  });
  it("Brash Taunter fights the opponent's Blazing Archon (5 damage dealt to it, so 5 to them), and never starts the fight only to cancel it", () => {
    const t = run(sc({ p1: { battlefield: ['Blazing Archon', 'Wall of Omens', 'Ornithopter', ...lands(5, 'Plains')] }, p2: { battlefield: ['Brash Taunter', 'Ranging Raptors', ...lands(3, 'Mountain'), ...lands(3, 'Forest')] } }), 3);
    expect(bob(t).filter((x) => x === 'Bob cancels.')).toEqual([]);
    expect(bob(t).some((x) => x.startsWith('Bob activates Brash Taunter targeting Blazing Archon'))).toBe(true);
    expect(t.log.some((e) => e.text === 'Brash Taunter deals 5 damage to Alice.')).toBe(true);
  });
});
