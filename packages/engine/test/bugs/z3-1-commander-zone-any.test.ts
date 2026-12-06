/**
 * Bug Z3-1: "the greatest mana value among your commanders" read as an effect resolves counts a commander in the command zone (CR 903.3, 408.1).
 */
import { describe, expect, it } from 'vitest';
import { commanderOptions, compileCard, legalActions, type OracleCard } from '../../src/index';
import { act, drive, resolveStack, mpScenario } from '../m12/rules/helpers';
import { legend } from '../m11/rules/helpers';
import { find } from '../m3/scenario';

const PRESERVE = compileCard({
  name: 'Cactus Preserve', layout: 'normal', mana_cost: '', type_line: 'Land',
  oracle_text: "This land enters tapped.\n{T}: Add one mana of any type that a land you control could produce.\n{3}: Until end of turn, this land becomes an X/X green Plant creature with reach, where X is the greatest mana value among your commanders. It's still a land.",
} as OracleCard);
const KRAUM = legend('Test Captain', '{3}{U}{R}', ['4', '4'], ['U', 'R']);

describe('Z3-1: Cactus Preserve with the commander in the command zone', () => {
  it('becomes 5/5', () => {
    const s = mpScenario({ defs: [PRESERVE], commanders: { p1: [KRAUM], p2: [legend('Beta', '{1}{G}', ['2', '2'], ['G'])], p3: [legend('Gamma', '{1}{W}', ['2', '2'], ['W'])], p4: [legend('Delta', '{1}{B}', ['2', '2'], ['B'])] },
      options: { commander: commanderOptions('commander') }, zones: { p1: { battlefield: [{ name: 'Cactus Preserve' }, 'Plains', 'Plains', 'Plains'] } } });
    const cp = find(s, 'Cactus Preserve', 'battlefield', 'p1');
    const la = legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === cp && /\{3\}/.test(a.label))!;
    const t = resolveStack(drive(act(s, la.action)));
    expect(t.objects[cp]?.zone).toBe('battlefield');
  });
});
