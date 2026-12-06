/**
 * edh-j-16 (Commander worker J16, round edh-j-16): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the
 * wordings of the templates, design 6.10). Alice (p1) and Bob (p2) in two-player scenarios; four players where the opponent matters. Each group has its negative cases. CR cites:
 * Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 108.4, 603.2, 613.1b, 705.2    "When you gain control of ~ from another player, choose a creature you control and an opponent. Flip a coin. If you lose the flip, that opponent
 *                                     gains control of that creature." (Risky Move)
 *   CR 701.15, 603.7, 510.2, 614.1c   "For each opponent, tap up to one target creature that player controls. Goad those creatures. Until your next turn, whenever any of those creatures
 *                                     deals combat damage to a player, draw a card." / "Target creature you control gets +1/+1 until end of turn for each card in your hand and can't
 *                                     be blocked this turn." (Kang Dynasty)
 *   CR 702.138b, 603.6a, 603.4        "This creature escapes with two +1/+1 counters on it. When it enters this way, each opponent sacrifices a non-Gorgon creature of their choice."
 *                                     (Pharika's Spawn, ruling 2020-01-24)
 *   CR 608.2c, 611.2b, 122.1, 613.1d  "... you may choose any number of target lands you control and put an awakening counter on each of them. Each of those lands is an 8/8 green
 *                                     Elemental creature for as long as it has an awakening counter on it. They're still lands." (Liege of the Tangle)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';
import { mpScenario } from '../../m12/rules/helpers';
import { tweak } from '../../m11/rules/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const controls = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).sort();
const LOG = process.env['EDHJ16_LOG'] === '1';
/**
 * Runs the game until `stop` holds (checked before each step). `on` answers a decision or returns undefined for the default: pass priority, pay automatically, keep the order offered,
 * say no, take the fewest objects or options (the first ones offered), the lowest number.
 */
function drive(s0: GameState, stop: (s: GameState) => boolean, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 400 && s.pending && !stop(s); i++) {
    const p = s.pending;
    if (LOG && p.kind !== 'priority') console.log(p.kind, p.player, (p as { prompt?: string }).prompt);
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
/** The state once the stack is empty with a player holding priority in `step` of turn `turn` (everything the step's triggers did is done). */
const atStep = (turn: number, step: GameState['turn']['step']) => (s: GameState): boolean => s.turn.number === turn && s.turn.step === step && s.zones.stack.length === 0 && s.pending?.kind === 'priority';

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{3}{R}');
const TWIST_TEXT = "At the beginning of each player's upkeep, that player gains control of Test Twist.\nWhen you gain control of Test Twist from another player, choose a creature you control and an opponent. Flip a coin. If you lose the flip, that opponent gains control of that creature.";
const TWIST = card('Test Twist', 'Enchantment', TWIST_TEXT);

describe('CR 108.4, 603.2, 705.2, 613.1b: "When you gain control of ~ from another player, choose a creature you control and an opponent. Flip a coin. If you lose the flip, that opponent gains control of that creature." (Risky Move)', () => {
  it('is full', () => expect(full(TWIST)).toBe(true));
  /** Alice has the Twist and a Bear; Bob has an Ogre. Bob's upkeep gives him the Twist; he then flips for the Ogre. */
  const bobsUpkeep = (seed: string): GameState => {
    const s0 = scenario([], { defs: [TWIST, BEAR, OGRE], seed, p1: { battlefield: ['Test Twist', 'Test Bear'] }, p2: { battlefield: [{ name: 'Test Ogre', since: 0 }] } });
    return drive(s0, atStep(2, 'upkeep'));
  };
  it('Bob gains the Twist in his upkeep and flips: losing hands his only creature to Alice, winning keeps it; both outcomes come up over some seeds; the Twist stays with Bob', () => {
    const outcomes = new Set<string>();
    for (let k = 0; k < 24 && outcomes.size < 2; k++) {
      const s = bobsUpkeep(`twist-${k}`);
      expect(controls(s, 'p2'), `seed ${k}`).toContain('Test Twist');
      expect(controls(s, 'p1'), `seed ${k}`).toContain('Test Bear');
      const lost = controls(s, 'p1').includes('Test Ogre');
      if (lost) expect(controls(s, 'p2'), `seed ${k}`).not.toContain('Test Ogre');
      else expect(controls(s, 'p2'), `seed ${k}`).toContain('Test Ogre');
      outcomes.add(lost ? 'lost' : 'won');
    }
    expect([...outcomes].sort()).toEqual(['lost', 'won']);
  });
  it('the creature is the one Bob picks among his own (never Alice\'s Bear), the opponent is Alice; losing hands over exactly that creature', () => {
    for (let k = 0; k < 40; k++) {
      const s0 = scenario([], { defs: [TWIST, BEAR, OGRE], seed: `twist2-${k}`, p1: { battlefield: ['Test Twist', 'Test Bear'] }, p2: { battlefield: [{ name: 'Test Ogre', since: 0 }, { name: 'Test Bear', since: 0 }] } });
      const offered: string[][] = [];
      const s = drive(s0, atStep(2, 'upkeep'), (p, g) => {
        if (p.kind !== 'chooseObjects') return undefined;
        offered.push((p as unknown as { options: ObjectId[] }).options.map((id) => `${defOf(g, id)}:${g.objects[id]!.controller}`).sort());
        const ogre = (p as unknown as { options: ObjectId[] }).options.find((id) => defOf(g, id) === 'Test Ogre')!;
        return { kind: 'chooseObjects', ids: [ogre] };
      });
      expect(offered).toEqual([['Test Bear:p2', 'Test Ogre:p2']]);
      if (controls(s, 'p1').includes('Test Ogre')) {
        expect(controls(s, 'p1')).toEqual(['Test Bear', 'Test Ogre', 'Test Twist'].filter((n) => n !== 'Test Twist'));
        expect(controls(s, 'p2')).toEqual(['Test Bear', 'Test Twist']);
        return;
      }
      expect(controls(s, 'p2')).toEqual(['Test Bear', 'Test Ogre', 'Test Twist']);
    }
    throw new Error('the coin never came up tails over 40 seeds');
  });
  it('negative: casting the Twist is no change of control, so Alice flips for nothing; and with no creature of the new controller nothing changes hands', () => {
    // Alice casts it: no trigger, so no coin is called (the only coin decision of the first turns belongs to the Twist)
    const s0 = scenario([], { defs: [TWIST, BEAR, OGRE], seed: 'twist-cast', p1: { hand: ['Test Twist'], battlefield: [{ name: 'Test Bear', since: 0 }] }, p2: { battlefield: [{ name: 'Test Ogre', since: 0 }] } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Twist', 'hand', 'p1') });
    let coin = false;
    s = drive(s, (g) => g.zones.stack.length === 0 && g.pending?.kind === 'priority' && g.turn.step === 'main1', (p) => { if (p.kind === 'chooseOption' && /coin/i.test(p.prompt)) coin = true; return undefined; });
    expect(controls(s, 'p1')).toContain('Test Twist');
    expect(coin).toBe(false);
    // Bob has no creature when he gains it: he still flips? No creature to choose: nothing moves (Alice's Bear stays hers)
    const t0 = scenario([], { defs: [TWIST, BEAR], seed: 'twist-none', p1: { battlefield: ['Test Twist', 'Test Bear'] }, p2: {} });
    const t = drive(t0, atStep(2, 'upkeep'));
    expect(controls(t, 'p2')).toEqual(['Test Twist']);
    expect(controls(t, 'p1')).toEqual(['Test Bear']);
  });
  it('four players: the Twist goes to Carol in her upkeep; she picks the opponent who gets the creature if she loses the flip (the choice is offered among her three opponents)', () => {
    let offered: string[] | undefined;
    const s0 = mpScenario({ defs: [TWIST, BEAR, OGRE], seed: 'twist-mp', zones: { p1: { battlefield: ['Test Twist'] }, p3: { battlefield: [{ name: 'Test Ogre', since: 0 }] } } });
    // the Twist is given to the active player in each upkeep: Alice's own (she already has it), Bob's, then Carol's
    const s = drive(s0, (g) => g.turn.number === 3 && g.turn.step === 'upkeep' && g.zones.stack.length === 0 && g.pending?.kind === 'priority', (p) => {
      if (p.kind === 'chooseOption' && /opponent|player/i.test(p.prompt) && !/coin/i.test(p.prompt)) offered = p.options.map((o) => o.label).sort();
      return undefined;
    });
    expect(controls(s, 'p3')).toContain('Test Twist');
    expect(offered).toBeDefined();
    expect(offered!.length).toBe(3);
  });
});

const DYNASTY_TEXT = "(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nI, II — For each opponent, tap up to one target creature that player controls. Goad those creatures. Until your next turn, whenever any of those creatures deals combat damage to a player, draw a card.\nIII — Target creature you control gets +1/+1 until end of turn for each card in your hand and can't be blocked this turn.";
const DYNASTY = card('Test Dynasty', 'Enchantment — Saga', DYNASTY_TEXT);
const SNARE = card('Test Snare', 'Sorcery', 'For each opponent, tap up to one target creature that player controls. Goad those creatures. Until your next turn, whenever any of those creatures deals combat damage to a player, draw a card.');
const PUP = card('Test Pup', 'Creature — Dog', '', ['1', '1']);
const target = (id: ObjectId): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id }] }) as DecisionAnswer;
const hand = (s: GameState, p: string): number => s.zones.hand[p]!.length;
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('CR 701.15, 603.7, 510.2: "For each opponent, tap up to one target creature that player controls. Goad those creatures. Until your next turn, whenever any of those creatures deals combat damage to a player, draw a card." (Kang Dynasty I, II)', () => {
  it('is full (the Saga and the same sentences as a spell)', () => { expect(full(DYNASTY)).toBe(true); expect(full(SNARE)).toBe(true); });
  /** Alice casts the Snare on turn 1 choosing Bob's Ogre (Bob also has a Pup). Returns the state in Alice's second main phase... Bob's Ogre is tapped now. */
  function cast(seed: string): { s: GameState; ogre: ObjectId; pup: ObjectId } {
    const s0 = scenario([], { defs: [SNARE, OGRE, PUP, BEAR], seed, p1: { hand: ['Test Snare'], battlefield: [{ name: 'Test Bear', since: 0 }] }, p2: { battlefield: [{ name: 'Test Ogre', since: 0 }, { name: 'Test Pup', since: 0 }] } });
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    const pup = find(s0, 'Test Pup', 'battlefield', 'p2');
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Snare', 'hand', 'p1') }), atStep(1, 'main1'), (p) => (p.kind === 'chooseTargets' ? target(ogre) : undefined));
    return { s, ogre, pup };
  }
  /** Runs Bob's turn `turn` up to the declaration of attackers, declares `attackers` against Alice and plays on to the end of combat. */
  function bobAttacks(s0: GameState, turn: number, attackers: ObjectId[]): GameState {
    let s = drive(s0, (g) => g.turn.number === turn && g.pending?.kind === 'declareAttackers');
    s = answer(s, { kind: 'declareAttackers', attacks: attackers.map((a) => ({ attacker: a, defender: 'p1' })) } as DecisionAnswer);
    return drive(s, (g) => g.turn.number === turn && (g.turn.step === 'endCombat' || g.turn.step === 'main2') && g.zones.stack.length === 0 && g.pending?.kind === 'priority');
  }
  it('the chosen creature is tapped and goaded; the creature that was not chosen is neither', () => {
    const { s, ogre, pup } = cast('kang-1');
    expect(s.objects[ogre]!.tapped).toBe(true);
    expect(s.objects[pup]!.tapped).toBe(false);
    // Bob\'s turn: the goaded Ogre must attack; the declaration without it is refused (CR 701.15b, 508.1d)
    let t = drive(s, (g) => g.turn.number === 2 && g.pending?.kind === 'declareAttackers');
    expect(() => answer(t, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer)).toThrow(/goaded/);
    t = answer(t, { kind: 'declareAttackers', attacks: [{ attacker: ogre, defender: 'p1' }] } as DecisionAnswer);
    expect(t.combat?.attackers.some((a) => a.id === ogre)).toBe(true);
  });
  it('the goaded Ogre deals combat damage to Alice on turn 2 and she draws a card; the Pup (not chosen) deals damage too and draws her nothing more', () => {
    const { s: s1, ogre, pup } = cast('kang-2');
    const before = hand(s1, 'p1');
    const s = bobAttacks(s1, 2, [ogre, pup]);
    expect(life(s, 'p1')).toBe(20 - 4 - 1);
    expect(hand(s, 'p1') - before).toBe(1);
  });
  it('the effect ends as Alice\'s next turn begins: on turn 4 the Ogre deals combat damage to Alice and she draws nothing for it', () => {
    const { s: s1, ogre } = cast('kang-3');
    let s = bobAttacks(s1, 2, [ogre]);
    expect(life(s, 'p1')).toBe(16);
    // turn 3 is Alice\'s (the effect is over); turn 4: the Ogre attacks again
    s = drive(s, (g) => g.turn.number === 4 && g.pending?.kind === 'declareAttackers');
    const before = hand(s, 'p1');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: ogre, defender: 'p1' }] } as DecisionAnswer);
    s = drive(s, (g) => g.turn.number === 4 && (g.turn.step === 'endCombat' || g.turn.step === 'main2') && g.zones.stack.length === 0 && g.pending?.kind === 'priority');
    expect(life(s, 'p1')).toBe(12);
    expect(hand(s, 'p1')).toBe(before);
  });
  it('the Saga puts the same effect on the table with its first chapter', () => {
    const s0 = scenario([], { defs: [DYNASTY, OGRE, BEAR], seed: 'kang-saga', p1: { hand: ['Test Dynasty'] }, p2: { battlefield: [{ name: 'Test Ogre', since: 0 }] } });
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Dynasty', 'hand', 'p1') }), atStep(1, 'main1'), (p) => (p.kind === 'chooseTargets' ? target(ogre) : undefined));
    expect(s.objects[ogre]!.tapped).toBe(true);
    const t = drive(s, (g) => g.turn.number === 2 && g.pending?.kind === 'declareAttackers');
    expect(() => answer(t, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer)).toThrow(/goaded/);
  });
});

describe('CR 611.2a, 509.1b, 608.2h: "Target creature you control gets +1/+1 until end of turn for each card in your hand and can\'t be blocked this turn." (Kang Dynasty III)', () => {
  it('Alice\'s chosen creature gets +1/+1 for each card in her hand and can\'t be blocked; her other creature is unchanged', () => {
    // a Saga that has two lore counters gets the third in the precombat main phase of Alice\'s first turn: chapter III
    const s0 = scenario([], { defs: [DYNASTY, OGRE, PUP, BEAR], seed: 'kang-iii', p1: { battlefield: [{ name: 'Test Dynasty', counters: { lore: 2 } }, { name: 'Test Bear', since: 0 }, { name: 'Test Pup', since: 0 }], hand: ['Test Ogre', 'Test Ogre'] }, p2: { battlefield: [{ name: 'Test Ogre', since: 0 }] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const pup = find(s0, 'Test Pup', 'battlefield', 'p1');
    const s = drive(s0, atStep(1, 'main1'), (p) => (p.kind === 'chooseTargets' ? target(bear) : undefined));
    const n = hand(s, 'p1');
    expect(n).toBe(2);
    expect(`${getChars(s, bear)!.power}/${getChars(s, bear)!.toughness}`).toBe(`${2 + n}/${2 + n}`);
    expect(`${getChars(s, pup)!.power}/${getChars(s, pup)!.toughness}`).toBe('1/1');
  });
  it('CR 608.2h: the number of cards is taken as the ability resolves; a card added to the hand afterwards does not change the bonus', () => {
    const PUMP = card('Test Pump', 'Sorcery', "Target creature you control gets +1/+1 until end of turn for each card in your hand and can't be blocked this turn.");
    const FOD = card('Test Fodder', 'Sorcery', '');
    const s0 = scenario([], { defs: [PUMP, BEAR, FOD], seed: 'kang-lock', p1: { hand: ['Test Pump', 'Test Fodder', 'Test Fodder'], battlefield: [{ name: 'Test Bear', since: 0 }] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const s1 = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Pump', 'hand', 'p1') }), (g) => g.zones.stack.length === 0 && g.pending?.kind === 'priority', (p) => (p.kind === 'chooseTargets' ? target(bear) : undefined));
    expect(`${getChars(s1, bear)!.power}`).toBe('4');
    const s2 = tweak(s1, (t) => { const id = t.zones.library['p1']!.shift()!; t.zones.hand['p1']!.push(id); t.objects[id]!.zone = 'hand'; });
    expect(s2.zones.hand['p1']!.length).toBe(3);
    expect(`${getChars(s2, bear)!.power}`).toBe('4');
  });
  it('the chosen creature can\'t be blocked this turn: Bob\'s untapped Ogre may not block it, and may block the other attacker', () => {
    const s0 = scenario([], { defs: [DYNASTY, OGRE, PUP, BEAR], seed: 'kang-iii-b', p1: { battlefield: [{ name: 'Test Dynasty', counters: { lore: 2 } }, { name: 'Test Bear', since: 0 }, { name: 'Test Pup', since: 0 }] }, p2: { battlefield: [{ name: 'Test Ogre', since: 0 }] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const pup = find(s0, 'Test Pup', 'battlefield', 'p1');
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    let s = drive(s0, (g) => g.pending?.kind === 'declareAttackers', (p) => (p.kind === 'chooseTargets' ? target(bear) : undefined));
    s = answer(s, { kind: 'declareAttackers', attacks: [bear, pup].map((a) => ({ attacker: a, defender: 'p2' })) } as DecisionAnswer);
    s = drive(s, (g) => g.pending?.kind === 'declareBlockers');
    expect(() => answer(s, { kind: 'declareBlockers', blocks: [{ blocker: ogre, attacker: bear }] } as DecisionAnswer)).toThrow();
    const ok = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: ogre, attacker: pup }] } as DecisionAnswer);
    expect(ok.pending?.kind).not.toBe('declareBlockers'); // the legal block was accepted
  });
});

const SPAWN_TEXT = "Escape—{W}, Exile three other cards from your graveyard. (You may cast this card from your graveyard for its escape cost.)\nThis creature escapes with two +1/+1 counters on it. When it enters this way, each opponent sacrifices a non-Gorgon creature of their choice.";
const SPAWN = card('Test Spawn', 'Creature — Gorgon', SPAWN_TEXT, ['2', '2'], '{3}{W}');
const HYDRA = card('Test Hydra', 'Creature — Gorgon Hydra', '', ['3', '3']);
const SNAKE = card('Test Snake', 'Creature — Snake', '', ['1', '1']);
const FODDER = card('Test Fodder', 'Sorcery', '');
const counters = (s: GameState, id: ObjectId, k: string): number => s.objects[id]?.counters[k] ?? 0;

describe('CR 702.138b, 603.6a, 603.4: "This creature escapes with two +1/+1 counters on it. When it enters this way, each opponent sacrifices a non-Gorgon creature of their choice." (Pharika\'s Spawn)', () => {
  it('is full', () => expect(full(SPAWN)).toBe(true));
  const gy = (n: number): string[] => Array(n).fill('Test Fodder');
  /** Alice has the Spawn and `n` other cards in her graveyard; Bob has a Snake, a Hydra and a Bear. She casts it from the graveyard (escape) or from her hand. */
  function play(from: 'graveyard' | 'hand', picks?: (p: Pending, g: GameState) => DecisionAnswer | undefined): GameState {
    const s0 = scenario([], { defs: [SPAWN, HYDRA, SNAKE, BEAR, FODDER], seed: 'spawn', p1: { [from]: ['Test Spawn'], ...(from === 'graveyard' ? { graveyard: ['Test Spawn', ...gy(3)] } : { hand: ['Test Spawn'] }), battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'].map((n) => ({ name: n })) } as never, p2: { battlefield: [{ name: 'Test Snake', since: 0 }, { name: 'Test Hydra', since: 0 }, { name: 'Test Bear', since: 0 }] } });
    const spawn = find(s0, 'Test Spawn', from, 'p1');
    return drive(act(s0, { type: 'cast', player: 'p1', card: spawn, ...(from === 'graveyard' ? { method: 'escape' } : {}) } as never), (g) => g.zones.stack.length === 0 && g.pending?.kind === 'priority', picks);
  }
  it('escaping: it enters with two +1/+1 counters and each opponent sacrifices a creature that is not a Gorgon (Bob offered the Snake and the Bear, never the Hydra)', () => {
    let offered: string[] = [];
    const s = play('graveyard', (p, g) => {
      if (p.kind !== 'chooseObjects') return undefined;
      offered = (p as unknown as { options: ObjectId[] }).options.map((id) => defOf(g, id)).sort();
      return undefined;
    });
    const spawn = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Spawn')!;
    expect(counters(s, spawn, '+1/+1')).toBe(2);
    expect(offered).toEqual(['Test Bear', 'Test Snake']);
    expect(controls(s, 'p2')).toHaveLength(2);
    expect(controls(s, 'p2')).toContain('Test Hydra');
  });
  it('negative: cast from the hand it enters with no counters and nobody sacrifices anything', () => {
    const s = play('hand');
    const spawn = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Spawn')!;
    expect(counters(s, spawn, '+1/+1')).toBe(0);
    expect(controls(s, 'p2')).toEqual(['Test Bear', 'Test Hydra', 'Test Snake']);
  });
  it('with only Gorgons left to sacrifice nothing happens (a Gorgon is never taken)', () => {
    const s0 = scenario([], { defs: [SPAWN, HYDRA, FODDER], seed: 'spawn2', p1: { graveyard: ['Test Spawn', ...gy(3)], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'].map((n) => ({ name: n })) } as never, p2: { battlefield: [{ name: 'Test Hydra', since: 0 }] } });
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Spawn', 'graveyard', 'p1'), method: 'escape' } as never), (g) => g.zones.stack.length === 0 && g.pending?.kind === 'priority');
    expect(controls(s, 'p2')).toEqual(['Test Hydra']);
  });
});

const LIEGE_TEXT = "Trample\nWhenever Test Liege deals combat damage to a player, you may choose any number of target lands you control and put an awakening counter on each of them. Each of those lands is an 8/8 green Elemental creature for as long as it has an awakening counter on it. They're still lands.";
const LIEGE = card('Test Liege', 'Creature — Elemental', LIEGE_TEXT, ['8', '8']);
const typesOf = (s: GameState, id: ObjectId): string => [...getChars(s, id)!.types].sort().join(' ');

describe('CR 608.2c, 611.2b, 122.1, 613.1d: "Whenever ~ deals combat damage to a player, you may choose any number of target lands you control and put an awakening counter on each of them. Each of those lands is an 8/8 green Elemental creature for as long as it has an awakening counter on it. They\'re still lands." (Liege of the Tangle)', () => {
  it('is full', () => expect(full(LIEGE)).toBe(true));
  function hit(choose: (ids: ObjectId[]) => ObjectId[], seed = 'liege'): { s: GameState; lands: ObjectId[]; theirs: ObjectId } {
    const s0 = scenario([], { defs: [LIEGE], seed, p1: { battlefield: [{ name: 'Test Liege', since: 0 }, { name: 'Plains', since: 0 }, { name: 'Plains', since: 0 }, { name: 'Plains', since: 0 }] }, p2: { battlefield: [{ name: 'Plains', since: 0 }] } });
    const lands = s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === 'Plains' && s0.objects[id]!.controller === 'p1');
    const theirs = find(s0, 'Plains', 'battlefield', 'p2');
    const liege = find(s0, 'Test Liege', 'battlefield', 'p1');
    let s = drive(s0, (g) => g.pending?.kind === 'declareAttackers');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: liege, defender: 'p2' }] } as DecisionAnswer);
    s = drive(s, (g) => g.turn.number === 1 && (g.turn.step === 'endCombat' || g.turn.step === 'main2') && g.zones.stack.length === 0 && g.pending?.kind === 'priority', (p) => {
      if (p.kind === 'chooseTargets') return { kind: 'chooseTargets', targets: choose(lands).map((id) => ({ kind: 'object', id })) } as DecisionAnswer;
      return undefined;
    });
    return { s, lands, theirs };
  }
  it('the chosen lands get an awakening counter and are 8/8 green Elemental creature lands; the land not chosen and Bob\'s land are untouched', () => {
    const { s, lands, theirs } = hit((l) => [l[0]!, l[1]!]);
    for (const id of [lands[0]!, lands[1]!]) {
      expect(counters(s, id, 'awakening')).toBe(1);
      expect(typesOf(s, id)).toBe('Creature Land');
      expect(`${getChars(s, id)!.power}/${getChars(s, id)!.toughness}`).toBe('8/8');
      expect(getChars(s, id)!.colors).toEqual(['G']);
      expect(getChars(s, id)!.subtypes).toContain('Elemental');
    }
    expect(counters(s, lands[2]!, 'awakening')).toBe(0);
    expect(typesOf(s, lands[2]!)).toBe('Land');
    expect(typesOf(s, theirs)).toBe('Land');
  });
  it('negative: choosing no land (any number includes none) changes nothing', () => {
    const { s, lands } = hit(() => []);
    for (const id of lands) { expect(counters(s, id, 'awakening')).toBe(0); expect(typesOf(s, id)).toBe('Land'); }
  });
  it('for as long as it has the counter: removing the counter from one land ends its creature status at once; the other stays a creature', () => {
    const { s: s1, lands } = hit((l) => [l[0]!, l[1]!]);
    const s = tweak(s1, (t) => { delete t.objects[lands[0]!]!.counters['awakening']; });
    expect(typesOf(s, lands[0]!)).toBe('Land');
    expect(`${getChars(s, lands[0]!)!.power ?? ''}`).not.toBe('8');
    expect(typesOf(s, lands[1]!)).toBe('Creature Land');
  });
});
