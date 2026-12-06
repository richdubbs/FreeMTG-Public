/**
 * A flash creature in the opponent's declare attackers step (CR 702.8a, 508.8) that can't block and kill an attacker waits for their end step
 * (CR 513.1) when casting it now would leave too little mana for a counterspell held for a spell they cast in their second main phase (CR 505.1).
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
type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
const L = (n: number, x: string): string[] => Array(n).fill(x) as string[];
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as any[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...[...names].filter((n) => !FIXTURE.has(n)).map(indexCard), ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
const named = (s: GameState, name: string, zone: string, owner: string): string[] =>
  Object.keys(s.objects).filter((id) => s.objects[id]!.zone === zone && s.objects[id]!.owner === owner && s.defs[s.objects[id]!.defId]!.name === name);
/** Alice (turn 1) attacks with every creature, casts `main2` in her second main phase if given, and passes otherwise; Bob is the computer. */
function aliceTurn(opts: Opts, main2?: string): S {
  let s = sc({ ...opts, p1: { library: L(10, 'Forest'), ...opts.p1 }, p2: { library: L(10, 'Island'), ...opts.p2 } });
  let cast = false;
  for (let i = 0; i < 800 && !s.result && s.turn.number === 1; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    if (k === 'declareAttackers') {
      const attacks = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.defs[s.objects[id]!.defId]!.faces[0]!.types.includes('Creature')).map((id) => ({ attacker: id, defender: 'p2' }));
      s = ans(s, { kind: k, attacks });
    } else if (k === 'payCost') s = ans(s, { kind: k, auto: true });
    else if (main2 && !cast && s.turn.step === 'main2' && s.zones.stack.length === 0) { cast = true; s = step(s, { type: 'cast', player: 'p1', card: named(s, main2, 'hand', 'p1')[0] }); }
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}

describe('a flash creature does not spend counterspell mana in the attack for nothing', () => {
  it('Spectral Sailor waits through the Grizzly Bears attack, and Counterspell counters the Serra Angel cast after combat', () => {
    const s = aliceTurn({ p1: { battlefield: ['Grizzly Bears', ...L(5, 'Plains')], hand: ['Serra Angel'] }, p2: { battlefield: L(2, 'Island'), hand: ['Spectral Sailor', 'Counterspell'] } }, 'Serra Angel');
    expect(named(s, 'Serra Angel', 'graveyard', 'p1')).toHaveLength(1);
    expect(named(s, 'Counterspell', 'graveyard', 'p2')).toHaveLength(1);
  });

  it('with nothing cast after combat, Spectral Sailor is still cast at the end of Alice\'s turn', () => {
    const s = aliceTurn({ p1: { battlefield: ['Grizzly Bears'], hand: ['Serra Angel'] }, p2: { battlefield: L(2, 'Island'), hand: ['Spectral Sailor', 'Counterspell'] } });
    expect(named(s, 'Spectral Sailor', 'battlefield', 'p2')).toHaveLength(1);
  });

  it('Ambush Viper, which kills the attacker, is still flashed in to block with Counterspell in hand', () => {
    const s = aliceTurn({ p1: { battlefield: ['Hill Giant'], hand: ['Serra Angel'] }, p2: { battlefield: ['Island', 'Island', 'Forest'], hand: ['Ambush Viper', 'Counterspell'] } });
    expect(named(s, 'Hill Giant', 'graveyard', 'p1')).toHaveLength(1);
  });
});
