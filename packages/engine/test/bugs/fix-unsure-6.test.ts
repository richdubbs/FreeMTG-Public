/**
 * The wording of two optional or copy choices: "you may tap or untap" logs no failure for the half that can't be done (CR 608.2d, 701.26a), and the question
 * for the new targets of a copy says how many it takes when the original's number of targets was variable (CR 707.10c).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type TargetChoice } from '../../src/index';
import { act, answer, find, passBoth, scenario } from '../m3/scenario';

function spell(name: string, text: string, type = 'Instant'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [] } as OracleCard);
}
const manual = (d: CardDef): boolean => JSON.stringify(d.faces).includes('"op":"manual"') || d.automation.level === 'manual';

function cast(s0: GameState, name: string, targets: TargetChoice[] = []): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  while (s.pending && s.pending.kind !== 'priority') {
    if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets });
    else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else break;
  }
  return s;
}

describe('CR 608.2d, 701.26a: "you may tap or untap target permanent" on a tapped permanent', () => {
  const TOGGLE = spell('Test Toggle', 'You may tap or untap target creature.');
  it('asks only about untapping and logs no "can\'t do it" for the tap half', () => {
    expect(manual(TOGGLE)).toBe(false);
    const s0 = scenario(['Grizzly Bears'], { p1: { hand: ['Test Toggle'] }, p2: { battlefield: [{ name: 'Grizzly Bears', tapped: true }] }, defs: [TOGGLE] });
    const bears = find(s0, 'Grizzly Bears', 'battlefield', 'p2');
    const s1 = passBoth(cast(s0, 'Test Toggle', [{ kind: 'object', id: bears }]));
    expect(s1.pending?.kind).toBe('yesNo');
    expect(s1.pending?.kind === 'yesNo' ? s1.pending.prompt : '').toMatch(/untap/);
    const s = answer(s1, { kind: 'yesNo', yes: true });
    expect(s.objects[bears]!.tapped).toBe(false);
    expect(s.log.some((e) => /can't do it, so doesn't/.test(e.text))).toBe(false);
  });
  it('an untapped permanent, "no" to tapping: untapping can\'t change it, so nothing more is asked or logged', () => {
    const s0 = scenario(['Grizzly Bears'], { p1: { hand: ['Test Toggle'] }, p2: { battlefield: [{ name: 'Grizzly Bears', tapped: false }] }, defs: [TOGGLE] });
    const bears = find(s0, 'Grizzly Bears', 'battlefield', 'p2');
    const s1 = passBoth(cast(s0, 'Test Toggle', [{ kind: 'object', id: bears }]));
    expect(s1.pending?.kind === 'yesNo' ? s1.pending.prompt : '').toMatch(/\btap\b/);
    const s = answer(s1, { kind: 'yesNo', yes: false });
    expect(s.pending?.kind).toBe('priority');
    expect(s.objects[bears]!.tapped).toBe(false);
    expect(s.log.some((e) => /can't do it, so doesn't/.test(e.text))).toBe(false);
  });
});

describe('CR 707.10c: the question for a copy\'s new targets says how many', () => {
  const SPARKS = spell('Test Sparks', 'Test Sparks deals 1 damage to each of up to three targets.');
  const TWIN = spell('Test Twin', 'Copy target instant or sorcery spell. You may choose new targets for the copy.');
  it('a spell with "up to three targets" cast with two: the copy takes two, and the question says so', () => {
    expect(manual(SPARKS)).toBe(false);
    expect(manual(TWIN)).toBe(false);
    const s0 = scenario([], { p1: { hand: ['Test Sparks', 'Test Twin'] }, defs: [SPARKS, TWIN] });
    let s = cast(s0, 'Test Sparks', [{ kind: 'player', id: 'p1' }, { kind: 'player', id: 'p2' }]);
    const sparks = s.zones.stack[s.zones.stack.length - 1]!;
    s = cast(s, 'Test Twin', [{ kind: 'object', id: sparks }]);
    s = passBoth(s);
    while (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    expect(s.pending?.kind).toBe('chooseTargets');
    const p = s.pending?.kind === 'chooseTargets' ? s.pending : undefined;
    expect(p?.min).toBe(2);
    expect(p?.max).toBe(2);
    expect(p?.prompt).toMatch(/: 2 targets, as many as the original\. Now it targets Alice, Bob\.$/);
  });
  it('a spell with one fixed target: the question is unchanged', () => {
    const SHOCK = spell('Test Shock', 'Test Shock deals 2 damage to any target.');
    const s0 = scenario([], { p1: { hand: ['Test Shock', 'Test Twin'] }, defs: [SHOCK, TWIN] });
    let s = cast(s0, 'Test Shock', [{ kind: 'player', id: 'p2' }]);
    const shock = s.zones.stack[s.zones.stack.length - 1]!;
    s = passBoth(cast(s, 'Test Twin', [{ kind: 'object', id: shock }]));
    while (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    expect(s.pending?.kind === 'chooseTargets' ? s.pending.prompt : '').toBe('Choose the targets of the copy (any target). Now it targets Bob.');
  });
});
