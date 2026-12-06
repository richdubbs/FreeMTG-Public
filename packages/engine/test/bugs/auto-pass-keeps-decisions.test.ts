/**
 * Smart auto-pass with the default stops (Full control off) passes priority only: a question the player must answer is always asked, in any step,
 * stop or not. Miracle's reveal as the card is drawn (CR 702.94a) and its cast, madness's cast after a discard in the cleanup step (CR 702.35a, 514.3a)
 * and a "you may" upkeep trigger of the other player's upkeep.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_STOPS, type GameState } from '../../src/index';
import { act, answer, scenario } from '../m3/scenario';

const STOPS = { ...DEFAULT_STOPS, fullControl: false };

/** Plays on, passing every priority and declaring no attacks or blocks, until a question that is not one of those comes up. */
function untilQuestion(s: GameState): GameState {
  for (let i = 0; i < 300 && s.pending && !s.result; i++) {
    const d = s.pending;
    if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else return s;
  }
  throw new Error('no question came up');
}

const prompt = (s: GameState): string => (s.pending as { prompt: string }).prompt;

describe('auto-pass never answers a question for the player (default stops)', () => {
  it('miracle: the reveal is asked in the draw step (not a stop), then the cast', () => {
    let s = scenario(['Lorehold, the Historian', 'Lightning Bolt', 'Mountain'], { stops: STOPS, p2: { library: ['Lightning Bolt'], battlefield: ['Lorehold, the Historian', 'Mountain', 'Mountain'] } });
    s = untilQuestion(s);
    expect(s.turn).toMatchObject({ activePlayer: 'p2', step: 'draw' });
    expect(s.pending).toMatchObject({ kind: 'chooseOption', player: 'p2' });
    expect(prompt(s)).toMatch(/^Reveal Lightning Bolt for its miracle ability\?/);
    s = untilQuestion(answer(s, { kind: 'chooseOption', ids: ['0'] }));
    expect(s.pending).toMatchObject({ kind: 'yesNo', player: 'p2' });
    expect(prompt(s)).toMatch(/miracle cost/);
  });

  it("a \"you may\" trigger in the other player's upkeep is asked (Lorehold: discard a card)", () => {
    let s = scenario(['Lorehold, the Historian', 'Mountain'], { stops: STOPS, p1: { battlefield: ['Mountain'] }, p2: { hand: ['Mountain'], battlefield: ['Lorehold, the Historian'] } });
    s = untilQuestion(s);
    expect(s.turn).toMatchObject({ number: 3, activePlayer: 'p1', step: 'upkeep' });
    expect(s.pending).toMatchObject({ kind: 'yesNo', player: 'p2' });
  });

  it('madness: discarding to hand size in the cleanup step asks whether to cast it', () => {
    let s = scenario(['Fiery Temper', 'Mountain', 'Island'], { stops: STOPS, p1: { hand: ['Fiery Temper', ...Array<string>(8).fill('Island')], battlefield: ['Mountain', 'Mountain'] } });
    s = untilQuestion(s);
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1' });
    const temper = s.zones.hand['p1']!.find((id) => s.objects[id]!.defId === 'Fiery Temper')!;
    const island = s.zones.hand['p1']!.find((id) => s.objects[id]!.defId === 'Island')!;
    s = untilQuestion(answer(s, { kind: 'chooseObjects', ids: [temper, island] }));
    expect(s.turn.step).toBe('cleanup');
    expect(s.pending).toMatchObject({ kind: 'yesNo', player: 'p1' });
    expect(prompt(s)).toMatch(/Cast Fiery Temper for its madness cost \{R\}\?/);
  });
});
