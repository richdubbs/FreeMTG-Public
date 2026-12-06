/**
 * Mandatory "enters" effects that can land on the bot's own permanents (CR 603.3d, 608.2d):
 *  - "destroy target nonbasic land" (Ravenous Baboons) when the only nonbasic land is its own: not cast; the target guess reads supertypes (CR 205.4);
 *  - "return a permanent you control to its owner's hand" (Kor Skyfisher): a land goes back, not the creature that just entered.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { battlefieldNames, castAuto, scenario, zoneNames } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const CACHE = new Map<string, CardDef>();
const card = (name: string): CardDef => {
  let d = CACHE.get(name);
  if (!d) {
    const line = LINES.find((l) => l.includes(`"name":${JSON.stringify(name)}`) && (JSON.parse(l) as { name: string }).name === name);
    if (!line) throw new Error(`not in the index: ${name}`);
    d = compileCard(JSON.parse(line) as OracleCard);
    CACHE.set(name, d);
  }
  return d;
};
const BASICS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];
function game(opts: { p1?: Record<string, string[]>; p2?: Record<string, string[]> }): GameState {
  const names = [...new Set([...Object.values(opts.p1 ?? {}), ...Object.values(opts.p2 ?? {})].flat())].filter((n) => !BASICS.includes(n));
  return scenario(BASICS, { defs: names.map(card), ...opts } as Parameters<typeof scenario>[1]);
}
const bot = (s: GameState, n: number) => { const v = viewFor(s, s.pending!.player); return chooseAction(v, v.pending!, 'probe-' + n); };
const step = (s: GameState, a: Parameters<typeof applyAction>[1]): GameState => { const r = applyAction(s, a); if (r.error) throw new Error(r.error.message); return r.state; };
function computerTurns(s: GameState, upTo = 2): GameState {
  for (let n = 0; n < 400 && !s.result && s.pending && s.turn.number < upTo; n++) {
    const d = s.pending;
    const a = d.player === 'p1' ? bot(s, n)
      : d.kind === 'declareAttackers' ? { type: 'answer' as const, player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers' as const, attacks: [] } }
      : d.kind === 'priority' ? { type: 'pass' as const, player: d.player } : bot(s, n);
    s = step(s, a);
  }
  return s;
}

function forced(o: Parameters<typeof game>[0], name: string): GameState {
  let s = castAuto(game(o), name);
  for (let n = 0; n < 60 && !s.result && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); n++) {
    const d = s.pending;
    s = step(s, d.player === 'p1' ? bot(s, n) : d.kind === 'priority' ? { type: 'pass', player: d.player } : bot(s, n));
  }
  return s;
}
const said = (s: GameState, text: string): boolean => s.log.some((l) => l.text === text);

describe('"destroy target nonbasic land" on entering (Ravenous Baboons, CR 603.3d, 205.4)', () => {
  it('is not cast when the only nonbasic land is the bot\'s own', () => {
    let s = game({ p1: { hand: ['Ravenous Baboons'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Taiga'] }, p2: { battlefield: ['Plains', 'Plains'] } });
    s = computerTurns(s);
    expect(battlefieldNames(s, 'p1')).toContain('Taiga');
    expect(zoneNames(s, 'hand', 'p1')).toContain('Ravenous Baboons');
  });

  it('is still cast against an opponent\'s nonbasic land', () => {
    let s = game({ p1: { hand: ['Ravenous Baboons'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Taiga'] }, p2: { battlefield: ['Plains', 'Scrubland'] } });
    s = computerTurns(s);
    expect(battlefieldNames(s, 'p1')).toEqual(expect.arrayContaining(['Taiga', 'Ravenous Baboons']));
    expect(battlefieldNames(s, 'p2')).not.toContain('Scrubland');
  });
});

describe('"return a permanent you control to its owner\'s hand" on entering (Kor Skyfisher, CR 608.2d)', () => {
  it('returns a land, not the Skyfisher itself', () => {
    const s = forced({ p1: { hand: ['Kor Skyfisher'], battlefield: ['Plains', 'Plains'] } }, 'Kor Skyfisher');
    expect(said(s, 'Kor Skyfisher is put into its owner\'s hand.')).toBe(false);
    expect(battlefieldNames(s, 'p1')).toContain('Kor Skyfisher');
    expect(zoneNames(s, 'hand', 'p1')).toContain('Plains');
  });

  it('returns its least valuable permanent: a land over a Serra Angel', () => {
    const s = forced({ p1: { hand: ['Kor Skyfisher'], battlefield: ['Plains', 'Plains', 'Serra Angel'] } }, 'Kor Skyfisher');
    expect(battlefieldNames(s, 'p1')).toEqual(expect.arrayContaining(['Kor Skyfisher', 'Serra Angel']));
    expect(zoneNames(s, 'hand', 'p1')).toContain('Plains');
  });
});

describe('guards: forced enters effects that already choose well', () => {
  it('Nekrataal with only its own creatures around is not cast; forced, it destroys the weakest', () => {
    let s = game({ p1: { hand: ['Nekrataal'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Serra Angel'] } });
    s = computerTurns(s);
    expect(zoneNames(s, 'hand', 'p1')).toContain('Nekrataal');
    const f = forced({ p1: { hand: ['Nekrataal'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Serra Angel', 'Grizzly Bears'] } }, 'Nekrataal');
    expect(battlefieldNames(f, 'p1')).toContain('Serra Angel');
    expect(zoneNames(f, 'graveyard', 'p1')).toContain('Grizzly Bears');
  });

  it('Chaos Maw is not cast into its own board, and is cast when it kills more of the opponent\'s', () => {
    let s = game({ p1: { hand: ['Chaos Maw'], battlefield: [...Array(7).fill('Mountain'), 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] } });
    s = computerTurns(s);
    expect(zoneNames(s, 'hand', 'p1')).toContain('Chaos Maw');
    let t = game({ p1: { hand: ['Chaos Maw'], battlefield: [...Array(7).fill('Mountain'), 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant', 'Hill Giant'] } });
    t = computerTurns(t);
    expect(battlefieldNames(t, 'p2')).not.toContain('Hill Giant');
  });

  it('Oblivion Ring with nothing of the opponent\'s to exile is not cast', () => {
    let s = game({ p1: { hand: ['Oblivion Ring'], battlefield: ['Plains', 'Plains', 'Plains', 'Serra Angel'] }, p2: { battlefield: ['Plains'] } });
    s = computerTurns(s);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  });

  it('Fleshbag Marauder sacrifices itself, not the bot\'s Serra Angel', () => {
    let s = game({ p1: { hand: ['Fleshbag Marauder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Serra Angel'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = computerTurns(s);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  });
});
