/**
 * Playing around what the opponent may hold, from what the computer may see only (CR 400.2, 402.3; cites from memory, unverified):
 *  - into a counterspell it has seen in the opponent's hand, which their untapped mana covers, it casts a lesser spell that counter can hit before its best
 *    one (CR 701.6a); not for a counterspell it has not seen, not when the counter can't hit the lesser spell, not when the opponent is tapped out;
 *  - a Settle the Wreckage it saw, once it has left the hand (cast, discarded), is no longer played around (CR 400.7);
 *  - changing only the opponent's hidden hand cards changes nothing it does.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { toDeclareAttackers } from '../../engine/test/m4/helpers';
import { AI_STOPS, chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });

const card = (name: string, cost: string, type: string, text: string, colors: string[]) => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, colors, oracle_text: text } as OracleCard);
const ESSENCE_SCATTER = card('Essence Scatter', '{1}{U}', 'Instant', 'Counter target creature spell.', ['U']);
const LAVA_SPIKE = card('Lava Spike', '{R}', 'Sorcery — Arcane', 'Lava Spike deals 3 damage to target player or planeswalker.', ['R']);
const SETTLE = card('Settle the Wreckage', '{2}{W}{W}', 'Instant', 'Exile all attacking creatures target player controls. That player may search their library for that many basic land cards, put those cards onto the battlefield tapped, then shuffle.', ['W']);

/** The computer (p2, Bob) acts; Alice (p1) only passes, never attacks or blocks; until the computer's first spell is cast. The log line of each cast. */
function botCasts(s0: GameState, n = 2): string[] {
  let s = s0 as S;
  for (let g = 0; g < 300 && s.pending && s.log.filter((e) => e.text.startsWith('Bob casts')).length < n && !(s.turn.activePlayer === 'p2' && s.turn.step === 'end'); g++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'hand-reading')); continue; }
    s = k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s.log.filter((e) => e.text.startsWith('Bob casts')).map((e) => e.text);
}

/** Alice holds `hand` with two untapped Islands (or tapped); Bob, on 10 Mountains, holds `bob` (Shivan Dragon and a lesser spell). */
function counterBoard(hand: string[], o: { known?: string; tapped?: boolean; mountains?: number; bob?: string[] } = {}): GameState {
  const s = scenario(['Island', 'Mountain', 'Counterspell', 'Shivan Dragon', 'Hill Giant'], {
    defs: [ESSENCE_SCATTER, LAVA_SPIKE],
    p1: { battlefield: [{ name: 'Island', tapped: o.tapped }, { name: 'Island', tapped: o.tapped }], hand },
    p2: { hand: o.bob ?? ['Shivan Dragon', 'Hill Giant'], battlefield: Array(o.mountains ?? 10).fill('Mountain') },
  });
  s.players[1]!.stops = { ...AI_STOPS };
  // a finished look (Peek, Thoughtseize, Duress): the card stays known to Bob while it stays in Alice's hand (CR 701.20e)
  if (o.known) for (const id of s.zones.hand['p1']!) if (s.defs[s.objects[id]!.defId]!.name === o.known) Object.assign(s.objects[id]!, { revealedTo: ['p2'], seenEarlier: ['p2'] });
  return s;
}

describe('the computer leads with a lesser spell into a counterspell it has seen', () => {
  it('known Counterspell, both spells payable: Hill Giant first, then Shivan Dragon', () => {
    expect(botCasts(counterBoard(['Counterspell', 'Island'], { known: 'Counterspell' }))).toEqual(['Bob casts Hill Giant.', 'Bob casts Shivan Dragon.']);
  });
  it('an unseen Counterspell is not played around: Shivan Dragon first, the same as with no counterspell at all', () => {
    expect(botCasts(counterBoard(['Counterspell', 'Island']))).toEqual(['Bob casts Shivan Dragon.', 'Bob casts Hill Giant.']);
    expect(botCasts(counterBoard(['Island', 'Island']))).toEqual(['Bob casts Shivan Dragon.', 'Bob casts Hill Giant.']);
  });
  it('no bait when the opponent is tapped out, when only one of the spells can be paid for, or when the known counter cannot hit the lesser spell', () => {
    expect(botCasts(counterBoard(['Counterspell', 'Island'], { known: 'Counterspell', tapped: true }))).toEqual(['Bob casts Shivan Dragon.', 'Bob casts Hill Giant.']);
    expect(botCasts(counterBoard(['Counterspell', 'Island'], { known: 'Counterspell', mountains: 7 }), 1)).toEqual(['Bob casts Shivan Dragon.']);
    // Essence Scatter counters only creature spells: a Lava Spike would not draw it out
    expect(botCasts(counterBoard(['Essence Scatter', 'Island'], { known: 'Essence Scatter', bob: ['Shivan Dragon', 'Lava Spike'] }))[0]).toBe('Bob casts Shivan Dragon.');
  });
});

describe('the computer forgets a seen card once it leaves the hand', () => {
  /** p1 (the computer) has three Grizzly Bears; p2 has four untapped Plains and a Plains in hand; Settle the Wreckage is in p2's hand (known) or graveyard. */
  const attacks = (settle: 'known' | 'hidden' | 'graveyard', other = 'Plains'): number => {
    let s = scenario(['Grizzly Bears', 'Plains', 'Island'], {
      defs: [SETTLE], p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] },
      p2: { battlefield: ['Plains', 'Plains', 'Plains', 'Plains'], hand: settle === 'graveyard' ? [other] : ['Settle the Wreckage', other], graveyard: settle === 'graveyard' ? ['Settle the Wreckage'] : [] },
    });
    if (settle === 'known') for (const id of s.zones.hand['p2']!) if (s.objects[id]!.defId === SETTLE.id) Object.assign(s.objects[id]!, { revealedTo: ['p1'], seenEarlier: ['p1'] });
    s = toDeclareAttackers(s);
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, 'hand-reading');
    if (a.type !== 'answer' || a.answer.kind !== 'declareAttackers') throw new Error('not a declaration');
    return a.answer.attacks.length;
  };
  it('a seen Settle in hand holds the team back; once it is in the graveyard, everything attacks again', () => {
    expect(attacks('known')).toBe(1);
    expect(attacks('graveyard')).toBe(3);
  });
  it('the hidden hand changes nothing: an unseen Settle the Wreckage or an unseen Island attack the same as a Plains', () => {
    expect(attacks('hidden')).toBe(3);
    expect(attacks('hidden', 'Island')).toBe(attacks('hidden', 'Plains'));
  });
});

describe('the computer\'s choices do not depend on the opponent\'s hidden hand', () => {
  it('every decision of the counterspell board is the same whatever Alice holds, unseen', () => {
    const trace = (hand: string[]): string => {
      let s = counterBoard(hand) as S;
      const out: string[] = [];
      for (let g = 0; g < 300 && s.pending && !(s.turn.activePlayer === 'p2' && s.turn.step === 'end'); g++) {
        const k = s.pending.kind;
        if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); const a = chooseAction(v, v.pending!, 'hand-reading'); out.push(JSON.stringify(a)); s = step(s, a); continue; }
        s = k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : step(s, { type: 'pass', player: 'p1' });
      }
      return out.join('\n');
    };
    const base = trace(['Counterspell', 'Island']);
    expect(base.length).toBeGreaterThan(0);
    expect(trace(['Island', 'Island'])).toBe(base);
    expect(trace(['Essence Scatter', 'Counterspell'])).toBe(base);
  });
});
