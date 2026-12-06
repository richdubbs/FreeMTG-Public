/**
 * The bot's own board wipes:
 *  - a creature card that the bot's own wipe in hand would kill waits until the wipe has resolved (Wrath of God, Pyroclasm, Day of Judgment), when the
 *    wipe is worth casting now and the mana pays for it;
 *  - with the opponent's board empty and its own far ahead, the bot does not put its whole hand of creatures onto the battlefield in one turn.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { battlefieldNames, scenario } from '../../engine/test/m3/scenario';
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
      : d.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

const L = (n: number, l = 'Plains'): string[] => Array(n).fill(l) as string[];
const ALL = ['Plains', 'Mountain', 'Forest', 'Wrath of God', 'Day of Judgment', 'Pyroclasm', 'Grizzly Bears', 'Craw Wurm', 'Hill Giant', 'Llanowar Elves', 'Raging Goblin'];
const casts = (s: GameState): string[] => s.log.flatMap((l) => /casts (.+)\.$/.exec(l.text)?.[1] ?? []);

describe('the bot\'s own board wipe goes before its creatures', () => {
  it('Wrath of God and Grizzly Bears against two Craw Wurms: the Wrath first, the Bears survive', () => {
    const s = play(sc(ALL, { p1: { hand: ['Wrath of God', 'Grizzly Bears'], battlefield: [...L(4), ...L(2, 'Forest')] }, p2: { battlefield: ['Craw Wurm', 'Craw Wurm'] } }));
    expect(casts(s)).toEqual(['Wrath of God', 'Grizzly Bears']);
    expect(battlefieldNames(s, 'p1')).toContain('Grizzly Bears');
    expect(battlefieldNames(s, 'p2')).not.toContain('Craw Wurm');
  }, 60000);
  it('Day of Judgment and Craw Wurm with mana for one: the Day of Judgment', () => {
    const s = play(sc(ALL, { p1: { hand: ['Day of Judgment', 'Craw Wurm'], battlefield: [...L(4), ...L(2, 'Forest')] }, p2: { battlefield: ['Craw Wurm', 'Craw Wurm'] } }));
    expect(casts(s)).toEqual(['Day of Judgment']);
    expect(battlefieldNames(s, 'p2')).not.toContain('Craw Wurm');
  }, 60000);
  it('Pyroclasm and Grizzly Bears against three small creatures: Pyroclasm first', () => {
    const s = play(sc(ALL, { p1: { hand: ['Pyroclasm', 'Grizzly Bears'], battlefield: [...L(2, 'Mountain'), ...L(2, 'Forest')] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Llanowar Elves'] } }));
    expect(casts(s)).toEqual(['Pyroclasm', 'Grizzly Bears']);
    expect(battlefieldNames(s, 'p1')).toContain('Grizzly Bears');
  }, 60000);
  it('Pyroclasm does not hold back a Craw Wurm it would not kill', () => {
    const s = play(sc(ALL, { p1: { hand: ['Pyroclasm', 'Craw Wurm'], battlefield: [...L(2, 'Mountain'), ...L(6, 'Forest')] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Llanowar Elves'] } }));
    expect(casts(s)).toContain('Craw Wurm');
    expect(casts(s)).toContain('Pyroclasm');
  }, 60000);
  it('a Wrath not worth casting (equal boards) holds nothing back', () => {
    const s = play(sc(ALL, { p1: { hand: ['Wrath of God', 'Grizzly Bears'], battlefield: [...L(4), ...L(2, 'Forest'), 'Craw Wurm'] }, p2: { battlefield: ['Craw Wurm'] } }));
    expect(casts(s)).not.toContain('Wrath of God');
    expect(casts(s)).toContain('Grizzly Bears');
  }, 60000);
});

describe('far ahead, the bot keeps some creatures in hand', () => {
  it('three attackers against an empty board: one more creature this turn, not the whole hand', () => {
    const s = play(sc(ALL, { p1: { hand: ['Grizzly Bears', 'Hill Giant', 'Llanowar Elves'], battlefield: [...L(6, 'Forest'), ...L(2, 'Mountain'), 'Craw Wurm', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: L(4) } }));
    expect(casts(s)).toHaveLength(1);
  }, 60000);
  it('the opponent has a creature: the bot plays its creatures out', () => {
    const s = play(sc(ALL, { p1: { hand: ['Grizzly Bears', 'Hill Giant', 'Llanowar Elves'], battlefield: [...L(6, 'Forest'), ...L(2, 'Mountain'), 'Craw Wurm', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: [...L(4), 'Llanowar Elves'] } }));
    expect(casts(s)).toHaveLength(3);
  }, 60000);
  it('a haste creature still comes down', () => {
    const s = play(sc(ALL, { p1: { hand: ['Grizzly Bears', 'Hill Giant', 'Raging Goblin'], battlefield: [...L(6, 'Forest'), ...L(2, 'Mountain'), 'Craw Wurm', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: L(4) } }));
    expect(casts(s)).toContain('Raging Goblin');
  }, 60000);
});
