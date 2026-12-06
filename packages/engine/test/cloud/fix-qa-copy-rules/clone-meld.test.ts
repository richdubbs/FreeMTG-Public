/**
 * CR 701.42a-c, 713.1a: a Clone that copied Graf Rats has its meld ability; with a Midnight Scavengers it exiles both, but the Clone is not a meld card, so
 * they can't be melded and stay in exile. No by-hand step.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, legalActions, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, scenario } from '../../m5/helpers';
import { cast, resolveTop } from '../../m5/cr-examples/helpers';
import { passUntil } from '../../m4/helpers';

const RATS = 'Graf Rats';
const SCAVENGERS = 'Midnight Scavengers';
const HOST = 'Chittering Host';

describe('a Clone of Graf Rats and a Midnight Scavengers', () => {
  it('the meld trigger exiles both; they stay in exile (CR 701.42b-c)', () => {
    // the Graf Rats copied is the opponent's (its own trigger is only on its controller's turn)
    let s: GameState = scenario(['Clone', RATS, SCAVENGERS, HOST, 'Island'], { p1: { hand: ['Clone'], battlefield: [SCAVENGERS, 'Island', 'Island', 'Island', 'Island'] }, p2: { battlefield: [RATS] } });
    s = resolveTop(cast(s, 'Clone'), [{ kind: 'chooseObjects', ids: [find(s, RATS, 'battlefield', 'p2')] }]);
    const clone = find(s, 'Clone', 'battlefield');
    expect(getChars(s, clone).name).toBe(RATS);
    s = passUntil(s, (x) => x.zones.stack.length > 0, 'the copied Graf Rats trigger');
    s = resolveTop(s);
    expect(s.pending?.kind).not.toBe('manualResolve');
    expect(s.zones.battlefield).not.toContain(clone);
    expect(s.zones.battlefield.some((id) => getChars(s, id).name === SCAVENGERS)).toBe(false);
    expect(s.zones.exile.map((id) => s.objects[id]!.defId).sort()).toEqual(['Clone', SCAVENGERS].sort());
  });

  it('a hasty Kiki-Jiki token of Graf Rats (a copy with an exception) also exiles both; the token can\'t be melded (CR 701.42b-c)', () => {
    const KIKI = compileCard({
      name: 'Kiki-Jiki, Mirror Breaker', layout: 'normal', mana_cost: '{2}{R}{R}{R}', type_line: 'Legendary Creature — Goblin Shaman', colors: ['R'], power: '2', toughness: '2',
      oracle_text: "Haste\n{T}: Create a token that's a copy of target nonlegendary creature you control, except it has haste. Sacrifice it at the beginning of the next end step.",
    } as OracleCard);
    // a Graf Rats p1 controls but doesn't own: its own trigger's "if you both own and control" fails; the token is p1's own
    let s: GameState = scenario([RATS, SCAVENGERS, HOST], { defs: [KIKI], p1: { battlefield: [{ name: 'Kiki-Jiki, Mirror Breaker', since: 0 }, SCAVENGERS, RATS] } });
    const rats = find(s, RATS, 'battlefield');
    s = { ...s, objects: { ...s.objects, [rats]: { ...s.objects[rats]!, owner: 'p2' } } } as GameState;
    const a = legalActions(s, 'p1').find((x) => x.action.type === 'activate' && (x.action as any).source === find(s, 'Kiki-Jiki, Mirror Breaker', 'battlefield'))!;
    s = act(s, a.action);
    if ((s.pending as any)?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: rats }] });
    s = resolveTop(s);
    const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
    expect(getChars(s, token).name).toBe(RATS);
    s = passUntil(s, (x) => x.zones.stack.length > 0, 'the token\'s Graf Rats trigger');
    s = resolveTop(s);
    expect(s.pending?.kind).not.toBe('manualResolve');
    expect(s.zones.battlefield).not.toContain(token);
    expect(s.zones.battlefield.some((id) => getChars(s, id).name === SCAVENGERS)).toBe(false);
    expect(s.zones.exile.map((id) => s.objects[id]!.defId)).toEqual([SCAVENGERS]); // the token ceased to exist in exile (CR 111.7)
  });
});
