/**
 * Commander worker edh-j-167: the filter word "foretold" played through the engine with a synthetic card (invented name, design 6.10), compiled by the game's default compiler.
 * CR cites from memory, unverified.
 *
 *   CR 702.143a  "You gain 2 life for each foretold card you own in exile." (Niko Defies Destiny chapter I): only a card in exile that was foretold counts, and only the cards you own.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, life, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const TONIC = card('Test Foretold Tonic', 'Instant', 'You gain 2 life for each foretold card you own in exile.');
const PLAIN = card('Test Plain Relic', 'Artifact', '{T}: Add {C}.');

describe('CR 702.143a: "You gain 2 life for each foretold card you own in exile."', () => {
  const setup = (): GameState => scenario([], { defs: [TONIC, PLAIN], p1: { hand: ['Test Foretold Tonic'], exile: ['Test Plain Relic', 'Test Plain Relic'] }, p2: { exile: ['Test Plain Relic'] } });
  const cast = (s0: GameState): GameState => {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Foretold Tonic', 'hand', 'p1') });
    for (let i = 0; i < 8 && s.pending && s.pending.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(pass(s));
    return s;
  };
  const mark = (s: GameState, owner: 'p1' | 'p2', n: number): void => {
    let left = n;
    for (const id of s.zones.exile) if (s.objects[id]!.owner === owner && left-- > 0) s.objects[id]!.chosen = { ...(s.objects[id]!.chosen ?? {}), foretold: 1 };
  };
  it('is automated', () => expect(TONIC.automation.level).toBe('full'));
  it('counts only the foretold cards you own in exile (one of your two, not the unforetold one, not the opponent\'s foretold one)', () => {
    const s0 = setup();
    mark(s0, 'p1', 1);
    mark(s0, 'p2', 1);
    expect(life(cast(s0), 'p1')).toBe(20 + 2);
  });
  it('gains nothing with no foretold card', () => {
    expect(life(cast(setup()), 'p1')).toBe(20);
  });
  it('gains 4 with two foretold cards', () => {
    const s0 = setup();
    mark(s0, 'p1', 2);
    expect(life(cast(s0), 'p1')).toBe(20 + 4);
  });
});
