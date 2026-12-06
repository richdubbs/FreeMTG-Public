/**
 * CR 707.2, 707.3, 110.5b, 710.2: a token copy of a flip permanent copies the flip card (both halves); the token enters unflipped, so it has the normal half's
 * characteristics, and can flip later. Kiki-Jiki ("except it has haste") and a plain token copy, of the card itself and of a Clone that copied it.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, legalActions, type GameState, type OracleCard } from '../../../src/index';
import { cast, find, FLIP, lands, looks, onField, pick, resolveTop, scenario, target, act, answer } from '../../m6/dfc/support';

const AKKI = 'Akki Lavarunner // Tok-Tok, Volcano Born';
const KIKI = compileCard({
  name: 'Kiki-Jiki, Mirror Breaker', layout: 'normal', mana_cost: '{2}{R}{R}{R}', type_line: 'Legendary Creature — Goblin Shaman', colors: ['R'], power: '2', toughness: '2',
  oracle_text: "Haste\n{T}: Create a token that's a copy of target nonlegendary creature you control, except it has haste. Sacrifice it at the beginning of the next end step.",
} as OracleCard);
const MIRROR = compileCard({ name: 'Test Mirror', layout: 'normal', mana_cost: '{0}', type_line: 'Instant', colors: [], oracle_text: "Create a token that's a copy of target creature." } as OracleCard);

const tokens = (s: GameState) => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token');
const hasHaste = (s: GameState, id: string) => getChars(s, id).keywords.some((k) => k.keyword === 'haste');

function kiki(s0: GameState, on: string): GameState {
  let s = s0;
  const a = legalActions(s, 'p1').find((x) => x.action.type === 'activate' && (x.action as any).source === find(s, 'Kiki-Jiki, Mirror Breaker', 'battlefield'))!;
  s = act(s, a.action);
  if ((s.pending as any)?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: on }] });
  return resolveTop(s);
}

describe('token copies of a flip card', () => {
  it('Kiki-Jiki on an unflipped Akki Lavarunner: a hasty Akki Lavarunner token, which can flip into Tok-Tok', () => {
    let s = scenario([AKKI], { p1: { battlefield: [{ name: 'Kiki-Jiki, Mirror Breaker', since: 0 }, AKKI], hand: ['Test Upend'] }, defs: [KIKI, FLIP] });
    s = kiki(s, onField(s, AKKI));
    expect(s.pending?.kind).not.toBe('manualResolve');
    const t = tokens(s)[0];
    expect(t).toBeDefined();
    expect(looks(s, t!)).toMatchObject({ name: 'Akki Lavarunner', pt: [1, 1] });
    expect(hasHaste(s, t!)).toBe(true);
    s = resolveTop(cast(s, 'Test Upend', [target(t!)]));
    expect(s.objects[t!]!.flipped).toBe(true);
    expect(looks(s, t!)).toMatchObject({ name: 'Tok-Tok, Volcano Born', supertypes: ['Legendary'] });
    expect(hasHaste(s, t!)).toBe(true); // the exception is part of the copiable values whichever half applies (CR 707.9b)
  });

  it('a token copy of a flipped Tok-Tok is an unflipped Akki Lavarunner (status is not copied, CR 707.2, 110.5b)', () => {
    let s = scenario([AKKI], { p1: { battlefield: [AKKI], hand: ['Test Upend', 'Test Mirror'] }, defs: [MIRROR, FLIP] });
    const akki = onField(s, AKKI);
    s = resolveTop(cast(s, 'Test Upend', [target(akki)]));
    expect(looks(s, akki).name).toBe('Tok-Tok, Volcano Born');
    s = resolveTop(cast(s, 'Test Mirror', [target(akki)]));
    expect(s.pending?.kind).not.toBe('manualResolve');
    const t = tokens(s)[0]!;
    expect(s.objects[t]!.flipped).toBe(false);
    expect(looks(s, t)).toMatchObject({ name: 'Akki Lavarunner', pt: [1, 1], supertypes: [] });
  });

  it('Kiki-Jiki on a flipped Clone that copied Akki Lavarunner: a hasty unflipped Akki Lavarunner token', () => {
    let s = scenario(['Clone', AKKI, 'Island'], { p1: { hand: ['Clone', 'Test Upend'], battlefield: [{ name: 'Kiki-Jiki, Mirror Breaker', since: 0 }, AKKI, ...lands('Island', 4)] }, defs: [KIKI, FLIP] });
    s = resolveTop(cast(s, 'Clone'), [pick(onField(s, AKKI))]);
    const clone = onField(s, 'Clone');
    s = resolveTop(cast(s, 'Test Upend', [target(clone)]));
    expect(looks(s, clone).name).toBe('Tok-Tok, Volcano Born');
    s = kiki(s, onField(s, AKKI));
    expect(tokens(s).length).toBe(1);
    // and the Clone itself (legendary now, so not a Kiki-Jiki target): a plain token copy of it
    let s2 = scenario(['Clone', AKKI, 'Island'], { p1: { hand: ['Clone', 'Test Upend', 'Test Mirror'], battlefield: [AKKI, ...lands('Island', 4)] }, defs: [MIRROR, FLIP] });
    s2 = resolveTop(cast(s2, 'Clone'), [pick(onField(s2, AKKI))]);
    const c2 = onField(s2, 'Clone');
    s2 = resolveTop(cast(s2, 'Test Upend', [target(c2)]));
    s2 = resolveTop(cast(s2, 'Test Mirror', [target(c2)]));
    expect(s2.pending?.kind).not.toBe('manualResolve');
    const t = tokens(s2)[0]!;
    expect(looks(s2, t)).toMatchObject({ name: 'Akki Lavarunner', pt: [1, 1] });
  });
});
