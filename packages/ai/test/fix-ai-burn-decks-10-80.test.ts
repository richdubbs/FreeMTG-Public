/**
 * The computer's burn deck over whole games (10-80): Eidolon of the Great Revel's "Whenever a player casts a spell with mana value 3 or less, ~ deals 2
 * damage to that player" hurts the bot too (CR 603.2): the trigger resolves before the spell, so at 2 life a Lightning Bolt kills the bot first
 * (CR 704.5a), even when the Bolt would have won. Fireblast (mana value 6) does not set it off.
 * Fireblast's alternative cost ("sacrifice two Mountains rather than pay ~'s mana cost", CR 118.9) is part of the price: two of three lands are not
 * given up to kill a 1/3 blocker, but are for the win.
 * Searing Blaze ("1 damage to target player and 1 damage to target creature that player controls", 3 each with landfall): the creature's damage is read
 * as damage (it was read as an unknown harm that kills), so it waits for the bot's own land drop instead of dealing 1 to a 2/2 attacker.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { battlefieldNames, scenario, zoneNames } from '../../engine/test/m3/scenario';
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

/** p1 = the bot; p2 only passes and never attacks. Until turn `upTo` begins or the game ends. */
function play(s: GameState, upTo: number): GameState {
  for (let n = 0; n < 900 && !s.result && s.pending && s.turn.number < upTo; n++) {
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

const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const setLife = (s: GameState, p: string, n: number): GameState => { s.players.find((x) => x.id === p)!.life = n; return s; };
const NO_LANDS = Array(10).fill('Shivan Dragon') as string[];

describe('Eidolon of the Great Revel hurts the bot when it casts', () => {
  it('at 2 life, the bot does not cast Lightning Bolt into an opponent\'s Eidolon (it would die before the Bolt resolves)', () => {
    let s = sc(['Mountain', 'Lightning Bolt', 'Eidolon of the Great Revel', 'Shivan Dragon'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'], library: NO_LANDS }, p2: { battlefield: ['Eidolon of the Great Revel'], library: NO_LANDS } });
    s = setLife(setLife(s, 'p1', 2), 'p2', 3);
    s = play(s, 3);
    expect(s.result ?? null).toBeNull();
    expect(lifeOf(s, 'p1')).toBe(2);
  }, 120000);
  it('its own Eidolon too: at 2 life it keeps the Bolt', () => {
    let s = sc(['Mountain', 'Lightning Bolt', 'Eidolon of the Great Revel', 'Shivan Dragon'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Eidolon of the Great Revel'], library: NO_LANDS }, p2: { library: NO_LANDS } });
    s = setLife(setLife(s, 'p1', 2), 'p2', 3);
    s = play(s, 3);
    expect(s.result ?? null).toBeNull();
    expect(lifeOf(s, 'p1')).toBe(2);
  }, 120000);
  it('at 4 life the Bolt still wins: the bot goes to 2 and the opponent to 0', () => {
    let s = sc(['Mountain', 'Lightning Bolt', 'Eidolon of the Great Revel', 'Shivan Dragon'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'], library: NO_LANDS }, p2: { battlefield: ['Eidolon of the Great Revel'], library: NO_LANDS } });
    s = setLife(setLife(s, 'p1', 4), 'p2', 3);
    s = play(s, 3);
    expect(s.result?.winner).toBe('p1');
  }, 120000);
  it('Fireblast (mana value 6) is still cast at 2 life for the win: Eidolon does not see it', () => {
    let s = sc(['Mountain', 'Fireblast', 'Eidolon of the Great Revel', 'Shivan Dragon'], { p1: { hand: ['Fireblast'], battlefield: ['Mountain', 'Mountain'], library: NO_LANDS }, p2: { battlefield: ['Eidolon of the Great Revel'], library: NO_LANDS } });
    s = setLife(setLife(s, 'p1', 2), 'p2', 4);
    s = play(s, 3);
    expect(s.result?.winner).toBe('p1');
  }, 120000);
});

describe('Fireblast: the two Mountains are part of the price', () => {
  it('three Mountains and an Eidolon against a 1/3 Augur of Bolas at 20 life: Fireblast is kept', () => {
    let s = sc(['Mountain', 'Fireblast', 'Augur of Bolas', 'Eidolon of the Great Revel', 'Shivan Dragon'], { p1: { hand: ['Fireblast'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Eidolon of the Great Revel'], library: NO_LANDS }, p2: { battlefield: ['Augur of Bolas'], library: NO_LANDS } });
    s = play(s, 3);
    expect(zoneNames(s, 'hand', 'p1')).toContain('Fireblast');
    expect(battlefieldNames(s, 'p1').filter((n) => n === 'Mountain')).toHaveLength(3);
  }, 120000);
  it('the same at 6 life: kept (4 damage does not finish them)', () => {
    let s = sc(['Mountain', 'Fireblast', 'Augur of Bolas', 'Eidolon of the Great Revel', 'Shivan Dragon'], { p1: { hand: ['Fireblast'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Eidolon of the Great Revel'], library: NO_LANDS }, p2: { battlefield: ['Augur of Bolas'], library: NO_LANDS } });
    s = setLife(s, 'p2', 6);
    s = play(s, 2);
    expect(zoneNames(s, 'hand', 'p1')).toContain('Fireblast');
  }, 120000);
  it('opponent at 4: Fireblast at the face wins', () => {
    let s = sc(['Mountain', 'Fireblast', 'Augur of Bolas', 'Shivan Dragon'], { p1: { hand: ['Fireblast'], battlefield: ['Mountain', 'Mountain', 'Mountain'], library: NO_LANDS }, p2: { battlefield: ['Augur of Bolas'], library: NO_LANDS } });
    s = setLife(s, 'p2', 4);
    s = play(s, 3);
    expect(s.result?.winner).toBe('p1');
  }, 120000);
});

/** As `play`, but p2 attacks the bot with all its creatures each turn. */
function playAttacked(s: GameState, upTo: number): GameState {
  for (let n = 0; n < 900 && !s.result && s.pending && s.turn.number < upTo; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const all = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && s.objects[id]!.defId.includes('Wind Drake')).map((id) => ({ attacker: id, defender: 'p1' }));
    const a = d.player === 'p1' ? chooseAction(v, v.pending!, 'k' + n)
      : d.kind === 'declareAttackers' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: all } }
      : d.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

describe('Searing Blaze waits for the land drop', () => {
  it('a Mountain in hand: played first, then Searing Blaze deals 3 to the opponent and 3 to the Wind Drake', () => {
    let s = sc(['Mountain', 'Island', 'Searing Blaze', 'Wind Drake', 'Shivan Dragon'], { p1: { hand: ['Searing Blaze', 'Mountain'], battlefield: ['Mountain', 'Mountain'], library: NO_LANDS }, p2: { battlefield: ['Wind Drake', 'Island'], library: NO_LANDS } });
    s = playAttacked(s, 2);
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(battlefieldNames(s, 'p2')).not.toContain('Wind Drake');
  }, 120000);
  it('no land drop to come on the opponent\'s turn: not cast at the attacking 2/2 for 1 damage', () => {
    let s = sc(['Mountain', 'Island', 'Searing Blaze', 'Wind Drake', 'Shivan Dragon'], { p1: { hand: ['Searing Blaze'], battlefield: ['Mountain', 'Mountain', 'Mountain'], library: NO_LANDS }, p2: { battlefield: ['Wind Drake', 'Island'], library: NO_LANDS } });
    s = playAttacked(s, 3);
    expect(zoneNames(s, 'hand', 'p1')).toContain('Searing Blaze');
    expect(lifeOf(s, 'p2')).toBe(20);
  }, 120000);
});

