/**
 * The computer and face-down creatures under removal: a burn spell aimed at its face-down creature whose face-up side survives it is answered by turning
 * the creature face up (a special action, CR 116.2b, 702.37e, 702.168d), when the mana for it is spare.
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

type S = GameState & { pending: NonNullable<GameState['pending']> };
type Opts = NonNullable<Parameters<typeof scenario>[1]>;
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as string[]) ?? []) names.add(x);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
const bot1 = (s: S): S => { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); };
const logs = (s: GameState): string[] => s.log.map((e) => e.text);

/** Bob's face-down `name` (put face down by `by`), Bob with `plains` untapped Plains; Alice casts Lightning Bolt at it; both play until the stack is empty. */
function boltAt(name: string, by: 'morph' | 'megamorph' | 'disguise', plains: number): S {
  let s = sc({ p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: [name, ...Array(plains).fill('Plains')] } });
  const id = find(s, name, 'battlefield', 'p2');
  s.objects[id]!.faceDown = true;
  s.objects[id]!.faceDownInfo = { by, profile: by === 'disguise' ? 'ward2' : 'plain' };
  s = step(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') });
  for (let i = 0; i < 10 && s.pending.player === 'p1' && s.pending.kind !== 'priority'; i++) {
    const k = s.pending.kind;
    s = ans(s, k === 'chooseTargets' ? { kind: k, targets: [{ kind: 'object', id }] } : k === 'yesNo' ? { kind: k, yes: false } : { kind: 'payCost', auto: true });
  }
  for (let i = 0; i < 60 && !s.result && s.zones.stack.length > 0; i++) {
    if (s.pending.player === 'p2') s = bot1(s);
    else s = s.pending.kind === 'priority' ? step(s, { type: 'pass', player: 'p1' }) : ans(s, s.pending.kind === 'yesNo' ? { kind: 'yesNo', yes: false } : { kind: 'payCost', auto: true });
  }
  return s;
}

describe('the computer turns a face-down creature face up to save it from a burn spell', () => {
  it('Exalted Angel (4/5) face down, four Plains: Lightning Bolt at it is answered by its morph', () => {
    const s = boltAt('Exalted Angel', 'morph', 4);
    expect(logs(s).some((t) => /turns a face-down creature face up/.test(t))).toBe(true);
    const angel = Object.values(s.objects).find((o) => s.defs[o.defId]?.name === 'Exalted Angel')!;
    expect(angel.zone).toBe('battlefield');
    expect(angel.faceDown).toBe(false);
  });

  it('a face-up side that dies to the bolt too (Hidden Dragonslayer, 2/1 + 1 counter) is not turned face up for nothing', () => {
    const s = boltAt('Hidden Dragonslayer', 'megamorph', 3);
    expect(logs(s).some((t) => /turns a face-down creature face up/.test(t))).toBe(false);
  });
});
