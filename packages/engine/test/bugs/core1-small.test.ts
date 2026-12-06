import { describe, expect, it } from 'vitest';
import { applyAction, createGame, eventsFor, legalActions, type GameState } from '../../src/index';
import { compiledDefs } from '../fixtures';
import { act, answer, castAuto, find, pass, scenario } from '../m3/scenario';
import { tweak, declareAttackers, declareBlockers, passUntil, toDeclareAttackers } from '../m4/helpers';
import { concede, mpScenario, resolveStack } from '../m12/rules/helpers';

describe('a phased-out creature is not a recipient of divided combat damage (CR 702.26b)', () => {
  it('Butcher Orgg: the phased-out Serra Angel is not offered', () => {
    const s0 = scenario(['Butcher Orgg', 'Serra Angel', 'Grizzly Bears'], { p1: { battlefield: ['Butcher Orgg'] }, p2: { battlefield: ['Serra Angel', 'Grizzly Bears'] } });
    const angel = find(s0, 'Serra Angel', 'battlefield', 'p2');
    const bears = find(s0, 'Grizzly Bears', 'battlefield', 'p2');
    let s = tweak(s0, (t) => { t.objects[angel]!.phasedOut = true; });
    s = declareAttackers(toDeclareAttackers(s), [[find(s, 'Butcher Orgg', 'battlefield', 'p1')]]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'blockers');
    s = declareBlockers(s, []);
    s = passUntil(s, (x) => x.pending?.kind === 'yesNo', 'divide');
    s = answer(s, { kind: 'yesNo', yes: true });
    const ids = (s.pending as unknown as { recipients: { id: string }[] }).recipients.map((r) => r.id);
    expect(ids).toContain(bears);
    expect(ids).not.toContain(angel);
  });
});

describe('the action menu names the card instead of "~"', () => {
  it("Chandra, Hope's Beacon's loyalty abilities", () => {
    const s = scenario(["Chandra, Hope's Beacon"], { p1: { battlefield: [{ name: "Chandra, Hope's Beacon", counters: { loyalty: 5 } }] }, p2: {} });
    const labels = legalActions(s, 'p1').filter((a) => a.kind === 'activate').map((a) => a.label);
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.some((l) => l.includes('~'))).toBe(false);
    expect(labels.some((l) => /: -X: Chandra, Hope's Beacon deals X damage/.test(l))).toBe(true);
  });
});

describe('the action menu names the object that grants an ability instead of its mark', () => {
  it('Shuriken on Grizzly Bears: "Unattach Shuriken: Shuriken deals 2 damage"', () => {
    let s = scenario(['Shuriken', 'Grizzly Bears', 'Hill Giant'], { p1: { battlefield: ['Shuriken', 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] } });
    const shuriken = find(s, 'Shuriken', 'battlefield');
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s = tweak(s, (t) => { t.objects[shuriken]!.attachedTo = bears; });
    const label = legalActions(s, 'p1').map((a) => a.label).find((l) => /^Grizzly Bears: \{T\}/.test(l));
    expect(label).toBeDefined();
    expect(label).not.toMatch(/¤|  /);
    expect(label).toMatch(/Unattach Shuriken: Shuriken deals 2 damage/);
  });
  it("Heliod's Punishment on Hill Giant: the task counter ability names Heliod's Punishment", () => {
    let s = scenario(["Heliod's Punishment", 'Hill Giant', 'Plains'], { p1: { hand: ["Heliod's Punishment"], battlefield: ['Hill Giant', 'Plains', 'Plains', 'Plains', 'Plains'] } });
    const giant = find(s, 'Hill Giant', 'battlefield');
    s = castAuto(s, "Heliod's Punishment", { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: giant }] }] });
    s = pass(pass(s));
    expect(s.objects[find(s, "Heliod's Punishment", 'battlefield')]!.attachedTo).toBe(giant);
    const label = legalActions(s, 'p1').map((a) => a.label).find((l) => /task counter/.test(l));
    expect(label).toBeDefined();
    expect(label).not.toMatch(/¤|  /);
    expect(label).toMatch(/from Heliod's Punishment/);
  });
});

describe('createGame refuses a starting life or hand size it cannot play', () => {
  const mk = (options: object) => createGame({ seed: 'x', players: [0, 1].map((i) => ({ name: 'P' + i, deck: Array(40).fill('Plains') })), defs: compiledDefs(['Plains']), options } as never);
  it('life: NaN, Infinity, negative, zero, fractional and huge values are refused; ordinary values start', () => {
    for (const startingLife of [NaN, Infinity, -Infinity, -5, 0, 1.5, 2 ** 53, 1e300]) expect(() => mk({ startingLife }), String(startingLife)).toThrow(/starting life/);
    for (const startingLife of [1, 20, 40, 999]) expect(() => mk({ startingLife })).not.toThrow();
  });
  it('hand size: NaN, negative, fractional and huge values are refused; 0 to 7 start', () => {
    for (const startingHandSize of [NaN, Infinity, -1, 1.5, 1e6, 1e9]) expect(() => mk({ startingHandSize }), String(startingHandSize)).toThrow(/hand size/);
    for (const startingHandSize of [0, 1, 7]) expect(() => mk({ startingHandSize })).not.toThrow();
  });
});

describe('events do not tell another player which library position a hidden card came from (CR 400.2, 401.2)', () => {
  it("a card put from Alice's library into her hand: Bob's event carries no old id", () => {
    let s = scenario(['Increasing Ambition', 'Swamp', 'Grizzly Bears', 'Forest'], {
      p1: { hand: ['Increasing Ambition'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'], library: ['Grizzly Bears', 'Forest', 'Forest'] }, p2: {} });
    s = castAuto(s, 'Increasing Ambition');
    s = pass(pass(s));
    expect(s.pending?.kind).toBe('chooseObjects');
    const d = s.pending as unknown as { id: string; options: string[] };
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseObjects', ids: [d.options[0]!] } });
    const moves = eventsFor(r.state, r.events, 'p2', { before: s }).filter((e) => e.type === 'zoneChanged' && e.from === 'library');
    expect(moves.length).toBeGreaterThan(0);
    for (const m of moves) expect(d.options).not.toContain((m as { oldId: string }).oldId);
    const own = eventsFor(r.state, r.events, 'p1', { before: s }).filter((e) => e.type === 'zoneChanged' && e.from === 'library' && e.to === 'hand');
    expect((own[0] as { oldId: string }).oldId).toBe(d.options[0]);
  });
});

describe("Karn Liberated's restart: the mulligan is asked with the new game's state (CR 728.1, 103.5)", () => {
  it('the hand asked about is the new seven cards', () => {
    let s = scenario(['Karn Liberated', 'Grizzly Bears', 'Lightning Bolt', 'Serra Angel'], {
      p1: { battlefield: [{ name: 'Karn Liberated', counters: { loyalty: 14 } }, 'Grizzly Bears'], hand: ['Lightning Bolt'] }, p2: { battlefield: ['Serra Angel'] } });
    s = tweak(s, (t) => { (t.options as { skipMulligans?: boolean }).skipMulligans = false; });
    const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && /-14/.test(x.label))!;
    s = act(s, a.action);
    for (let i = 0; i < 10 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.pending?.kind).toBe('mulligan');
    expect(s.zones.hand.p1!.length).toBe(7);
    expect(s.zones.battlefield.length).toBe(0);
    expect(s.suspended).not.toBeNull();
    // answering goes on as before
    const after = answer(s, { kind: 'mulligan', keep: true } as never);
    expect(after.pending?.kind).toBe('mulligan');
  });
});

describe('a phased-out stolen creature returns to its owner when the thief leaves the game (CR 800.4a, 702.26)', () => {
  const tgt = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id }] });
  const activate = (s: GameState, source: string, re: RegExp): GameState =>
    act(s, legalActions(s, s.pending!.player).find((a) => a.kind === 'activate' && a.object === source && re.test(a.label))!.action);
  const payAll = (s: GameState): GameState => { let t = s; while (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true }); return t; };
  it('Act of Treason, then Haystack, then the thief concedes: the Angel stays on the battlefield, phased out, under its owner', () => {
    const lands = ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'];
    let s = mpScenario({ players: 3, cards: ['Act of Treason', 'Haystack', 'Serra Angel', 'Mountain'],
      zones: { p1: { hand: ['Act of Treason'], battlefield: ['Haystack', ...lands] }, p3: { battlefield: ['Serra Angel'] } } });
    const angel = find(s, 'Serra Angel', 'battlefield');
    s = resolveStack(payAll(answer(castAuto(s, 'Act of Treason'), tgt(angel))));
    expect(s.objects[angel]!.controller).toBe('p1');
    s = resolveStack(payAll(answer(activate(s, find(s, 'Haystack', 'battlefield'), /phases out/), tgt(angel))));
    expect(s.objects[angel]!.phasedOut).toBe(true);
    s = concede(s, 'p1').state;
    expect(s.objects[angel]?.zone).toBe('battlefield');
    expect(s.objects[angel]?.controller).toBe('p3');
    expect(s.objects[angel]?.phasedOut).toBe(true);
  });
  it("Control Magic, then Teferi's Protection, then the thief concedes: the Bears stay, phased out, under their owner", () => {
    const lands = ['Island', 'Island', 'Island', 'Island', 'Plains', 'Plains', 'Plains'];
    let s = mpScenario({ players: 3, cards: ['Control Magic', "Teferi's Protection", 'Grizzly Bears', 'Island', 'Plains'],
      zones: { p1: { hand: ['Control Magic', "Teferi's Protection"], battlefield: lands }, p2: { battlefield: ['Grizzly Bears'] } } });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s = resolveStack(payAll(answer(castAuto(s, 'Control Magic'), tgt(bears))));
    expect(s.objects[bears]!.controller).toBe('p1');
    s = resolveStack(payAll(castAuto(s, "Teferi's Protection")));
    expect(s.objects[bears]!.phasedOut).toBe(true);
    s = concede(s, 'p1').state;
    expect(s.objects[bears]?.zone).toBe('battlefield');
    expect(s.objects[bears]?.controller).toBe('p2');
  });
});
