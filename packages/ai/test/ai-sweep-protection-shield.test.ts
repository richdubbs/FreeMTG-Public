/**
 * The bot's own board wipes against creatures they do not kill: damage from a red sweep to a creature with protection from red is prevented
 * (CR 702.16e), and a shield counter is removed instead of the creature being destroyed or dealt damage (CR 122.1c). Real wordings: Pyroclasm,
 * Wrath of God, Auriok Champion (protection from black and from red), Grizzly Bears, Llanowar Elves, Craw Wurm.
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

const L = (n: number, l = 'Plains'): string[] => Array(n).fill(l) as string[];
const ALL = ['Plains', 'Mountain', 'Forest', 'Wrath of God', 'Pyroclasm', 'Grizzly Bears', 'Craw Wurm', 'Llanowar Elves', 'Auriok Champion'];
const casts = (s: GameState): string[] => s.log.flatMap((l) => /casts (.+?)( targeting .*)?\.$/.exec(l.text)?.[1] ?? []);
const shield = (name: string) => ({ name, counters: { shield: 1 } });

describe('the bot\'s board wipe against creatures it would not kill', () => {
  it('Pyroclasm against only Auriok Champion (protection from red): kept in hand', () => {
    const s = play(sc(ALL, { p1: { hand: ['Pyroclasm'], battlefield: L(2, 'Mountain') }, p2: { battlefield: ['Auriok Champion'] } }));
    expect(casts(s)).not.toContain('Pyroclasm');
    expect(battlefieldNames(s, 'p2')).toEqual(['Auriok Champion']);
  }, 60000);
  it('Pyroclasm against Auriok Champion and three small creatures: still cast, the Champion stays', () => {
    const s = play(sc(ALL, { p1: { hand: ['Pyroclasm'], battlefield: L(2, 'Mountain') }, p2: { battlefield: ['Auriok Champion', 'Grizzly Bears', 'Grizzly Bears', 'Llanowar Elves'] } }));
    expect(casts(s)).toContain('Pyroclasm');
    expect(battlefieldNames(s, 'p2')).toEqual(['Auriok Champion']);
  }, 60000);
  it('Pyroclasm against three small creatures with shield counters: kept in hand', () => {
    const s = play(sc(ALL, { p1: { hand: ['Pyroclasm'], battlefield: L(2, 'Mountain') }, p2: { battlefield: [shield('Grizzly Bears'), shield('Grizzly Bears'), shield('Llanowar Elves')] } }));
    expect(casts(s)).not.toContain('Pyroclasm');
  }, 60000);
  it('Wrath of God against two Craw Wurms with shield counters: kept in hand', () => {
    const s = play(sc(ALL, { p1: { hand: ['Wrath of God'], battlefield: L(4) }, p2: { battlefield: [shield('Craw Wurm'), shield('Craw Wurm')] } }));
    expect(casts(s)).not.toContain('Wrath of God');
  }, 60000);
  it('Wrath of God against two Craw Wurms, one with a shield counter: still cast', () => {
    const s = play(sc(ALL, { p1: { hand: ['Wrath of God'], battlefield: L(4) }, p2: { battlefield: [shield('Craw Wurm'), 'Craw Wurm'] } }));
    expect(casts(s)).toContain('Wrath of God');
  }, 60000);
});
