/**
 * CR 702.141a, 603.7, 603.3b: encore makes one token copy for each opponent, each with its own delayed "sacrifice it" ability. When those abilities trigger at
 * once, the order question (and the abilities' text) names the token each one is for apart from the others ("#1", "#2", in battlefield order), and says whose
 * it is when another player controls it.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

const OGRE: CardDef = compileCard({ name: 'Test Encore Ogre', layout: 'normal', mana_cost: '{2}', type_line: 'Creature — Ogre', oracle_text: 'Encore {2}', colors: [], keywords: ['Encore'], power: '3', toughness: '3' } as unknown as OracleCard);

function toEndStepOrder(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 200; guard++) {
    const p = s.pending!;
    if (p.kind === 'order') return s;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'priority') s = pass(s);
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
  }
  throw new Error('no order question');
}

describe('CR 702.141a, 603.3b: the sacrifice abilities of three encore tokens', () => {
  it('are told apart in the order question by the token each is for', () => {
    let s = mpScenario({ players: 4, defs: [OGRE], zones: { p1: { battlefield: ['Plains', 'Plains'], graveyard: ['Test Encore Ogre'] } } });
    while (s.turn.step !== 'main2') s = pass(s);
    const ogre = find(s, 'Test Encore Ogre', 'graveyard', 'p1');
    const enc = legalActions(s, 'p1').find((a) => a.action.type === 'activate' && (a.action as { source?: ObjectId }).source === ogre)!;
    s = act(s, enc.action);
    s = toEndStepOrder(s);
    const d = s.pending as Extract<NonNullable<GameState['pending']>, { kind: 'order' }>;
    const labels = d.items.map((i) => i.label);
    expect(labels).toHaveLength(3);
    expect(new Set(labels).size).toBe(3);
    for (const n of [1, 2, 3]) expect(labels.some((l) => l.includes(`Test Encore Ogre #${n}`))).toBe(true);
    expect(labels.some((l) => /\(\d of 3\)/.test(l))).toBe(false);
  });
});
