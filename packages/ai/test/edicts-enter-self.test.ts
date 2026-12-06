/**
 * "When this creature enters, each player sacrifices a creature of their choice" (Fleshbag Marauder; CR 603.6a, 701.21a): the entering creature is on
 * the battlefield when the trigger resolves, so the bot can sacrifice it instead of a better creature it already controls.
 */
import { describe, expect, it } from 'vitest';
import { battlefieldNames, scenario } from '../../engine/test/m3/scenario';
import { applyAction, compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { readFileSync } from 'node:fs';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Zones = Parameters<typeof scenario>[1];
function sc(names: string[], opts: Zones = {}): GameState {
  const index = [...new Set(names.filter((n) => !FIXTURE.has(n)))].map(indexCard);
  return scenario(names.filter((n) => FIXTURE.has(n)), { ...opts, defs: [...index, ...(opts?.defs ?? [])] });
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

describe('an enter trigger "each player sacrifices a creature" counts the entering creature itself (CR 603.6a, 701.21a)', () => {
  it('Fleshbag Marauder with the bot\'s Serra Angel against a Grizzly Bears: cast, the Marauder is sacrificed and the Angel stays', () => {
    let s = sc(['Swamp', 'Fleshbag Marauder', 'Serra Angel', 'Grizzly Bears', 'Plains'], { p1: { hand: ['Fleshbag Marauder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Serra Angel'] }, p2: { battlefield: ['Grizzly Bears', 'Plains'] } });
    s = play(s);
    expect(s.log.some((l) => /casts Fleshbag Marauder/.test(l.text))).toBe(true);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
    expect(battlefieldNames(s, 'p2')).not.toContain('Grizzly Bears');
  }, 60000);
  it('Fleshbag Marauder with the bot\'s Serra Angel and no opposing creature: kept (it would only sacrifice itself)', () => {
    let s = sc(['Swamp', 'Fleshbag Marauder', 'Serra Angel', 'Plains'], { p1: { hand: ['Fleshbag Marauder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Serra Angel'] }, p2: { battlefield: ['Plains'] } });
    s = play(s);
    expect(s.log.some((l) => /casts Fleshbag Marauder/.test(l.text))).toBe(false);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  }, 60000);
});
