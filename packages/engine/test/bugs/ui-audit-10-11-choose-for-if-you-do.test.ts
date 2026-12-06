/**
 * A bare "choose" question says what the choice is for (CR 608.2d). When the sentence that asks is only "Then you may choose a token you control." and the
 * next one says what happens to it ("If you do, each other token you control becomes a copy of that token.", Brudiclad, Telchor Engineer), the question
 * names that next sentence instead of repeating the question.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, castAuto, passBoth, scenario } from '../m3/scenario';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));

describe('the purpose of a "you may choose" question is its "If you do" sentence', () => {
  it('Brudiclad, Telchor Engineer: "choose 1 for: each other token you control becomes a copy of that token"', () => {
    let s: GameState = scenario(['Plains', 'Raise the Alarm'], { defs: [indexCard('Brudiclad, Telchor Engineer')], p1: { hand: ['Raise the Alarm'], battlefield: ['Plains', 'Plains', 'Brudiclad, Telchor Engineer'] } });
    s = passBoth(castAuto(s, 'Raise the Alarm'));
    let asked: string | undefined;
    for (let i = 0; i < 100 && asked === undefined && s.turn.number === 1; i++) {
      const d = s.pending as { kind: string; player: string; prompt?: string; options?: string[] } | undefined;
      if (!d) break;
      if (d.kind === 'chooseObjects') asked = d.prompt;
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true } as DecisionAnswer);
      else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player } as never);
      else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer);
      else break;
    }
    expect(asked).toBe('Brudiclad, Telchor Engineer: choose 1 for: each other token you control becomes a copy of that token');
  });
});
