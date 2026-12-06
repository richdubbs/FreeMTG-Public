/**
 * Multikicker on a spell with {X} in its mana cost (Comet Storm: "X damage to each of one target and another for each time it was kicked", CR 702.33c,
 * 107.3a): the kicks are asked before X, and every kick paid is mana X can't have. Paying all the kicks the mana allows leaves X = 0, a spell that does
 * nothing; the computer splits the mana between the kicks and X instead.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const CARDS = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKEN_LINES = readFileSync('.cache/scryfall/tokens.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKENS = new Set(['Treasure']);
const FIXTURE = new Set(fixtureCardNames());
const indexCard = (name: string): CardDef => {
  const line = (TOKENS.has(name) ? TOKEN_LINES : CARDS).find((l) => (JSON.parse(l) as { name: string }).name === name);
  if (line === undefined) throw new Error(`no card ${name}`);
  return compileCard(JSON.parse(line));
};

/** p1 (the computer) at its first main phase with these cards; p2 passes and never blocks. */
function sc(p1: Record<string, string[]>, p2: Record<string, string[]>): GameState {
  const names = new Set<string>(['Plains']);
  for (const p of [p1, p2]) for (const z of Object.values(p)) for (const n of z) names.add(n);
  const fixture = [...names].filter((n) => FIXTURE.has(n) && !TOKENS.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n) || TOKENS.has(n)).map(indexCard);
  const lib = ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'];
  const s = scenario(fixture, { defs: index, stops: AI_STOPS, p1: { library: lib, ...p1 }, p2: { library: lib, ...p2 } });
  for (const o of Object.values(s.objects)) if (TOKENS.has(o.defId)) o.kind = 'token';
  return s;
}

/** The computer plays its first turn; the answers it gave are recorded by prompt. */
function play(s: GameState, untilTurn = 1): { s: GameState; asked: { prompt: string; answer: unknown }[] } {
  const asked: { prompt: string; answer: unknown }[] = [];
  for (let n = 0; n < 600 && s.pending && s.turn.number <= untilTurn && !s.result; n++) {
    const d = s.pending;
    if (d.player === 'p1') {
      const a = chooseAction(viewFor(s, 'p1'), d, 'seed');
      if (a.type === 'answer') asked.push({ prompt: (d as { prompt?: string }).prompt ?? '', answer: a.answer });
      if (a.type === 'cast') asked.push({ prompt: 'cast', answer: `${s.defs[s.objects[a.card]!.defId]!.name}${a.method ? ` (${a.method})` : ''}` });
      s = act(s, a);
    } else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else if (d.kind === 'declareBlockers') s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [] } });
    else s = act(s, chooseAction(viewFor(s, 'p2'), d, 'seed'));
  }
  return { s, asked };
}

const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('multikicker with X: the mana is split between the kicks and X', () => {
  it('Comet Storm with six Mountains is not cast with X = 0', () => {
    const { s, asked } = play(sc({ battlefield: Array<string>(6).fill('Mountain'), hand: ['Comet Storm'] }, { battlefield: ['Grizzly Bears'] }), 2);
    const kicks = asked.find((a) => /^How many times do you pay the kicker cost/.test(a.prompt));
    const x = asked.find((a) => /value for X/i.test(a.prompt));
    expect(kicks).toBeDefined();
    expect((x?.answer as { n: number }).n).toBeGreaterThanOrEqual(1);
    expect(life(s, 'p2')).toBeLessThan(20);
  });

  it('Comet Storm with five lands under two Spheres of Resistance: X = 1 at one target, not one kick and X = 0 (seen live)', () => {
    const { s, asked } = play(sc({ battlefield: Array<string>(5).fill('Mountain'), hand: ['Comet Storm'] }, { battlefield: ['Sphere of Resistance', 'Sphere of Resistance', 'Spellskite'] }), 2);
    // never one kick with X = 0; holding the card (1 damage to a Spellskite for all its mana) is also a sensible choice
    const kick = asked.find((a) => /^How many times do you pay the kicker cost/.test(a.prompt));
    const x = asked.find((a) => /value for X/i.test(a.prompt));
    if (kick === undefined && x === undefined) {
      expect(s.zones.hand.p1!.some((id) => s.objects[id]!.defId === 'Comet Storm')).toBe(true);
      return;
    }
    expect((kick?.answer as { n: number } | undefined)?.n ?? 0).toBe(0);
    expect((x?.answer as { n: number }).n).toBe(1);
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === 'Comet Storm')).toBe(true);
  });

  it('Everflowing Chalice (no X) is still charged as often as the mana allows', () => {
    const { asked } = play(sc({ battlefield: Array<string>(6).fill('Island'), hand: ['Everflowing Chalice'] }, { battlefield: ['Plains'] }));
    expect((asked.find((a) => /^How many times do you pay/.test(a.prompt))?.answer as { n: number }).n).toBe(3);
  });
});
