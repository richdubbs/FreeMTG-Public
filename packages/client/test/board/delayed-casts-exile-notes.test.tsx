/**
 * Cards waiting in exile to be cast later say how and when (board/lasting.ts, cards/objectStatus.ts#exileStatusLines):
 * - a rebound spell (CR 702.88a) may be cast free at the beginning of its caster's NEXT UPKEEP OF THEIR OWN, not whichever upkeep comes next;
 * - a suspended card (CR 702.62a-b), also one that only an effect made suspended (Delay: "If it doesn't have suspend, it gains suspend"), says it is suspended.
 * Driven with the real engine from the real Oracle text.
 */
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { lastingMarkers } from '../../src/board/lasting';
import { exileStatusLines } from '../../src/cards/objectStatus';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, cost: string, type: string, text: string, colors: string[]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, keywords: [] } as unknown as OracleCard);
}
const DEFS = [
  card('Staggershock', '{2}{R}', 'Instant', 'Staggershock deals 2 damage to any target.\nRebound (If you cast this spell from your hand, exile it as it resolves. At the beginning of your next upkeep, you may cast this card from exile without paying its mana cost.)', ['R']),
  card('Time Warp', '{3}{U}{U}', 'Sorcery', 'Target player takes an extra turn after this one.', ['U']),
  card('Delay', '{1}{U}', 'Instant', "Counter target spell. If the spell is countered this way, exile it with three time counters on it instead of putting it into its owner's graveyard. If it doesn't have suspend, it gains suspend. (At the beginning of its owner's upkeep, remove a time counter. When the last is removed, they may cast it without paying its mana cost. If it's a creature, it has haste.)", ['U']),
];

/** Answer what comes up (targets: the given ones; costs: auto) until someone has priority. */
function drive(s0: GameState, targets: { kind: 'object' | 'player'; id: string }[]): GameState {
  let s = s0;
  for (let i = 0; i < 12 && s.pending && s.pending.kind !== 'priority'; i++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets } as DecisionAnswer);
    else break;
  }
  return s;
}

describe('cards cast later, as the exile pile shows them', () => {
  it('rebound: "May be cast without paying its mana cost at the beginning of your next upkeep", and the caster named for the other player', () => {
    let s = scenario(['Mountain'], { defs: DEFS, p1: { battlefield: ['Mountain', 'Mountain', 'Mountain'], hand: ['Staggershock'] } } as Parameters<typeof scenario>[1]);
    s = act(s, legal(s, 'p1').find((x) => /Staggershock/.test(x.label))!.action);
    s = drive(s, [{ kind: 'player', id: 'p2' }]);
    for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = pass(s);
    const card = find(s, 'Staggershock', 'exile', 'p1');
    const mine = viewFor(s, 'p1');
    const theirs = viewFor(s, 'p2');
    expect(lastingMarkers(mine, mine.objects[card]!).map((m) => m.text)).toContain('May be cast without paying its mana cost at the beginning of your next upkeep (Staggershock)');
    expect(lastingMarkers(theirs, theirs.objects[card]!).map((m) => m.text)).toContain(`May be cast without paying its mana cost at the beginning of ${s.players[0]!.name}'s next upkeep (Staggershock)`);
  });

  it('Delay on a sorcery: the countered card is suspended with three time counters, and the exile pile says so to both players', () => {
    let s = scenario(['Island'], {
      defs: DEFS,
      p1: { battlefield: ['Island', 'Island', 'Island', 'Island', 'Island'], hand: ['Time Warp'] },
      p2: { battlefield: ['Island', 'Island'], hand: ['Delay'] },
    } as Parameters<typeof scenario>[1]);
    s = act(s, legal(s, 'p1').find((x) => /Time Warp/.test(x.label))!.action);
    s = drive(s, [{ kind: 'player', id: 'p1' }]);
    s = pass(s); // p1 passes, p2 gets priority with Time Warp on the stack
    const spell = s.zones.stack[0]!;
    s = act(s, legal(s, 'p2').find((x) => /Delay/.test(x.label))!.action);
    s = drive(s, [{ kind: 'object', id: spell }]);
    for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = pass(s);
    const card = find(s, 'Time Warp', 'exile', 'p1');
    expect(s.objects[card]!.counters['time']).toBe(3);
    const mine = viewFor(s, 'p1');
    const theirs = viewFor(s, 'p2');
    expect(exileStatusLines(mine, mine.objects[card]!).map((l) => l.text)).toContain('Suspended: a time counter comes off at the beginning of your upkeep; when the last is removed, you may cast it without paying its mana cost');
    expect(exileStatusLines(theirs, theirs.objects[card]!).map((l) => l.text)).toContain(`Suspended: a time counter comes off at the beginning of ${s.players[0]!.name}'s upkeep; when the last is removed, ${s.players[0]!.name} may cast it without paying its mana cost`);
  });
});
