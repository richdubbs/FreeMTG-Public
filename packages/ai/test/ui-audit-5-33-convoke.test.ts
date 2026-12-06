/**
 * Convoke and improvise (CR 702.51a, 702.126a, 601.2h): the bot taps only the creatures or artifacts its mana can't stand in for, so its blockers stay
 * untapped when its lands can pay the spell; a colored symbol no land can make still gets a creature of its color.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { applyAction, compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Zones = Parameters<typeof scenario>[1];
function sc(names: string[], opts: Zones = {}): GameState {
  const fixture = names.filter((n) => FIXTURE.has(n));
  const index = [...new Set(names.filter((n) => !FIXTURE.has(n)))].map(indexCard);
  return scenario(fixture, { ...opts, defs: [...index, ...(opts?.defs ?? [])] });
}

/** p1 = the bot; p2 only passes and never attacks. Until turn 2 begins. */
function play(s: GameState): GameState {
  for (let n = 0; n < 600 && !s.result && s.pending && s.turn.number < 2; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const a = d.player === 'p1' ? chooseAction(v, v.pending!, 'k' + n)
      : d.kind === 'declareAttackers' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } }
      : d.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}
const lines = (s: GameState): string[] => s.log.map((l) => l.text);
const tappedFor = (s: GameState, spell: string): number => {
  const t = lines(s).find((x) => x.includes(`pays part of ${spell} by `));
  const names = t?.match(/ by \w+ (.*) \(\w+\)\./)?.[1];
  return names === undefined ? 0 : names.split(/, | and /).length;
};

describe('convoke taps only what the lands cannot pay (CR 702.51a)', () => {
  const wurm = (lands: string[]): GameState => sc(['Forest', 'Mountain', 'Siege Wurm', 'Grizzly Bears', 'Serra Angel'], {
    p1: { hand: ['Siege Wurm'], battlefield: [...lands, 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Serra Angel', 'Serra Angel'] },
  });
  it('Siege Wurm ({5}{G}{G}) with seven Forests: no Grizzly Bears is tapped', () => {
    const s = play(wurm(Array(7).fill('Forest') as string[]));
    expect(lines(s).some((t) => t.includes('casts Siege Wurm'))).toBe(true);
    expect(tappedFor(s, 'Siege Wurm')).toBe(0);
  }, 60000);
  it('Siege Wurm with five Forests: two Grizzly Bears, the third stays untapped', () => {
    const s = play(wurm(Array(5).fill('Forest') as string[]));
    expect(lines(s).some((t) => t.includes('casts Siege Wurm'))).toBe(true);
    expect(tappedFor(s, 'Siege Wurm')).toBe(2);
  }, 60000);
  it('Siege Wurm with seven Mountains: two green Grizzly Bears pay the {G}{G}', () => {
    const s = play(wurm(Array(7).fill('Mountain') as string[]));
    expect(lines(s).some((t) => t.includes('casts Siege Wurm'))).toBe(true);
    expect(tappedFor(s, 'Siege Wurm')).toBe(2);
  }, 60000);
});

describe('improvise taps only what the lands cannot pay (CR 702.126a)', () => {
  const engineer = (islands: number): GameState => sc(['Island', 'Reverse Engineer', 'Ornithopter'], {
    p1: { hand: ['Reverse Engineer'], battlefield: [...Array(islands).fill('Island') as string[], 'Ornithopter', 'Ornithopter', 'Ornithopter'] },
  });
  it('Reverse Engineer ({3}{U}{U}) with five Islands: no Ornithopter is tapped', () => {
    const s = play(engineer(5));
    expect(lines(s).some((t) => t.includes('casts Reverse Engineer'))).toBe(true);
    expect(tappedFor(s, 'Reverse Engineer')).toBe(0);
  }, 60000);
  it('Reverse Engineer with three Islands: two Ornithopters', () => {
    const s = play(engineer(3));
    expect(lines(s).some((t) => t.includes('casts Reverse Engineer'))).toBe(true);
    expect(tappedFor(s, 'Reverse Engineer')).toBe(2);
  }, 60000);
});
