/**
 * Abilities usable only once: an exhaust ability (CR 702.177a, 602.5b) with a part that lasts until end of turn waits for the computer's own combat instead
 * of the opponent's end step, where that part is wasted (CR 611.2, 514.2), and wins when it makes the attack lethal (CR 702.4b); a boast ability
 * (CR 702.142a) is used in the turn its creature attacked; a Horizon land ("{1}, {T}, Sacrifice ~: Draw a card.") is cashed in once the other lands are
 * plenty, like a spent mana rock. Real card wordings from the card index.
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
function run(s: S, turn: number, blocker?: string): S {
  for (let i = 0; i < 4000 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    if (k === 'declareBlockers') {
      const att = s.combat?.attackers[0]?.id;
      s = ans(s, { kind: k, blocks: blocker && att ? [{ blocker: find(s, blocker, 'battlefield', 'p1'), attacker: att }] : [] });
    } else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: [] });
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const bobActs = (s: GameState, name: string): string[] => s.log.filter((e) => e.text.startsWith(`Bob activates ${name}`)).map((e) => e.text);
const activatedOnTurn = (s: GameState, name: string): number[] => {
  const out: number[] = []; let turn = 0;
  for (const e of s.log) { const m = /^Turn (\d+):/.exec(e.text); if (m) turn = Number(m[1]); if (e.text.startsWith(`Bob activates ${name}`)) out.push(turn); }
  return out;
};
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('9-41 the computer and once-only abilities', () => {
  it('Pacesetter Paragon: the exhaust ability with double strike is not spent at the end of Alice\'s turn, but in its own attack, and wins at 6 life', () => {
    const s = run(sc({ life: 6, p1: { battlefield: lands(2, 'Plains') }, p2: { battlefield: ['Pacesetter Paragon', ...lands(3, 'Mountain')] } }), 3);
    expect(activatedOnTurn(s, 'Pacesetter Paragon')).toEqual([2]);
    expect(lifeOf(s, 'p1')).toBeLessThanOrEqual(0);
    expect(s.result).toBeTruthy();
  });
  it('Pacesetter Paragon at 20 life: used once, during its unblocked attack', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Plains') }, p2: { battlefield: ['Pacesetter Paragon', ...lands(3, 'Mountain')] } }), 4);
    expect(activatedOnTurn(s, 'Pacesetter Paragon')).toEqual([2]);
    expect(lifeOf(s, 'p1')).toBe(11); // 6 with double strike on turn 2, then 3
  });
  it('Hazard of the Dunes: an exhaust ability of +1/+1 counters only is still used at the end of Alice\'s turn', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Plains') }, p2: { battlefield: ['Hazard of the Dunes', ...lands(7, 'Forest')] } }), 2);
    expect(activatedOnTurn(s, 'Hazard of the Dunes')).toEqual([1]);
  });
  it('Usher of the Fallen boasts after it attacks, once each turn', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Plains') }, p2: { battlefield: ['Usher of the Fallen', ...lands(3, 'Plains')] } }), 4);
    expect(activatedOnTurn(s, 'Usher of the Fallen')).toEqual([2, 4]);
  });
  it('Horizon Canopy is cashed in for a card with seven lands and nothing to cast', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Plains') }, p2: { battlefield: ['Horizon Canopy', ...lands(6, 'Forest')] } }), 2);
    expect(bobActs(s, 'Horizon Canopy').some((t) => t.includes('Sacrifice'))).toBe(true);
  });
  it('Horizon Canopy is kept as a land with only four lands', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Plains') }, p2: { battlefield: ['Horizon Canopy', ...lands(3, 'Forest')] } }), 2);
    expect(bobActs(s, 'Horizon Canopy').some((t) => t.includes('Sacrifice'))).toBe(false);
  });
});
