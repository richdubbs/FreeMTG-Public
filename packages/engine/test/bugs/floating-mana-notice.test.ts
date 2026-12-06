/**
 * Floating mana (CR 106.4, 500.5, 106.6): the log says when unspent mana empties as a step ends, `poolAtStepEnd` says what will stay (Upwelling: "Mana pools
 * don't empty as steps and phases end."), and `manaRestrictionWords` gives the words of a restriction (Pillar of the Paruns) for the board's mana pool.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard, manaRestrictionWords, poolAtStepEnd } from '../../src/index';
import { act, answer, legal, pass, pool, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const PILLAR = card('Pillar of the Paruns', 'Land', '{T}: Add one mana of any color. Spend this mana only to cast a multicolored spell.');

/** Alice in her first main phase with {G} from Pillar of the Paruns and {G} from a Forest floating. */
function floating(extra: string[] = []): GameState {
  let s: GameState = scenario(['Forest', ...extra], { p1: { battlefield: ['Pillar of the Paruns', 'Forest', ...extra] }, defs: [PILLAR] });
  for (let i = 0; i < 20 && !(s.turn.step === 'main1' && s.pending?.player === 'p1'); i++) s = pass(s);
  s = act(s, legal(s, 'p1').find((a) => /^Pillar/.test(a.label))!.action);
  s = answer(s, { kind: 'chooseColor', color: 'G' });
  s = act(s, legal(s, 'p1').find((a) => /^Forest/.test(a.label))!.action);
  expect(pool(s, 'p1')).toBe('GG');
  return s;
}

describe('floating mana is shown and its loss is logged', () => {
  it('CR 500.5, 106.4: the log says the unspent mana emptied as the step ended', () => {
    let s = floating();
    expect(poolAtStepEnd(s, 'p1', s.turn.step).lost).toHaveLength(2);
    s = pass(pass(s));
    expect(s.turn.step).not.toBe('main1');
    expect(pool(s, 'p1')).toBe('');
    expect(s.log.some((l) => l.text === "Alice's unspent mana empties: {G}{G}.")).toBe(true);
  });
  it('Upwelling: the mana stays, and no loss is logged', () => {
    let s = floating(['Upwelling']);
    expect(poolAtStepEnd(s, 'p1', s.turn.step)).toMatchObject({ lost: [], stays: [{ type: 'G' }, { type: 'G' }] });
    s = pass(pass(s));
    expect(pool(s, 'p1')).toBe('GG');
    expect(s.log.some((l) => /unspent mana/.test(l.text))).toBe(false);
  });
  it('CR 106.6: the restriction is said in the words of the card that made the mana', () => {
    const s = floating();
    const [fromPillar, fromForest] = s.players[0]!.manaPool;
    expect(manaRestrictionWords(s, fromPillar!)).toBe('Spend this mana only to cast a multicolored spell.');
    expect(manaRestrictionWords(s, fromForest!)).toBeUndefined();
  });
});
