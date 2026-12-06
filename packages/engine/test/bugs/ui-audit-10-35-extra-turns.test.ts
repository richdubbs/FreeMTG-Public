/**
 * Extra turns, skipped turns and added phases in the log (CR 500.7, 500.8, 614.10): a skipped extra turn is called an extra turn (Meditate after Savor the
 * Moment), an extra turn without an untap step says so as it begins (Savor the Moment), and "after the second main phase this turn" (World at War) is not
 * logged as "after this main phase". Real Oracle wordings.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, castAuto, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const SAVOR = card('Savor the Moment', 'Sorcery', 'Take an extra turn after this one. Skip the untap step of that turn.');
const MEDITATE = card('Meditate', 'Instant', 'Draw four cards. You skip your next turn.');
const WORLD = card('World at War', 'Sorcery', "After the second main phase this turn, there's an additional combat phase followed by an additional main phase. At the beginning of that combat, untap all creatures that attacked this turn.\nRebound (If you cast this spell from your hand, exile it as it resolves. At the beginning of your next upkeep, you may cast this card from exile without paying its mana cost.)");
const RELENTLESS = card('Relentless Assault', 'Sorcery', 'Untap all creatures that attacked this turn. After this main phase, there is an additional combat phase followed by an additional main phase.');
const ROCK = card('Test Rock', 'Artifact', '{T}: You gain 1 life.');
const JUNK = card('Test Junk', 'Sorcery', '');
const DEFS = [SAVOR, MEDITATE, WORLD, RELENTLESS, ROCK, JUNK];

const texts = (s: GameState, from = 0): string[] => s.log.slice(from).map((l) => l.text);
function toMain1(s: GameState): GameState {
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.zones.stack.length === 0); i++) s = pass(s);
  return s;
}
function resolve(s: GameState): GameState {
  for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}
/** Pass (no attackers) until the turn number changes. */
function nextTurn(s: GameState): GameState {
  const n = s.turn.number;
  for (let i = 0; i < 100 && s.turn.number === n; i++) s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer) : pass(s);
  return s;
}
const library = Array.from({ length: 10 }, () => 'Test Junk');

describe('extra turns and skipped turns in the log', () => {
  it('CR 614.10, 500.7: Meditate after Savor the Moment skips the extra turn, and the log calls it an extra turn', () => {
    let s = toMain1(scenario([], { p1: { hand: ['Savor the Moment', 'Meditate'], library }, p2: { library }, defs: DEFS }));
    s = resolve(castAuto(s, 'Savor the Moment'));
    s = resolve(castAuto(s, 'Meditate'));
    const at = s.log.length;
    s = nextTurn(s);
    expect(s.turn.activePlayer).toBe('p2'); // the extra turn was skipped
    expect(s.turn.extra).toBeUndefined();
    expect(texts(s, at)).toContain(`${s.players[0]!.name} skips an extra turn (Meditate).`);
  });
  it('CR 500.7, 502.1: the extra turn of Savor the Moment begins with "no untap step" in the log, and a tapped permanent stays tapped', () => {
    let s = toMain1(scenario([], { p1: { hand: ['Savor the Moment'], battlefield: ['Test Rock'], library }, p2: { library }, defs: DEFS }));
    s = resolve(castAuto(s, 'Savor the Moment'));
    const rock = find(s, 'Test Rock', 'battlefield');
    s.objects[rock]!.tapped = true;
    const at = s.log.length;
    s = nextTurn(s);
    expect(s.turn.extra).toBe(true);
    expect(texts(s, at)).toContain(`Turn 2: ${s.players[0]!.name} (an extra turn with no untap step).`);
    expect(s.objects[rock]!.tapped).toBe(true);
  });
  it('CR 500.8: World at War cast in the first main phase is logged as "after the second main phase this turn"; Relentless Assault keeps "after this main phase"', () => {
    let s = toMain1(scenario([], { p1: { hand: ['World at War', 'Relentless Assault'], library }, p2: { library }, defs: DEFS }));
    let at = s.log.length;
    s = resolve(castAuto(s, 'World at War'));
    expect(texts(s, at)).toContain('After the second main phase this turn, there is an additional combat phase.');
    expect(texts(s, at)).toContain('After that combat phase, there is an additional main phase.');
    expect(texts(s, at)).not.toContain('After this main phase, there is an additional combat phase.');
    at = s.log.length;
    s = resolve(castAuto(s, 'Relentless Assault'));
    expect(texts(s, at)).toContain('After this main phase, there is an additional combat phase.');
    expect(texts(s, at)).toContain('After that combat phase, there is an additional main phase.');
  });
});
