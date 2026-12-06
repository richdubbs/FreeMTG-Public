/**
 * Results of chance are logged so a player can tell what was picked, by whom, and that nobody chose it (CR 608.2d): a discard at random (CR 701.9b), a random
 * sacrifice (Tyrant of Discord), a player or number chosen at random (Ruhan of the Fomori, Tibalt's Trickery), a die roll (CR 706.2) and a coin flip (CR 705.2).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, castAuto, pass, scenario } from '../m3/scenario';

function sorcery(name: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: text, colors: [], keywords: [] } as OracleCard);
}

/** Alice casts a sorcery with `text`; it resolves (a coin is called heads). Returns the log lines it wrote. */
function resolve(text: string, answers: DecisionAnswer[] = []): string[] {
  const def = sorcery('Test Chance', text);
  let s: GameState = scenario(['Grizzly Bears', 'Forest', 'Island'], { p1: { hand: ['Test Chance'] }, p2: { hand: ['Grizzly Bears', 'Forest', 'Island'], battlefield: ['Grizzly Bears', 'Forest'] }, defs: [def] });
  const before = s.log.length;
  s = castAuto(s, 'Test Chance', { answers });
  for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) {
    if (s.pending?.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: ['heads'] } as DecisionAnswer);
    else if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: s.pending.options.slice(0, s.pending.min) } as DecisionAnswer);
    else s = pass(s);
  }
  expect(s.zones.stack).toHaveLength(0);
  return s.log.slice(before).map((l) => l.text);
}

describe('random results in the log', () => {
  it('CR 701.9b: a discard at random says it was at random', () => {
    expect(resolve('Each opponent discards a card at random.')).toContainEqual(expect.stringMatching(/^Test Chance resolves: Bob discards (Grizzly Bears|Forest|Island) at random\.$/));
  });
  it('CR 608.2d, 701.21a: a permanent sacrificed at random says so', () => {
    const lines = resolve('Target opponent chooses a permanent they control at random and sacrifices it.', [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer]);
    expect(lines).toContainEqual(expect.stringMatching(/^Test Chance resolves: Bob sacrifices (Grizzly Bears|Forest) at random\.$/));
  });
  it('CR 608.2d: a player chosen at random is not reported as the caster choosing them', () => {
    const lines = resolve('Choose an opponent at random. That player loses 2 life.');
    expect(lines).toContain('Test Chance: Bob is chosen at random.');
    expect(lines).not.toContain('Alice chooses Bob.');
  });
  it('CR 608.2d: a number chosen at random says so', () => {
    expect(resolve('Choose 1, 2, or 3 at random. You gain life equal to the chosen number.')).toContainEqual(expect.stringMatching(/^Test Chance: [123] is chosen at random\.$/));
  });
  it('CR 706.2, 705.2: die rolls and coin flips name the result', () => {
    expect(resolve('Roll a six-sided die. You gain life equal to the result.')).toContainEqual(expect.stringMatching(/^Alice rolls a d6: [1-6]\.$/));
    expect(resolve('Flip a coin. If you win the flip, you draw a card.')).toContainEqual(expect.stringMatching(/^Test Chance resolves: Alice calls heads and flips (heads|tails): (wins|loses) the flip\.$/));
  });
  it('a discard the player chooses does not say "at random"', () => {
    expect(resolve('Each opponent discards a card.').some((l) => /at random/.test(l))).toBe(false);
  });
});
