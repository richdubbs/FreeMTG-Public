/**
 * "Protection from the color of your choice" (Brave the Elements, Mother of Runes, CR 702.16, 608.2d): the color chosen as the spell or ability resolves is
 * part of the ability the creature gains, so the creature's symbol and its close-up name that color, not "the chosen color". White Knight keeps its printed
 * protection from black beside the gained one.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type CardDef, type GameState, type OracleCard, type PlayerId } from '@openmtg/engine';
import { charsOf } from '../../src/board/model';
import { cardSymbolsOf } from '../../src/board/cardSymbols';
import { currentCharsLines } from '../../src/cards/objectStatus';
import { act, answer, find, scenario } from '../prompts/harness';

const oracle = (name: string, type: string, text: string, cost: string, colors: string[], pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
const BRAVE = oracle('Brave the Elements', 'Instant', 'Choose a color. White creatures you control gain protection from the chosen color until end of turn.', '{0}', ['W']);
const KNIGHT = oracle('White Knight', 'Creature — Human Knight', 'First strike, protection from black', '{W}{W}', ['W'], ['2', '2']);
const MOTHER = oracle('Mother of Runes', 'Creature — Human Cleric', '{T}: Target creature you control gains protection from the color of your choice until end of turn.', '{W}', ['W'], ['1', '1']);
const LIONS = oracle('Savannah Lions', 'Creature — Cat', '', '{W}', ['W'], ['2', '1']);
const BEAR = oracle('Test Bear', 'Creature — Bear', '', '{1}{G}', ['G'], ['2', '2']);

function resolve(s: GameState, color: string, target?: string): GameState {
  for (let i = 0; i < 20 && s.pending && s.zones.stack.length + (s.pending.kind === 'priority' ? 0 : 1) > 0; i++) {
    const p = s.pending;
    if (p.kind === 'priority') s = act(s, { type: 'pass', player: p.player });
    else if (p.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color } as never);
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, target!, 'battlefield', 'p1') }] });
    else throw new Error(p.kind);
  }
  return s;
}
function shown(s: GameState, name: string, viewer: PlayerId) {
  const v = viewFor(s, viewer);
  const o = v.objects[find(s, name, 'battlefield', 'p1')]!;
  const chars = charsOf(v, o);
  const symbols = cardSymbolsOf({ view: v, obj: o, chars, info: null, nameOf: (x) => x, targetMarkers: [], promptMark: [] }).map((x) => x.title);
  const lines = currentCharsLines(o, v.defs[o.defId]!, chars, v.chars?.[o.id]).map((l) => l.text);
  return { symbols, lines };
}

describe('protection from a chosen color names the color on the creature (CR 702.16, 608.2d)', () => {
  it('Brave the Elements choosing red: White Knight shows protection from black and protection from red, for both players', () => {
    let s = scenario([], { p1: { hand: ['Brave the Elements'], battlefield: ['White Knight', 'Savannah Lions'] }, defs: [BRAVE, KNIGHT, LIONS] });
    s = resolve(act(s, { type: 'cast', player: 'p1', card: find(s, 'Brave the Elements', 'hand', 'p1') }), 'R');
    for (const p of ['p1', 'p2'] as const) {
      const { symbols, lines } = shown(s, 'White Knight', p);
      expect(symbols, p).toContain('Protection from black');
      expect(symbols, p).toContain('Protection from red (granted until end of turn)');
      expect(symbols.join(' '), p).not.toMatch(/chosen color/i);
      expect(lines.join(' '), p).not.toMatch(/chosen color/i);
      const lions = shown(s, 'Savannah Lions', p);
      expect(lions.symbols, p).toContain('Protection from red (granted until end of turn)');
      expect(lions.lines, p).toContain('Has protection from red');
    }
  });
  it('Mother of Runes choosing black on a Bear: the symbol and the close-up say protection from black', () => {
    let s = scenario([], { p1: { battlefield: ['Mother of Runes', 'Test Bear'] }, defs: [MOTHER, BEAR] });
    s.objects[find(s, 'Mother of Runes', 'battlefield', 'p1')]!.controlledSinceTurn = -1;
    const ability = legalActions(s, 'p1').find((a) => a.kind === 'activate')!;
    s = resolve(act(s, (ability as { action: Parameters<typeof act>[1] }).action), 'B', 'Test Bear');
    const { symbols, lines } = shown(s, 'Test Bear', 'p2');
    expect(symbols).toContain('Protection from black (granted until end of turn)');
    expect(lines).toContain('Has protection from black');
  });
});
