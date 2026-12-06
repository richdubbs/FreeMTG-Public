/**
 * Auto pay, pay by hand, alternative and additional costs and their log lines: the automatic payment spends mana that hurts only when painless mana can't
 * pay (CR 601.2g-h), the payment lines name what paid, and the cast lines name the cost used.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { synthetic } from '../m6/face-down/support';
import { act, answer, find, legal, scenario } from '../m3/scenario';

const tappedNames = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.tapped).map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const texts = (s: GameState): string[] => s.log.map((l) => l.text);

function autoCast(s0: GameState, name: string): GameState {
  const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  return answer(s, { kind: 'payCost', auto: true });
}

describe('auto pay spends mana that hurts only when painless mana cannot pay (CR 601.2g-h)', () => {
  const SPELL = synthetic('Test 2R Spell', 'Sorcery', '{2}{R}', 'You gain 1 life.');
  const TOMB = synthetic('Test Tomb', 'Land', '', '{T}: Add {C}{C}. This land deals 2 damage to you.');
  it('{2}{R} with Ancient Tomb, two Islands and a Mountain: the Islands pay, no damage', () => {
    const s0 = scenario(['Island', 'Mountain'], { defs: [SPELL, TOMB], p1: { hand: ['Test 2R Spell'], battlefield: ['Test Tomb', 'Island', 'Island', 'Mountain'] } });
    const s = autoCast(s0, 'Test 2R Spell');
    expect(tappedNames(s)).toEqual(['Island', 'Island', 'Mountain']);
  });
  it('{2}{R} with Ancient Tomb and a Mountain only: the Tomb still pays', () => {
    const s0 = scenario(['Mountain'], { defs: [SPELL, TOMB], p1: { hand: ['Test 2R Spell'], battlefield: ['Test Tomb', 'Mountain'] } });
    const s = autoCast(s0, 'Test 2R Spell');
    expect(tappedNames(s)).toEqual(['Mountain', 'Test Tomb']);
  });

  const WRATH = synthetic('Test Wrath', 'Sorcery', '{2}{W}{W}', 'You gain 1 life.');
  const CAVES = synthetic('Test Caves', 'Land', '', '{T}: Add {C}.\n{T}: Add {W} or {B}. This land deals 1 damage to you.');
  const TALI = synthetic('Test Talisman', 'Artifact', '{2}', '{T}: Add {C}.\n{T}: Add {W} or {B}. This artifact deals 1 damage to you.');
  it('{2}{W}{W} with two Plains, a pain land and a Talisman: the painful sources give {C}, no damage', () => {
    const s0 = scenario(['Plains'], { defs: [WRATH, CAVES, TALI], p1: { hand: ['Test Wrath'], battlefield: ['Plains', 'Plains', 'Test Caves', 'Test Talisman'] } });
    const s = autoCast(s0, 'Test Wrath');
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  const W1 = synthetic('Test 1W Spell', 'Sorcery', '{1}{W}', 'You gain 1 life.');
  it('{1}{W} with a Plains and a pain land: the pain land gives {C}', () => {
    const s0 = scenario(['Plains'], { defs: [W1, CAVES], p1: { hand: ['Test 1W Spell'], battlefield: ['Plains', 'Test Caves'] } });
    const s = autoCast(s0, 'Test 1W Spell');
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('{1}{W}{W} with a Plains and a pain land: the pain land\'s {W} is needed and paid with 1 damage', () => {
    const WW = synthetic('Test 1WW Spell', 'Sorcery', '{W}{W}', 'You gain 1 life.');
    const s0 = scenario(['Plains'], { defs: [WW, CAVES], p1: { hand: ['Test 1WW Spell'], battlefield: ['Plains', 'Test Caves'] } });
    const s = autoCast(s0, 'Test 1WW Spell');
    expect(lifeOf(s, 'p1')).toBe(19);
  });
});

describe('payment lines', () => {
  const SHOT = synthetic('Test Shot', 'Instant', '{R/P}', 'You gain 1 life.');
  it('a Phyrexian symbol paid with life only: "pays {R/P} with 2 life" (CR 107.4f)', () => {
    const s0 = scenario(['Plains'], { defs: [SHOT], p1: { hand: ['Test Shot'], battlefield: [] } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shot', 'hand', 'p1') });
    s = answer(s, { kind: 'payCost', auto: false, activations: [], lifeForPhyrexian: [0] } as never);
    expect(texts(s).filter((t) => / pays \{R\/P\}/.test(t))).toEqual(['Alice pays {R/P} with 2 life.']);
  });
  it('a wrong choice of sources by hand names the chosen sources, not the pool (CR 601.2h)', () => {
    const FINKS = synthetic('Test Finks', 'Sorcery', '{1}{G/W}{G/W}', 'You gain 1 life.');
    const s0 = scenario(['Mountain', 'Swamp', 'Forest'], { defs: [FINKS], p1: { hand: ['Test Finks'], battlefield: ['Mountain', 'Forest', 'Swamp', 'Forest'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Finks', 'hand', 'p1') });
    const pending = s.pending as unknown as { manaSources: { objectId: string; abilityKey: string; produces: string[] }[] };
    const pick = (t: string) => pending.manaSources.find((m) => m.produces.includes(t))!;
    const acts = [pick('R'), pick('G'), pick('B')].map((m) => ({ objectId: m.objectId, abilityKey: m.abilityKey }));
    expect(() => answer(s, { kind: 'payCost', auto: false, activations: acts } as never)).toThrow(/The mana of the chosen sources \(\{R\}\{G\}\{B\}\) doesn't pay/);
    expect(() => answer(s, { kind: 'payCost', auto: false, activations: [] } as never)).toThrow(/No source was chosen to pay/);
  });
});

const DAZE = synthetic('Test Daze', 'Instant', '{1}{U}', "You may return an Island you control to its owner's hand rather than pay this spell's mana cost.\nCounter target spell unless its controller pays {1}.");
const GUIDE = synthetic('Test Guide', 'Creature — Ape Spirit', '{2}{R}', 'Exile this card from your hand: Add {R}.', { power: '2', toughness: '2', colors: ['R'] } as never);
const CURIOSITY = synthetic('Test Curiosity', 'Sorcery', '{2}{R}', "As an additional cost to cast this spell, you may blight 1. (You may put a -1/-1 counter on a creature you control.)\nExile the top two cards of your library. If this spell's additional cost was paid, exile the top three cards instead. Until the end of your next turn, you may play those cards.");
const BROOD = synthetic('Test Broodship', 'Artifact — Spacecraft', '{G}', "Station (Tap another creature you control: Put charge counters equal to its power on this Spacecraft. Station only as a sorcery. It's an artifact creature at 8+.)\n8+ | Flying", { power: '4', toughness: '4' } as never);
const ROLLICK = synthetic('Test Rollick', 'Instant', '{3}{B}', 'If you control a Mountain, you may cast this spell without paying its mana cost.\nExile target creature.');

/** Answer every pending decision of a cast: yes to optional costs, the first target or object, auto pay. */
function drive(s0: GameState): GameState {
  let s = s0;
  for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
    const pd = s.pending as unknown as { kind: string; objects?: string[]; options?: string[] };
    s = answer(s, (pd.kind === 'payCost' ? { kind: 'payCost', auto: true } : pd.kind === 'yesNo' ? { kind: 'yesNo', yes: true }
      : pd.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: (pd.objects ?? pd.options)![0]! }] }
      : { kind: 'chooseObjects', ids: [(pd.objects ?? pd.options)![0]!] }) as never);
  }
  return s;
}

describe('cast lines name the cost used (CR 118.9, 601.2b, 601.2f)', () => {
  const board = () => scenario(['Island', 'Mountain', 'Grizzly Bears'], {
    defs: [DAZE, GUIDE, CURIOSITY, BROOD, ROLLICK],
    p1: { hand: ['Test Daze', 'Test Guide', 'Test Curiosity', 'Test Rollick'], battlefield: ['Island', 'Mountain', 'Mountain', 'Grizzly Bears', 'Test Broodship'], library: ['Plains', 'Plains', 'Plains', 'Plains'] },
  });
  it('an unnamed optional additional cost: "paying its additional cost (...)", not "(additional)"', () => {
    const s0 = board();
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Curiosity', 'hand', 'p1') }));
    const line = texts(s).find((t) => t.includes('casts Test Curiosity'))!;
    expect(line).toBe('Alice casts Test Curiosity paying its additional cost (put 1 -1/-1 counter on a creature you control).');
  });
  it('Daze for its alternative cost: the cost is named, and the Island returned reads "returns Island to their hand"', () => {
    const s0 = board();
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Curiosity', 'hand', 'p1') }));
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Daze', 'hand', 'p1'), method: 'alternative' } as never));
    expect(texts(s)).toContain('Alice returns Island to their hand (cost of Test Daze).');
    expect(texts(s)).toContain('Alice casts Test Daze by paying its alternative cost (return 1 Island to your hand) targeting Test Curiosity.');
    expect(texts(s).join('\n')).not.toMatch(/with alternative|returns to their hand/);
  });
  it('a free alternative cost: "without paying its mana cost"', () => {
    const s0 = board();
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Rollick', 'hand', 'p1'), method: 'alternative' } as never));
    expect(texts(s).find((t) => t.includes('casts Test Rollick'))).toMatch(/^Alice casts Test Rollick without paying its mana cost targeting /);
  });
  it('the creature tapped for a Station cost is named (CR 118.3)', () => {
    const s0 = board();
    const s = drive(act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Broodship', 'battlefield', 'p1'), ability: 'k:0:0:0' } as never));
    expect(texts(s)).toContain("Alice taps Grizzly Bears (cost of Test Broodship's ability).");
  });
  it("Simian Spirit Guide's mana: one line, \"exiles ~ from their hand for {R}\"", () => {
    const s0 = board();
    const s = act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Guide', 'hand', 'p1'), ability: 'p:0:0' } as never);
    expect(texts(s).filter((t) => t.includes('Test Guide'))).toEqual(['Alice exiles Test Guide from their hand for {R}.']);
  });
});

describe('effect payments in the log (CR 118.12)', () => {
  it('"unless pays {1}" paid with mana: one line, the mana payment\'s', () => {
    const s0 = scenario(['Island', 'Mountain', 'Grizzly Bears'], {
      defs: [DAZE, CURIOSITY],
      p1: { hand: ['Test Daze', 'Test Curiosity'], battlefield: ['Island', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], library: ['Plains', 'Plains', 'Plains', 'Plains'] },
    });
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Curiosity', 'hand', 'p1') }));
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Daze', 'hand', 'p1'), method: 'alternative' } as never));
    s = act(s, { type: 'pass', player: 'p1' });
    s = drive(act(s, { type: 'pass', player: 'p2' }));
    const pays = texts(s).filter((t) => /^(Test Daze resolves: )?Alice pays \{1\}/.test(t));
    expect(pays).toEqual(['Test Daze resolves: Alice pays {1} by tapping Mountain.']);
  });
  const OOL = synthetic('Test Ool', 'Legendary Creature — Goblin Warlock', '{1}{B}{R}{G}', 'Ward—Blight 2. (To blight 2, a player puts two -1/-1 counters on a creature they control.)', { power: '4', toughness: '4' } as never);
  const ZAP = synthetic('Test Zap', 'Instant', '{R}', 'Test Zap deals 1 damage to target creature.');
  it('Ward—Blight 2: the cost says "a creature", and the log does not read "pays Put ..." (CR 701.68a)', () => {
    const s0 = scenario(['Mountain', 'Grizzly Bears'], { defs: [OOL, ZAP], p1: { hand: ['Test Zap'], battlefield: ['Mountain', 'Grizzly Bears'] }, p2: { battlefield: ['Test Ool'] } });
    const ool = find(s0, 'Test Ool', 'battlefield', 'p2');
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Zap', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: ool }] } as never);
    s = answer(s, { kind: 'payCost', auto: true });
    let prompt = '';
    for (let i = 0; i < 12 && !prompt; i++) {
      if (s.pending?.kind === 'yesNo') { prompt = (s.pending as unknown as { prompt: string }).prompt; break; }
      s = act(s, { type: 'pass', player: s.pending!.player });
    }
    expect(prompt).toMatch(/on a creature you control/);
    s = drive(s);
    expect(texts(s).join('\n')).not.toMatch(/pays Put/);
    expect(texts(s).some((t) => /^Alice pays the cost: put 2 -1\/-1 counters on a creature you control\.$/.test(t))).toBe(true);
  });
});

describe('a card in hand cannot pay for itself with its own hand mana ability (CR 601.2a, 601.2g, 602.1)', () => {
  it('Simian Spirit Guide with Island and two Plains: not offered to cast', () => {
    const s0 = scenario(['Island', 'Plains'], { defs: [GUIDE], p1: { hand: ['Test Guide'], battlefield: ['Island', 'Plains', 'Plains'] } });
    const id = find(s0, 'Test Guide', 'hand', 'p1');
    expect(legal(s0, 'p1', 'cast').filter((a) => JSON.stringify(a).includes(id)).length).toBe(0);
  });
  it('two Guides: one pays the {R} of the other', () => {
    const s0 = scenario(['Island', 'Plains'], { defs: [GUIDE], p1: { hand: ['Test Guide', 'Test Guide'], battlefield: ['Island', 'Plains', 'Plains'] } });
    expect(legal(s0, 'p1', 'cast').length).toBe(2);
  });
});

describe('convoke with a creature whose mana ability needs no {T} (CR 702.51a, 601.2g-h, 605.3a)', () => {
  const WALL = synthetic('Test Wall', 'Creature — Plant Wall', '{1}{G}', 'Defender\nPut a -0/-1 counter on this creature: Add {G}. Activate only once each turn.', { power: '0', toughness: '5', colors: ['G'] } as never);
  const CHORD = synthetic('Test Chord', 'Instant', '{X}{G}{G}{G}', "Convoke (Your creatures can help cast this spell. Each creature you tap while casting this spell pays for {1} or one mana of that creature's color.)\nSearch your library for a creature card with mana value X or less, put it onto the battlefield, then shuffle.", { colors: ['G'] } as never);
  it('Chord of Calling, X = 0: Llanowar Elves and a summoning-sick Wall of Roots convoke, the Wall\'s counter pays the last {G}', () => {
    const s0 = scenario(['Forest', 'Llanowar Elves'], { defs: [WALL, CHORD], p1: { hand: ['Test Chord'], battlefield: ['Forest', 'Forest', 'Llanowar Elves', 'Test Wall'] } });
    for (const id of s0.zones.battlefield) {
      const o = s0.objects[id]!;
      if (s0.defs[o.defId]!.name === 'Forest') o.tapped = true;
      if (s0.defs[o.defId]!.name === 'Test Wall') (o as { summoningSick?: boolean }).summoningSick = true;
    }
    const wall = find(s0, 'Test Wall', 'battlefield', 'p1');
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Chord', 'hand', 'p1') });
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      const pd = s.pending as unknown as { kind: string; options?: string[] };
      if (pd.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 0 } as never);
      else if (pd.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: pd.options! } as never);
      else s = answer(s, { kind: 'payCost', auto: true });
    }
    expect(s.zones.stack.length).toBe(1);
    expect(s.objects[wall]!.counters['-0/-1']).toBe(1);
  });
});

describe('review follow-ups', () => {
  const CAVES = synthetic('Test Caves', 'Land', '', '{T}: Add {C}.\n{T}: Add {W} or {B}. This land deals 1 damage to you.');
  const LOTUS = synthetic('Test Lotus', 'Artifact', '{0}', '{T}, Sacrifice this artifact: Add three mana of any one color.');
  const PETAL = synthetic('Test Petal', 'Artifact', '{0}', '{T}, Sacrifice this artifact: Add one mana of any color.');
  const WW = synthetic('Test WW Spell', 'Sorcery', '{W}{W}', 'You gain 1 life.');
  for (const art of [LOTUS, PETAL]) {
    it(`{W}{W} with a Plains, a pain land and ${art.name}: the pain land's 1 damage, not the sacrifice`, () => {
      const s0 = scenario(['Plains'], { defs: [WW, CAVES, art], p1: { hand: ['Test WW Spell'], battlefield: ['Plains', 'Test Caves', art.name] } });
      const s = autoCast(s0, 'Test WW Spell');
      expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === art.name)).toBe(true);
      expect(lifeOf(s, 'p1')).toBe(19);
    });
  }
  const MOUNT = synthetic('Test Mount', 'Creature — Cat Mount', '{1}{G}', 'Saddle 1', { power: '3', toughness: '3' } as never);
  it('a saddled creature is named once (the saddle line)', () => {
    const s0 = scenario(['Grizzly Bears'], { defs: [MOUNT], p1: { battlefield: ['Test Mount', 'Grizzly Bears'] } });
    const mount = find(s0, 'Test Mount', 'battlefield', 'p1');
    const ab = legal(s0, 'p1', 'activate').find((a) => JSON.stringify(a).includes(mount)) as unknown as { action: never };
    const s = drive(act(s0, ab.action));
    expect(texts(s).filter((t) => t.includes('Grizzly Bears')).length).toBe(1);
  });
});
