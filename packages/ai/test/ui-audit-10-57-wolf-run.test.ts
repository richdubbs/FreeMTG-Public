/**
 * Kessig Wolf Run ("{X}{R}{G}, {T}: Target creature gets +X/+0 and gains trample until end of turn"; CR 107.3a, 602.1, 611.2, 510.1a) with spare mana: after
 * blockers are declared, the computer's unblocked attacker is pumped with the mana no card in hand still needs this turn, X as large as that mana allows
 * (the land taps itself, so it pays none of it); never before blockers, and none at all while the hand needs every mana.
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** The steps in which the computer activated `name`. */
const pumpSteps: string[] = [];
/**
 * Until turn 2 ends. Alice passes and blocks the first attacker with `blocker` when given. The computer decides; with `attacker`, the test declares
 * Bob's attack with that creature and passes for Bob until blockers are declared, so only the computer's combat choices are tested.
 */
function run(s: S, name: string, blocker?: string, attacker?: string): S {
  pumpSteps.length = 0;
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= 2; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') {
      if (attacker && s.turn.number === 2 && k === 'declareAttackers') { s = ans(s, { kind: k, attacks: [{ attacker: find(s, attacker, 'battlefield', 'p2'), defender: 'p1' }] }); continue; }
      if (attacker && s.turn.number === 2 && k === 'priority' && ['main1', 'beginCombat', 'declareAttackers'].includes(s.turn.step)) { s = step(s, { type: 'pass', player: 'p2' }); continue; }
      const v = viewFor(s, 'p2');
      const a = chooseAction(v, v.pending!, 'seed');
      if (a.type === 'activate' && s.defs[s.objects[a.source]!.defId]!.name === name) pumpSteps.push(s.turn.step);
      s = step(s, a);
      continue;
    }
    if (k === 'declareBlockers') {
      const att = s.combat?.attackers[0]?.id;
      s = ans(s, { kind: k, blocks: blocker && att ? [{ blocker: find(s, blocker, 'battlefield', 'p1'), attacker: att }] : [] });
    } else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: [] });
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const zone = (s: GameState, name: string, p: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === p)?.zone;

describe('spare mana into Kessig Wolf Run', () => {
  it('Grizzly Bears unblocked, three Mountains and three Forests, nothing in hand: X = 4 after blockers, 6 damage', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { battlefield: ['Grizzly Bears', 'Kessig Wolf Run', ...lands(3, 'Mountain'), ...lands(3, 'Forest')] } }), 'Kessig Wolf Run', undefined, 'Grizzly Bears');
    expect(pumpSteps).toEqual(['declareBlockers']);
    expect(lifeOf(s, 'p1')).toBe(14);
  });
  it('with Hill Giant in hand: X only from the mana Hill Giant does not need (X = 1), then Hill Giant is cast', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { hand: ['Hill Giant'], battlefield: ['Grizzly Bears', 'Kessig Wolf Run', ...lands(4, 'Mountain'), ...lands(3, 'Forest')] } }), 'Kessig Wolf Run', undefined, 'Grizzly Bears');
    expect(pumpSteps).toEqual(['declareBlockers']);
    expect(lifeOf(s, 'p1')).toBe(17);
    expect(zone(s, 'Hill Giant', 'p2')).toBe('battlefield');
  });
  it('with Hill Giant in hand and no mana to spare: no pump, Hill Giant is cast', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { hand: ['Hill Giant'], battlefield: ['Grizzly Bears', 'Kessig Wolf Run', ...lands(3, 'Mountain'), ...lands(2, 'Forest')] } }), 'Kessig Wolf Run', undefined, 'Grizzly Bears');
    expect(pumpSteps).toEqual([]);
    expect(lifeOf(s, 'p1')).toBe(18);
    expect(zone(s, 'Hill Giant', 'p2')).toBe('battlefield');
  });
});
