/**
 * The bot's tap effects:
 *  - "{1}, {T}: Tap target artifact, creature, or land" (Icy Manipulator) taps the opponent's attacker in the opponent's upkeep, so it can't attack that
 *    turn (CR 302.6, 508.1a); not when the bot's own untapped creature blocks it, kills it and survives;
 *  - a tap whose target doesn't untap during its controller's next untap step (Frost Breath, CR 502.3) is cast at the opponent's end step on the
 *    attackers that are still tapped, not during their attack, when tapping an attacker does nothing (CR 506.4);
 *  - a creature with "{T}: Tap target creature" (Gideon's Lawkeeper) stays home rather than attack for less than the opponent's biggest attacker hits for.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { act, scenario, type Zones } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

interface Play { turn: number; step: string; what: string; card: string }

/** p2 is the bot, p1 attacks with everything it can (or not at all) and passes; the bot's casts, activations and attacks through turn `last`. */
function play(cards: string[], p1: Zones, p2: Zones, p1Attacks: boolean, last = 3): { s: GameState; plays: Play[] } {
  let s = scenario(cards, { stops: AI_STOPS, p1, p2 });
  const plays: Play[] = [];
  const name = (id: string): string => s.defs[s.objects[id]?.defId ?? '']?.name ?? id;
  for (let guard = 0; guard < 400 && !s.result && s.pending && s.turn.number <= last; guard++) {
    const p = s.pending;
    if (p.player === 'p1' && p.kind === 'declareAttackers') {
      s = act(s, { type: 'answer', player: 'p1', decisionId: p.id, answer: { kind: 'declareAttackers', attacks: p1Attacks ? p.candidates.map((c) => ({ attacker: c.id, defender: 'p2' })) : [] } });
      continue;
    }
    if (p.player === 'p1' && p.kind === 'priority') { s = act(s, { type: 'pass', player: 'p1' }); continue; }
    const v = viewFor(s, p.player);
    const a = chooseAction(v, v.pending!, 'tappers');
    if (p.player === 'p2') {
      if (a.type === 'cast') plays.push({ turn: s.turn.number, step: s.turn.step, what: 'cast', card: name(a.card) });
      if (a.type === 'activate') plays.push({ turn: s.turn.number, step: s.turn.step, what: 'activate', card: name(a.source) });
      if (a.type === 'answer' && a.answer.kind === 'declareAttackers') for (const x of a.answer.attacks) plays.push({ turn: s.turn.number, step: s.turn.step, what: 'attack', card: name(x.attacker) });
    }
    s = act(s, a);
  }
  return { s, plays };
}
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const plains = (n: number): string[] => Array(n).fill('Plains') as string[];

describe('the bot taps the opponent\'s attacker before it can attack', () => {
  it('Icy Manipulator against a Hill Giant and no blocker: taps it in the opponent\'s upkeep of turn 3', () => {
    const { s, plays } = play(['Icy Manipulator', 'Hill Giant'], { battlefield: ['Hill Giant'] }, { battlefield: ['Icy Manipulator', ...plains(3)] }, true);
    expect(plays).toContainEqual({ turn: 3, step: 'upkeep', what: 'activate', card: 'Icy Manipulator' });
    expect(lifeOf(s, 'p2')).toBe(17); // only the turn-1 attack, before the bot had a chance
  });

  it('Icy Manipulator when the bot\'s Craw Wurm blocks the Hill Giant for free: not used in the upkeep', () => {
    const { plays } = play(['Icy Manipulator', 'Hill Giant', 'Craw Wurm'], { battlefield: ['Hill Giant'] }, { battlefield: ['Icy Manipulator', 'Craw Wurm', ...plains(3)] }, true);
    expect(plays.filter((x) => x.step === 'upkeep')).toEqual([]);
  });
});

describe('Frost Breath keeps tapped attackers tapped', () => {
  it('two Hill Giants attack: Frost Breath at the opponent\'s end step on them, not in the attack, and they can\'t attack on turn 3', () => {
    const { s, plays } = play(['Frost Breath', 'Hill Giant', 'Island'], { battlefield: ['Hill Giant', 'Hill Giant'] }, { hand: ['Frost Breath'], battlefield: Array(3).fill('Island') as string[] }, true);
    expect(plays).toContainEqual({ turn: 1, step: 'end', what: 'cast', card: 'Frost Breath' });
    expect(plays.filter((x) => x.step === 'declareAttackers' && x.what === 'cast')).toEqual([]);
    expect(lifeOf(s, 'p2')).toBe(14);
  });
});

describe('a tapper creature stays home against a bigger attacker', () => {
  it('Gideon\'s Lawkeeper against a Colossal Dreadmaw: no attack, it taps the Dreadmaw in the opponent\'s upkeep', () => {
    const { s, plays } = play(['Gideon\'s Lawkeeper', 'Colossal Dreadmaw'], { battlefield: ['Colossal Dreadmaw'] }, { battlefield: ['Gideon\'s Lawkeeper', ...plains(2)] }, true);
    expect(plays.filter((x) => x.what === 'attack')).toEqual([]);
    expect(plays).toContainEqual({ turn: 3, step: 'upkeep', what: 'activate', card: 'Gideon\'s Lawkeeper' });
    expect(lifeOf(s, 'p2')).toBe(14);
  });

  it('Gideon\'s Lawkeeper with no opposing creature: it still attacks', () => {
    const { plays } = play(['Gideon\'s Lawkeeper'], {}, { battlefield: ['Gideon\'s Lawkeeper', ...plains(2)] }, false);
    expect(plays).toContainEqual({ turn: 2, step: 'declareAttackers', what: 'attack', card: 'Gideon\'s Lawkeeper' });
  });
});
