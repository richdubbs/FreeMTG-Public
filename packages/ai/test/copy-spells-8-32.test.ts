/**
 * Copies of an opponent's spell (CR 707.10, 707.10c): Twincast on the human's Lightning Bolt aimed at the computer.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type Action, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { drive, target } from '../../engine/test/m5/cr-examples/helpers';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
function sc(opts: NonNullable<Opts>): GameState {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...[...names].filter((n) => !FIXTURE.has(n)).map(indexCard), ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s;
}
const ai = (s: GameState): Action => { const v = viewFor(s, s.pending!.player); return chooseAction(v, v.pending!, `cp:${v.pending!.id}`); };
const castBy = (s: GameState, p: 'p1' | 'p2', label: string): Action => legalActions(s, p).find((x) => x.label.startsWith(label))!.action;
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const logs = (s: GameState): string[] => s.log.map((e) => e.text);

describe('the computer and copies of the human spell', () => {
  it('the human Bolts the computer, at 3 life: the computer Twincasts the Bolt and aims the copy back for the win', () => {
    let s = sc({ p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { hand: ['Twincast'], battlefield: ['Island', 'Island'] } });
    s.players[0]!.life = 3;
    s = drive(act(s, castBy(s, 'p1', 'Cast Lightning Bolt')), [target('p2')]);
    for (let g = 0; g < 40 && s.pending && !s.result; g++) s = s.pending.player === 'p2' ? act(s, ai(s)) : act(s, { type: 'pass', player: 'p1' } as never);
    expect(logs(s)).toContain('Bob casts Twincast targeting Lightning Bolt.');
    expect(s.result?.winner).toBe('p2');
  });
  it('a copy of the human Bolt aimed at the computer gets a new target: the human, not the computer itself', () => {
    let s = sc({ p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { hand: ['Twincast'], battlefield: ['Island', 'Island'] } });
    s = drive(act(s, castBy(s, 'p1', 'Cast Lightning Bolt')), [target('p2')]);
    while (s.pending?.player !== 'p2') s = act(s, { type: 'pass', player: 'p1' } as never);
    const bolt = s.zones.stack[s.zones.stack.length - 1]!;
    s = drive(act(s, castBy(s, 'p2', 'Cast Twincast')), [target(bolt)]);
    const asked: string[] = [];
    for (let g = 0; g < 40 && s.pending && s.zones.stack.length > 0; g++) {
      if (s.pending.player === 'p2' && s.pending.kind === 'yesNo') asked.push((s.pending as { prompt: string }).prompt);
      s = s.pending.player === 'p2' ? act(s, ai(s)) : act(s, { type: 'pass', player: 'p1' } as never);
    }
    expect(asked.some((p) => p.startsWith('Choose new targets for the copy of Lightning Bolt'))).toBe(true);
    expect(life(s, 'p1')).toBe(17);
    expect(life(s, 'p2')).toBe(17);
  });
});
