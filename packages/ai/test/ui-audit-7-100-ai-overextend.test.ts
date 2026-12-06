/**
 * Over-committing: the bot clearly ahead on the battlefield, with an opponent who could answer the whole board with one sweeper (Wrath of God seen in
 * their graveyard or known in their hand, or a white / red / black player holding four or more cards), keeps a creature in hand; ahead or not, with
 * no such risk, it still plays its creatures out, and when behind it still casts them. Its Auras go on different creatures when it has more than one.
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
function play(s: GameState, upTo = 2): GameState {
  for (let n = 0; n < 600 && !s.result && s.pending && s.turn.number < upTo; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const a = d.player === 'p1' ? chooseAction(v, v.pending!, 'k' + n)
      : d.kind === 'declareAttackers' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } }
      : d.kind === 'declareBlockers' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [] } }
      : d.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

const L = (n: number, l = 'Plains'): string[] => Array(n).fill(l) as string[];
const ALL = ['Plains', 'Mountain', 'Forest', 'Island', 'Wrath of God', 'Pyroclasm', 'Giant Growth', 'Grizzly Bears', 'Craw Wurm', 'Hill Giant', 'Llanowar Elves', 'Serra Angel', 'Holy Strength'];
const casts = (s: GameState): string[] => s.log.flatMap((l) => /^Alice casts (.+?)( targeting .+)?\.$/.exec(l.text)?.[1] ?? []);
const MINE = [...L(6, 'Forest'), ...L(2, 'Mountain'), 'Craw Wurm', 'Hill Giant', 'Grizzly Bears'];
const HAND = ['Grizzly Bears', 'Hill Giant', 'Llanowar Elves'];

describe('ahead on the battlefield against a possible sweeper, the bot keeps a creature in hand', () => {
  it('Wrath of God in the opponent\'s graveyard, two cards in their hand: not the whole hand', () => {
    const s = play(sc(ALL, { p1: { hand: HAND, battlefield: MINE }, p2: { hand: ['Plains', 'Plains'], graveyard: ['Wrath of God'], battlefield: [...L(4), 'Llanowar Elves'] } }));
    expect(casts(s).length).toBeGreaterThan(0);
    expect(casts(s).length).toBeLessThan(3);
  }, 60000);
  it('a white player with four cards in hand and four untapped lands: not the whole hand', () => {
    const s = play(sc(ALL, { p1: { hand: HAND, battlefield: MINE }, p2: { hand: L(4), battlefield: [...L(4), 'Llanowar Elves'] } }));
    expect(casts(s).length).toBeGreaterThan(0);
    expect(casts(s).length).toBeLessThan(3);
  }, 60000);
  it('Wrath of God in a green player\'s graveyard: not the whole hand', () => {
    const s = play(sc(ALL, { p1: { hand: HAND, battlefield: MINE }, p2: { hand: ['Forest', 'Forest'], graveyard: ['Wrath of God'], battlefield: [...L(4, 'Forest'), 'Llanowar Elves'] } }));
    expect(casts(s).length).toBeGreaterThan(0);
    expect(casts(s).length).toBeLessThan(3);
  }, 60000);
});

describe('no sweeper risk, or not ahead: the bot plays its creatures', () => {
  it('a white player with an empty hand: all three', () => {
    const s = play(sc(ALL, { p1: { hand: HAND, battlefield: MINE }, p2: { battlefield: [...L(4), 'Llanowar Elves'] } }));
    expect(casts(s)).toHaveLength(3);
  }, 60000);
  it('a green player with four cards in hand: all three', () => {
    const s = play(sc(ALL, { p1: { hand: HAND, battlefield: MINE }, p2: { hand: L(4, 'Forest'), battlefield: [...L(4, 'Forest'), 'Llanowar Elves'] } }));
    expect(casts(s)).toHaveLength(3);
  }, 60000);
  it('behind on the battlefield, Wrath in the opponent\'s graveyard: it still casts its creatures', () => {
    const s = play(sc(ALL, { p1: { hand: HAND, battlefield: [...L(6, 'Forest'), ...L(2, 'Mountain'), 'Grizzly Bears'] }, p2: { hand: L(4), graveyard: ['Wrath of God'], battlefield: [...L(4), 'Serra Angel', 'Craw Wurm'] } }));
    expect(casts(s)).toHaveLength(3);
  }, 60000);
  it('an empty battlefield, Wrath in the opponent\'s graveyard: it still casts creatures', () => {
    const s = play(sc(ALL, { p1: { hand: HAND, battlefield: [...L(6, 'Forest'), ...L(2, 'Mountain')] }, p2: { hand: L(4), graveyard: ['Wrath of God'], battlefield: L(4) } }));
    expect(casts(s).length).toBeGreaterThanOrEqual(2);
  }, 60000);
});

describe('the bot spreads its Auras', () => {
  const auras = (s: GameState): (string | undefined)[] => s.zones.battlefield.map((id) => s.objects[id]!).filter((o) => s.defs[o.defId]?.name === 'Holy Strength').map((o) => o.attachedTo as string | undefined);
  it('two Holy Strength and two Grizzly Bears: one on each', () => {
    const s = play(sc(ALL, { p1: { hand: ['Holy Strength', 'Holy Strength'], battlefield: [...L(3), 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Plains', 'Hill Giant'] } }));
    const on = auras(s);
    expect(on).toHaveLength(2);
    expect(new Set(on).size).toBe(2);
  }, 60000);
  it('two Holy Strength and one Grizzly Bears: both still cast', () => {
    const s = play(sc(ALL, { p1: { hand: ['Holy Strength', 'Holy Strength'], battlefield: [...L(3), 'Grizzly Bears'] }, p2: { battlefield: ['Plains', 'Hill Giant'] } }));
    expect(casts(s)).toEqual(['Holy Strength', 'Holy Strength']);
  }, 60000);
});
