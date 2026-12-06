/**
 * edh-j-352: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings), in four-player games. Each test is named after the rule it
 * checks, with its negative case. CR cites are from memory (unverified).
 *
 *   CR 702.149a-b, 607.2a, 400.7, 406.3   "Training / Whenever this creature trains, exile up to one other target creature from the battlefield or creature card from a graveyard.
 *                                          When this creature leaves the battlefield, put the exiled cards onto the battlefield under their owners' control." (Savior of Ollenbock)
 *   CR 509.1g-h, 506.4, 502.3, 611.2a     "Up to two target creatures each get +0/+3 until end of turn. Untap those creatures. At this turn's next end of combat, tap each creature that was
 *                                          blocked by one of those creatures this turn and it doesn't untap during its controller's next untap step." (Triton Tactics)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

const synthetic = (name: string, type: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const bfIds = (s: GameState, name: string, who?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => getChars(s, id).name === name && (who === undefined || s.objects[id]!.controller === who));
const inExile = (s: GameState, name: string): ObjectId[] => s.zones.exile.filter((id) => getChars(s, id).name === name);

interface Script { targets?: ObjectId[]; attacks?: { attacker: ObjectId; defender: PlayerId }[]; blocks?: { blocker: ObjectId; attacker: ObjectId }[]; until?: (s: GameState) => boolean; asked?: string[] }
/** Answers what is asked (the script's attackers, blockers and targets; "no" to anything optional) and passes priority until `until` holds or a priority decision of an empty stack comes. */
function run(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  const targets = [...(sc.targets ?? [])];
  for (let i = 0; i < 600; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    if (sc.until?.(s)) break;
    let a: DecisionAnswer;
    if (p.kind === 'declareAttackers') { a = { kind: 'declareAttackers', attacks: sc.attacks ?? [] } as DecisionAnswer; sc = { ...sc, attacks: [] }; }
    else if (p.kind === 'declareBlockers') { a = { kind: 'declareBlockers', blocks: sc.blocks ?? [] } as DecisionAnswer; sc = { ...sc, blocks: [] }; }
    else if (p.kind === 'chooseTargets') {
      const t = p as unknown as { objects?: ObjectId[]; min?: number };
      sc.asked?.push(...(t.objects ?? []));
      a = { kind: 'chooseTargets', targets: targets.length > 0 ? [{ kind: 'object', id: targets.shift()! }] : (t.objects ?? []).slice(0, t.min ?? 0).map((id) => ({ kind: 'object' as const, id })) } as DecisionAnswer;
    } else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: false } as DecisionAnswer;
    else if (p.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: (p as unknown as { options: ObjectId[] }).options.slice(0, (p as unknown as { min?: number }).min ?? 0) } as DecisionAnswer;
    else if (p.kind === 'order') a = { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer;
    else if (p.kind === 'priority') { s = act(s, { type: 'pass', player: p.player }); continue; }
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
    s = answer(s, a);
  }
  return s;
}
const atStep = (step: string, turn?: number) => (s: GameState): boolean => s.turn.step === step && s.pending?.kind === 'priority' && (turn === undefined || s.turn.number === turn);

const SAVIOR = synthetic('Test Savior', 'Creature — Human Soldier', "Training\nWhenever this creature trains, exile up to one other target creature from the battlefield or creature card from a graveyard.\nWhen this creature leaves the battlefield, put the exiled cards onto the battlefield under their owners' control.", ['2', '2']);
const BRUTE = synthetic('Test Brute', 'Creature — Ogre', '', ['4', '4']);
const RUNT = synthetic('Test Runt', 'Creature — Goblin', '', ['1', '1']);
const BEAR = synthetic('Test Bear', 'Creature — Bear', '', ['2', '2']);
const SMITE = synthetic('Test Smite', 'Sorcery', 'Destroy target creature.');
const ROCK = synthetic('Test Rock', 'Artifact', '');

describe('CR 702.149a-b: training, and "whenever this creature trains"', () => {
  it('compiles full', () => expect(full(SAVIOR)).toBe(true));
  const board = (): GameState => mpScenario({ players: 4, defs: [SAVIOR, BRUTE, RUNT, BEAR, SMITE, ROCK], zones: { p1: { battlefield: ['Test Savior', 'Test Brute'], hand: ['Test Smite'] }, p2: { battlefield: ['Test Bear'], graveyard: ['Test Bear'] } } });
  const attackWith = (s: GameState, names: string[]): Script => ({ attacks: names.map((n) => ({ attacker: bfIds(s, n, 'p1')[0]!, defender: 'p3' as PlayerId })) });

  it('attacking with a creature of greater power: the training counter is put and the creature trains (the exile trigger goes on the stack)', () => {
    const s0 = board();
    const savior = bfIds(s0, 'Test Savior', 'p1')[0]!;
    const bear = bfIds(s0, 'Test Bear', 'p2')[0]!;
    const s = run(s0, { ...attackWith(s0, ['Test Savior', 'Test Brute']), targets: [bear], until: atStep('declareBlockers') });
    expect(s.objects[savior]!.counters['+1/+1']).toBe(1);
    expect(inExile(s, 'Test Bear').length).toBe(1);
  });

  it('the exiled battlefield creature comes back under its OWNER\'s control when the exiling creature leaves the battlefield (CR 607.2a, 400.7)', () => {
    const s0 = board();
    const bear = bfIds(s0, 'Test Bear', 'p2')[0]!;
    let s = run(s0, { ...attackWith(s0, ['Test Savior', 'Test Brute']), targets: [bear], until: atStep('main2', 1) });
    expect(bfIds(s, 'Test Bear', 'p2')).toEqual([]);
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Smite', 'hand', 'p1') });
    s = run(s, { targets: [bfIds(s, 'Test Savior', 'p1')[0]!] });
    expect(bfIds(s, 'Test Savior')).toEqual([]);
    expect(bfIds(s, 'Test Bear', 'p2').length).toBe(1);
    expect(inExile(s, 'Test Bear')).toEqual([]);
  });

  it('a creature CARD of a graveyard can be the target, and the card returns to the battlefield under its owner\'s control', () => {
    const s0 = board();
    const card = s0.zones.graveyard['p2']!.find((id) => getChars(s0, id).name === 'Test Bear')!;
    let s = run(s0, { ...attackWith(s0, ['Test Savior', 'Test Brute']), targets: [card], until: atStep('main2', 1) });
    expect(s.zones.graveyard['p2']!.some((id) => getChars(s, id).name === 'Test Bear')).toBe(false);
    expect(inExile(s, 'Test Bear').length).toBe(1);
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Smite', 'hand', 'p1') });
    s = run(s, { targets: [bfIds(s, 'Test Savior', 'p1')[0]!] });
    expect(bfIds(s, 'Test Bear', 'p2').length).toBe(2);
  });

  it('negative: attacking alone, or with a creature that has no greater power, does not train (no trigger, no counter)', () => {
    for (const names of [['Test Savior'], ['Test Savior', 'Test Runt']]) {
      const s0 = mpScenario({ players: 4, defs: [SAVIOR, BRUTE, RUNT, BEAR], zones: { p1: { battlefield: ['Test Savior', 'Test Brute', 'Test Runt'] }, p2: { battlefield: ['Test Bear'] } } });
      const savior = bfIds(s0, 'Test Savior', 'p1')[0]!;
      const s = run(s0, { ...attackWith(s0, names), until: atStep('declareBlockers') });
      expect(s.objects[savior]!.counters['+1/+1']).toBeUndefined();
      expect(inExile(s, 'Test Bear')).toEqual([]);
      expect(bfIds(s, 'Test Bear', 'p2').length).toBe(1);
    }
  });

  it('"other": the trained creature itself is not among the targets, and nothing but creatures is (a noncreature artifact is not offered)', () => {
    const s0 = mpScenario({ players: 4, defs: [SAVIOR, BRUTE, BEAR, ROCK], zones: { p1: { battlefield: ['Test Savior', 'Test Brute', 'Test Rock'] }, p2: { battlefield: ['Test Bear'] } } });
    const asked: string[] = [];
    run(s0, { ...attackWith(s0, ['Test Savior', 'Test Brute']), asked, until: atStep('declareBlockers') });
    const savior = bfIds(s0, 'Test Savior', 'p1')[0]!;
    expect(asked).not.toContain(savior);
    expect(asked).not.toContain(bfIds(s0, 'Test Rock', 'p1')[0]);
    expect(asked).toContain(bfIds(s0, 'Test Bear', 'p2')[0]);
  });
});

const TACTICS = synthetic('Test Tactics', 'Instant', "Up to two target creatures each get +0/+3 until end of turn. Untap those creatures. At this turn's next end of combat, tap each creature that was blocked by one of those creatures this turn and it doesn't untap during its controller's next untap step.");
const GUARD = synthetic('Test Guard', 'Creature — Soldier', 'Vigilance', ['2', '2']);
const WALL = synthetic('Test Wall', 'Creature — Wall', '', ['0', '4']);

describe('CR 509.1g-h, 506.4, 502.3, 611.2a: "tap each creature that was blocked by one of those creatures this turn and it doesn\'t untap during its controller\'s next untap step"', () => {
  it('compiles full', () => expect(full(TACTICS)).toBe(true));
  const board = (): GameState => mpScenario({
    players: 4, defs: [TACTICS, GUARD, WALL],
    zones: { p1: { battlefield: ['Test Guard', 'Test Guard', 'Test Guard'] }, p2: { battlefield: ['Test Wall', 'Test Wall'], hand: ['Test Tactics'] } },
  });
  const guards = (s: GameState): ObjectId[] => bfIds(s, 'Test Guard', 'p1');

  it('the creature blocked by a targeted creature is tapped at end of combat and stays tapped through its controller\'s next untap step; the creature blocked by another creature and the unblocked one are untouched', () => {
    const s0 = board();
    const [g1, g2, g3] = guards(s0) as [ObjectId, ObjectId, ObjectId];
    const [w1, w2] = bfIds(s0, 'Test Wall', 'p2') as [ObjectId, ObjectId];
    let s = run(s0, { attacks: [g1, g2, g3].map((attacker) => ({ attacker, defender: 'p2' as PlayerId })), blocks: [{ blocker: w1, attacker: g1 }, { blocker: w2, attacker: g2 }], until: atStep('declareBlockers') });
    // the blockers are declared at the next declaration; run until they have been
    s = run(s, { blocks: [{ blocker: w1, attacker: g1 }, { blocker: w2, attacker: g2 }], until: (x) => x.turn.step === 'declareBlockers' && x.pending?.kind === 'priority' });
    s = act(s, { type: 'pass', player: s.pending!.player });
    // p2 gets priority in the declare blockers step eventually; cast Tactics on the first wall only
    s = run(s, { until: (x) => x.pending?.kind === 'priority' && x.pending.player === 'p2' && x.turn.step === 'declareBlockers' });
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Tactics', 'hand', 'p2') });
    s = run(s, { targets: [w1], until: (x) => x.zones.stack.length === 0 && x.turn.step === 'declareBlockers' && x.pending?.kind === 'priority' });
    expect(Number(getChars(s, w1).toughness)).toBe(7);
    expect(Number(getChars(s, w2).toughness)).toBe(4);
    s = run(s, { until: atStep('main2', 1) });
    expect(s.objects[g1]!.tapped).toBe(true);
    expect(s.objects[g2]!.tapped).toBe(false);
    expect(s.objects[g3]!.tapped).toBe(false);
    // through p1's next untap step (turn 5 in a four-player game) g1 stays tapped, its siblings are not tapped to begin with
    s = run(s, { until: (x) => x.turn.number === 5 && x.turn.step === 'upkeep' && x.pending?.kind === 'priority' });
    expect(s.objects[g1]!.tapped).toBe(true);
    // and it untaps in the untap step after that (the freeze lasts for one untap step only)
    s = run(s, { until: (x) => x.turn.number === 9 && x.turn.step === 'upkeep' && x.pending?.kind === 'priority' });
    expect(s.objects[g1]!.tapped).toBe(false);
  }, 120_000);
});
