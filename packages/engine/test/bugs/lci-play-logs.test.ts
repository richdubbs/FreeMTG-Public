/**
 * The Lost Caverns of Ixalan log lines a player reads while playing:
 *   - Explore (CR 701.44a): the log names the creature that explores, also when another object's ability makes it explore (a Map token: "Target creature you
 *     control explores."), not only the source ("Map Token: explore.").
 *   - Craft (CR 702.167a, 712.14a): the card comes back transformed, and the log names the face it shows ("Waterlogged Hulk is put onto the battlefield as
 *     Watertight Gondola."), as the board does.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard } from '../../src/index';
import { act, drive, find, lands, resolveTop, scenario } from '../m6/dfc/support';
import { castAuto, pass } from '../m3/scenario';

const HULK = 'Waterlogged Hulk // Watertight Gondola';
const texts = (s: GameState): string[] => s.log.map((l) => l.text);

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const CHART = card('Test Chart', 'Sorcery', 'Target creature you control explores.');

describe('Lost Caverns log lines', () => {
  it('CR 701.44a: the creature a spell makes explore is named in the log', () => {
    let s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'], hand: ['Test Chart'], library: ['Grizzly Bears'] }, defs: [CHART] });
    s = castAuto(s, 'Test Chart', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield', 'p1') }] } as DecisionAnswer] });
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, [{ kind: 'yesNo', yes: false } as DecisionAnswer]);
    expect(texts(s)).toContain('Grizzly Bears explores.');
  });

  it('CR 702.167a, 712.14a: a crafted card is put onto the battlefield as its back face', () => {
    let s = scenario([HULK, 'Island'], { p1: { battlefield: [HULK, ...lands('Island', 5)] } });
    const hulk: ObjectId = find(s, HULK, 'battlefield');
    const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === hulk && /craft/i.test(x.label));
    expect(a).toBeDefined();
    s = drive(act(s, a!.action), [{ kind: 'chooseObjects', ids: [find(s, 'Island', 'battlefield')] }]);
    s = resolveTop(s);
    expect(s.objects[find(s, HULK, 'battlefield', 'p1')]!.face).toBe(1);
    expect(texts(s)).toContain('Waterlogged Hulk is put onto the battlefield with its back face up: Watertight Gondola.');
  });
});
