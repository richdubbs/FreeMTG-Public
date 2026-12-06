import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard } from '../../src/index';
import { clone } from '../../src/util/clone';
import { Game } from '../../src/core/game';
import { mayActInLoop } from '../../src/core/legal';
import { act, scenario } from '../m3/scenario';

const card = (c: Partial<OracleCard>) => compileCard({ layout: 'normal', ...c } as OracleCard);
const ANGEL = card({ name: 'Platinum Angel', mana_cost: '{7}', type_line: 'Artifact Creature — Angel', power: '4', toughness: '4', colors: [], oracle_text: "Flying\nYou can't lose the game and your opponents can't win the game." });

/** Both libraries empty: every draw step is an attempt to draw from an empty library (CR 704.5b), which a player who can't lose survives. */
function emptyLibraries(s0: GameState, life?: number): GameState {
  const s = clone(s0);
  for (const p of s.players) {
    if (life !== undefined) p.life = life;
    for (const id of s.zones.library[p.id]!) delete s.objects[id];
    s.zones.library[p.id] = [];
  }
  return s;
}

/** Pass whenever asked; the game must end within `max` actions. */
function passOn(s0: GameState, max = 50): GameState {
  let s = s0;
  for (let i = 0; i < max && !s.result; i++) {
    expect(s.pending?.kind).toBe('priority');
    s = act(s, { type: 'pass', player: s.pending!.player });
  }
  return s;
}

describe('a loop of mandatory actions over whole turns is a draw (CR 104.4b)', () => {
  it('nobody can lose, act or attack: the turns repeat with no decision, and the game is a draw at once instead of running into the loop guard', () => {
    const s0 = emptyLibraries(scenario(['Ensnaring Bridge'], {
      defs: [ANGEL], stops: { fullControl: false },
      p1: { battlefield: ['Platinum Angel', 'Ensnaring Bridge'] }, p2: { battlefield: ['Platinum Angel'] },
    }));
    const t0 = Date.now();
    const s = passOn(s0);
    expect(Date.now() - t0).toBeLessThan(20_000);
    expect(s.result).toMatchObject({ winner: null, reason: 'the game is in a loop of mandatory actions that no player can stop' });
    expect(s.log.some((e) => e.rules?.includes('CR 104.4b'))).toBe(true);
    expect(s.turn.number).toBeLessThan(10);
  }, 120_000);

  it('poison counters that keep growing past 10 on players who can\'t lose do not hide the loop (Sulfuric Vortex, Phyrexian Unlife at 0 life)', () => {
    const s0 = emptyLibraries(scenario(['Ensnaring Bridge', 'Sulfuric Vortex', 'Phyrexian Unlife'], {
      defs: [ANGEL], stops: { fullControl: false },
      p1: { battlefield: ['Platinum Angel', 'Ensnaring Bridge', 'Sulfuric Vortex', 'Phyrexian Unlife'] }, p2: { battlefield: ['Platinum Angel', 'Phyrexian Unlife'] },
    }), 0);
    const s = passOn(s0);
    expect(s.result).toMatchObject({ winner: null, reason: 'the game is in a loop of mandatory actions that no player can stop' });
    for (const p of s.players) expect(p.poison).toBeGreaterThanOrEqual(10); // the draw comes only once poison counters can no longer end the game
  }, 120_000);

  it('a life total that goes down while above 0 may still end the game: the turns go on until a player loses, no draw', () => {
    const s0 = emptyLibraries(scenario(['Ensnaring Bridge', 'Sulfuric Vortex'], {
      defs: [ANGEL], stops: { fullControl: false }, life: 6,
      p1: { battlefield: ['Ensnaring Bridge', 'Sulfuric Vortex'] }, p2: { battlefield: ['Platinum Angel'] },
    }));
    const s = passOn(s0);
    expect(s.result?.winner).toBe('p2');
  }, 120_000);

  it('extra turns still queued are part of the position: identical extra turns in a row are not a loop, the game goes on to the other player', () => {
    const SORCERY = card({ name: 'Test Sorcery', mana_cost: '{0}', type_line: 'Sorcery', colors: [], oracle_text: 'You gain 1 life.' });
    const s1 = emptyLibraries(scenario(['Ensnaring Bridge'], {
      defs: [ANGEL, SORCERY], stops: { fullControl: false },
      p1: { battlefield: ['Platinum Angel', 'Ensnaring Bridge'] }, p2: { battlefield: ['Platinum Angel'], hand: ['Test Sorcery'] },
    }));
    s1.turn.extraTurns = ['p1', 'p1', 'p1', 'p1'];
    const s = act(s1, { type: 'pass', player: 'p1' });
    expect(s.result).toBeNull();
    expect(s.turn.activePlayer).toBe('p2'); // Bob can cast his sorcery on his own turn: asked, no draw
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p2' });
  }, 120_000);

  it('a mana ability with a cost beyond tapping is a way to act (sacrificing a creature to an Altar); tapping a land or an Elf for mana is not', () => {
    const ALTAR = card({ name: 'Test Altar', mana_cost: '{3}', type_line: 'Artifact', colors: [], oracle_text: 'Sacrifice a creature: Add {C}{C}.' });
    const s = scenario(['Llanowar Elves', 'Forest', 'Grizzly Bears'], {
      defs: [ALTAR], p1: { battlefield: ['Llanowar Elves', 'Forest'] }, p2: { battlefield: ['Test Altar', 'Grizzly Bears'] },
    });
    expect(mayActInLoop(new Game(s), 'p1')).toBe(false);
    expect(mayActInLoop(new Game(s), 'p2')).toBe(true);
  });
});
