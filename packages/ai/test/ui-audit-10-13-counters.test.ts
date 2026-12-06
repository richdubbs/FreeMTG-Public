/**
 * UI audit 10-13: counters of several kinds on the same permanents, played live. The computer's X for "remove up to X counters from target permanent"
 * (Hex Parasite, CR 107.3a, 122.1): no larger than the counters there are, so it keeps its mana and pays {B/P} with mana, not life (CR 107.4f).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

/** p1 = the computer, every decision of p2 that is not priority too; p2 passes priority and never blocks. */
function computerTurns(s: GameState, last: number): GameState {
  for (let n = 0; n < 300 && !s.result && s.turn.number <= last; n++) {
    const d = s.pending!; const v = viewFor(s, d.player);
    s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player }).state;
  }
  return s;
}
const card = (o: Partial<OracleCard>) => compileCard({ layout: 'normal', colors: [], ...o } as OracleCard);
const DEFS = [
  card({ name: 'Hex Parasite', mana_cost: '{1}', type_line: 'Artifact Creature — Phyrexian Insect', power: '1', toughness: '1', oracle_text: '{X}{B/P}: Remove up to X counters from target permanent. For each counter removed this way, this creature gets +1/+0 until end of turn. ({B/P} can be paid with either {B} or 2 life.)' }),
  card({ name: 'Arcbound Worker', mana_cost: '{1}', type_line: 'Artifact Creature — Construct', power: '0', toughness: '0', oracle_text: 'Modular 1 (This creature enters with a +1/+1 counter on it. When it dies, you may put its +1/+1 counters on target artifact creature.)' }),
];
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('10-13: Hex Parasite X', () => {
  it('removes the one +1/+1 counter of an Arcbound Worker with X = 1, paying {B} with mana', () => {
    let s = scenario(['Swamp'], { defs: DEFS, p1: { battlefield: ['Hex Parasite', ...Array(6).fill('Swamp')] }, p2: { battlefield: [{ name: 'Arcbound Worker', counters: { '+1/+1': 1 } }] } });
    s = computerTurns(s, 1);
    const act = s.log.map((l) => l.text).find((t) => /activates Hex Parasite/.test(t));
    expect(act).toMatch(/\(X = 1\)/);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Arcbound Worker')).toBe(false);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
});

describe("10-13: Urabrask's Forge", () => {
  it('attacks with the 1/1 Horror token that is sacrificed at the end step anyway, into bigger untapped blockers', () => {
    const FORGE = card({ name: "Urabrask's Forge", mana_cost: '{2}{R}', type_line: 'Artifact', oracle_text: 'At the beginning of combat on your turn, put an oil counter on this artifact, then create an X/1 red Phyrexian Horror creature token with trample and haste, where X is the number of oil counters on this artifact. Sacrifice that token at the beginning of the next end step.' });
    let s = scenario(['Mountain', 'Kitchen Finks', 'Grizzly Bears'], { defs: [FORGE], p1: { battlefield: ["Urabrask's Forge", 'Mountain'] }, p2: { battlefield: ['Kitchen Finks', 'Kitchen Finks', 'Grizzly Bears'] } });
    s = computerTurns(s, 1);
    if (process.env.DBG) console.log(s.log.map((l) => l.text).slice(-25).join('\n'));
    expect(s.log.map((l) => l.text).some((t) => /attacks with Phyrexian Horror/.test(t))).toBe(true);
  });
});
