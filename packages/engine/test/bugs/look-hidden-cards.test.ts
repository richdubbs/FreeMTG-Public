/**
 * Looking at hidden cards (CR 701.20e, 701.22a, 701.25a, 401.4): the player who looks is offered the cards and told afterwards where each went; every other
 * player sees only how many went where. A surveil with extra cards looked at (Enhanced Surveillance, CR 609.3) logs the number of cards actually looked at.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { answer, castAuto, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const LIB = ['Alpha Card', 'Beta Card', 'Gamma Card', 'Delta Card', 'Epsilon Card', 'Zeta Card'].map((n) => card(n, 'Sorcery', ''));
const NAMES = /Alpha|Beta|Gamma|Delta|Epsilon|Zeta/;

/** Cast `name` (with `text`) and answer each of its choices with `pick`, until it has resolved. */
function run(name: string, text: string, pick: (s: GameState) => DecisionAnswer, extra: CardDef[] = [], battlefield: string[] = []): GameState {
  const defs = [...LIB, card(name, 'Sorcery', text), ...extra];
  let s = scenario([], { p1: { hand: [name], battlefield, library: LIB.map((d) => d.name) }, defs });
  s = castAuto(s, name);
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) {
    if (s.pending?.kind === 'priority') { s = pass(s); continue; }
    const theirs = viewFor(s, 'p2');
    expect(JSON.stringify(theirs.pending)).not.toMatch(NAMES); // the other player is told someone is deciding, not about what
    s = answer(s, pick(s));
  }
  expect(s.zones.stack).toHaveLength(0);
  return s;
}
const firstAndOrder = (s: GameState): DecisionAnswer => {
  const p = s.pending!;
  if (p.kind === 'chooseObjects') return { kind: 'chooseObjects', ids: p.options.slice(0, Math.max(1, p.min)).slice(0, p.max) } as DecisionAnswer;
  if (p.kind === 'order') return { kind: 'order', ids: p.items.map((x) => x.id) } as DecisionAnswer;
  if (p.kind === 'yesNo') return { kind: 'yesNo', yes: true } as DecisionAnswer;
  throw new Error(`unexpected ${p.kind}`);
};
const lastLog = (s: GameState, who: 'p1' | 'p2', re: RegExp): string => viewFor(s, who).log.map((l) => l.text).filter((t) => re.test(t)).pop() ?? '';

describe('looking at hidden cards: what each player is told', () => {
  it('CR 701.22a: scry 2 names the cards to the scrying player only', () => {
    const s = run('Test Scry', 'Scry 2.', firstAndOrder);
    expect(lastLog(s, 'p1', /scries/)).toBe('Test Scry resolves: Alice scries 2: on top Beta Card; on the bottom Alpha Card.');
    expect(lastLog(s, 'p2', /scries/)).toBe('Test Scry resolves: Alice scries 2, putting a card on top and a card on the bottom.');
  });
  it('CR 701.20e: look at the top four, one into the hand, the rest on the bottom: the other player is told only how many', () => {
    const s = run('Test Impulse', 'Look at the top four cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order.', firstAndOrder);
    expect(lastLog(s, 'p1', /looks at/)).toBe('Alice looks at Alpha Card, Beta Card, Gamma Card, Delta Card.');
    expect(lastLog(s, 'p2', /looks at/)).toBe('Alice looks at 4 cards.');
    expect(viewFor(s, 'p2').log.map((l) => l.text).join('\n')).not.toMatch(NAMES);
  });
  it('CR 701.25a, 609.3: a surveil that looks at two more cards logs the four looked at', () => {
    const extra = card('Test Surveillance', 'Enchantment', 'You may look at an additional two cards each time you surveil.');
    const s = run('Test Surveil', 'Surveil 2.', firstAndOrder, [extra], ['Test Surveillance']);
    expect(lastLog(s, 'p1', /surveils/)).toMatch(/^Test Surveil resolves: Alice surveils 4: into the graveyard Alpha Card; on top Beta Card, Gamma Card, Delta Card\.$/);
    expect(lastLog(s, 'p2', /surveils/)).toBe('Test Surveil resolves: Alice surveils 4, putting Alpha Card into their graveyard.');
  });
});
