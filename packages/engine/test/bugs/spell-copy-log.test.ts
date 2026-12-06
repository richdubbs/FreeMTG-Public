/**
 * The log names a copy of a spell as a copy where it resolves or fizzles (CR 707.10, 608.2, 608.2b): Grapeshot's storm copies ("The copy of Grapeshot
 * resolves.") read apart from Grapeshot itself, and a Twincast copy whose target is gone ("The copy of Lightning Bolt fizzles: ...") apart from the Bolt.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type TargetChoice } from '../../src/index';
import { act, answer, find, passBoth, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
function cast(s0: GameState, name: string, targets: TargetChoice[] = []): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  while (s.pending && s.pending.kind !== 'priority') {
    if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets });
    else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else break;
  }
  return s;
}
const GRAPESHOT = card('Grapeshot', 'Sorcery', 'Grapeshot deals 1 damage to any target.\nStorm');
const BOLT = card('Lightning Bolt', 'Instant', 'Lightning Bolt deals 3 damage to any target.');
const TWINCAST = card('Twincast', 'Instant', 'Copy target instant or sorcery spell. You may choose new targets for the copy.');
const OPT = card('Opt', 'Instant', 'Draw a card.');
const BEARS = card('Grizzly Bears', 'Creature — Bear', '', ['2', '2']);
const DEFS = [GRAPESHOT, BOLT, TWINCAST, OPT, BEARS];
const lines = (s: GameState, from: number): string[] => s.log.slice(from).map((l) => l.text).filter((t) => /resolves[.:]|fizzles/.test(t) && !/^The ability/.test(t));

describe('CR 707.10: the log tells a copy of a spell from the spell', () => {
  it('Grapeshot cast third: two copies resolve as "The copy of Grapeshot", then Grapeshot', () => {
    let s = scenario([], { p1: { hand: ['Opt', 'Opt', 'Grapeshot'], library: Array(3).fill('Opt') }, defs: DEFS });
    s = passBoth(cast(s, 'Opt'));
    s = passBoth(cast(s, 'Opt'));
    s = passBoth(cast(s, 'Grapeshot', [{ kind: 'player', id: 'p2' }]));
    while (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    const from = s.log.length;
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = passBoth(s);
    // a copy says it resolves in its effect line; Grapeshot's own line names it and needs no resolves line
    expect(lines(s, from)).toEqual(['The copy of Grapeshot resolves.', 'The copy of Grapeshot resolves.']);
    expect(s.log.slice(from).map((l) => l.text)).toContain('Grapeshot deals 1 damage to Bob.');
    expect(s.log.slice(from).map((l) => l.text)).not.toContain('Grapeshot resolves.');
    expect(s.players.find((p) => p.id === 'p2')?.life).toBe(17);
  });
  it('Twincast on Lightning Bolt, the Bears killed in response: the copy and the Bolt each fizzle, named apart', () => {
    const s0 = scenario([], { p1: { hand: ['Lightning Bolt', 'Twincast', 'Lightning Bolt'] }, p2: { battlefield: ['Grizzly Bears'] }, defs: DEFS });
    const bears = find(s0, 'Grizzly Bears', 'battlefield', 'p2');
    let s = cast(s0, 'Lightning Bolt', [{ kind: 'object', id: bears }]);
    const bolt = s.zones.stack[s.zones.stack.length - 1]!;
    s = passBoth(cast(s, 'Twincast', [{ kind: 'object', id: bolt }]));
    s = answer(s, { kind: 'yesNo', yes: false });
    const from = s.log.length;
    s = cast(s, 'Lightning Bolt', [{ kind: 'object', id: bears }]);
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = passBoth(s);
    expect(s.log.slice(from).map((l) => l.text)).toContain('Lightning Bolt deals 3 damage to Grizzly Bears.'); // the Bolt cast in response: its line names it
    expect(lines(s, from)).toEqual([
      'The copy of Lightning Bolt fizzles: all of its targets are illegal: Grizzly Bears left the battlefield.',
      'Lightning Bolt fizzles: all of its targets are illegal: Grizzly Bears left the battlefield.',
    ]);
  });
});
