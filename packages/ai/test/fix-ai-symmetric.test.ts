/**
 * The bot's spells that hit every player weigh its own side against the opponent's:
 *  - Balance is cast only when the opponent loses more than the bot (lands, cards in hand, creatures above the fewest any player has);
 *  - Timetwister ("each player shuffles their hand ... into their library, then draws seven") is held with a full hand against an empty one;
 *  - Earthquake / Hurricane ("X damage to ... each player") with an X that kills the opponent and not the bot is cast for the win.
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
type Zones = NonNullable<Parameters<typeof scenario>[1]> & { l1?: number; l2?: number };
function sc(names: string[], opts: Zones = {}): GameState {
  const fixture = names.filter((n) => FIXTURE.has(n));
  const index = [...new Set(names.filter((n) => !FIXTURE.has(n)))].map(indexCard);
  const library = Array(12).fill('Island') as string[];
  const s = scenario(fixture, { ...opts, p1: { library, ...opts.p1 }, p2: { library, ...opts.p2 }, defs: [...index, ...(opts.defs ?? [])] });
  if (opts.l1 !== undefined) s.players.find((p) => p.id === 'p1')!.life = opts.l1;
  if (opts.l2 !== undefined) s.players.find((p) => p.id === 'p2')!.life = opts.l2;
  return s;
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
const ALL = ['Plains', 'Island', 'Forest', 'Mountain', 'Grizzly Bears', 'Craw Wurm', 'Hill Giant', 'Serra Angel', 'Shivan Dragon', 'Lightning Bolt', 'Balance', 'Timetwister', 'Earthquake', 'Hurricane'];
const casts = (s: GameState): string[] => s.log.flatMap((l) => /Alice casts (.+?)\.?$/.exec(l.text)?.[1] ?? []);

describe('Balance weighs both sides', () => {
  it('with five more lands than the opponent and a card in hand against none: not cast', () => {
    const s = play(sc(ALL, { p1: { hand: ['Balance', 'Grizzly Bears'], battlefield: L(7) }, p2: { battlefield: L(2, 'Forest') } }));
    expect(casts(s)).not.toContain('Balance');
  }, 60000);
  it('with three creatures against none: not cast', () => {
    const s = play(sc(ALL, { p1: { hand: ['Balance'], battlefield: [...L(3), 'Craw Wurm', 'Hill Giant', 'Serra Angel'] }, p2: { battlefield: L(3, 'Forest') } }));
    expect(casts(s)).not.toContain('Balance');
  }, 60000);
  it('against three creatures with none of its own: cast', () => {
    const s = play(sc(ALL, { p1: { hand: ['Balance'], battlefield: L(3) }, p2: { battlefield: [...L(3, 'Forest'), 'Craw Wurm', 'Hill Giant', 'Serra Angel'] } }));
    expect(casts(s)).toContain('Balance');
  }, 60000);
});

describe('Timetwister weighs both hands', () => {
  it('a hand of five good cards against an empty hand: not cast', () => {
    const s = play(sc(ALL, { p1: { hand: ['Timetwister', 'Serra Angel', 'Shivan Dragon', 'Hill Giant', 'Craw Wurm', 'Lightning Bolt'], battlefield: L(3, 'Island') }, p2: { battlefield: L(3, 'Forest') } }));
    expect(casts(s)).not.toContain('Timetwister');
  }, 60000);
  it('an empty hand against six cards: cast', () => {
    const s = play(sc(ALL, { p1: { hand: ['Timetwister'], battlefield: L(3, 'Island') }, p2: { hand: L(6, 'Grizzly Bears'), battlefield: L(3, 'Forest') } }));
    expect(casts(s)).toContain('Timetwister');
  }, 60000);
});

describe('damage to each player', () => {
  it('Earthquake at 5 life against an opponent at 3: cast with an X that kills only the opponent', () => {
    const s = play(sc(ALL, { l1: 5, l2: 3, p1: { hand: ['Earthquake'], battlefield: L(6, 'Mountain') }, p2: { battlefield: L(3, 'Forest') } }));
    expect(s.result?.winner).toBe('p1');
  }, 60000);
  it('Hurricane at 6 life against an opponent at 4: cast for the win', () => {
    const s = play(sc(ALL, { l1: 6, l2: 4, p1: { hand: ['Hurricane'], battlefield: L(7, 'Forest') }, p2: { battlefield: L(3, 'Forest') } }));
    expect(s.result?.winner).toBe('p1');
  }, 60000);
  it('Earthquake with both players at 3: not cast (it would kill the bot too)', () => {
    const s = play(sc(ALL, { l1: 3, l2: 3, p1: { hand: ['Earthquake'], battlefield: L(6, 'Mountain') }, p2: { battlefield: L(3, 'Forest') } }));
    expect(casts(s)).toEqual([]);
    expect(s.result).toBeFalsy();
  }, 60000);
  it('Earthquake at 3 life against three creatures and an opponent at 10: not cast', () => {
    const s = play(sc(ALL, { l1: 3, l2: 10, p1: { hand: ['Earthquake'], battlefield: L(6, 'Mountain') }, p2: { battlefield: [...L(3, 'Forest'), 'Grizzly Bears', 'Grizzly Bears', 'Hill Giant'] } }));
    expect(casts(s)).toEqual([]);
  }, 60000);
});
