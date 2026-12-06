/**
 * Commander group F, round edh-f-17: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (wordings invented,
 * design 6.10), 4-player games, each with its negative cases.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId } from '../../../src/index';
import { act, answer, find, mpScenario, pass, passUntil } from '../../m12/rules/helpers';
import { card, full, resolveAll, settle } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { getChars } from '../../../src/rules/characteristics';

const defOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const names = (s: GameState, ids: readonly ObjectId[] | undefined): string[] => (ids ?? []).map((id) => defOf(s, id));
const handOf = (s: GameState, p: string): string[] => names(s, s.zones.hand[p]).filter((n) => n !== 'Plains').sort();
const onField = (s: GameState, name: string, controller?: string): ObjectId | undefined => s.zones.battlefield.find((id) => defOf(s, id) === name && (controller === undefined || s.objects[id]!.controller === controller));
const passUntilPriority = (s0: GameState, player: string): GameState => { let s = s0; for (let guard = 0; guard < 8 && !(s.pending?.kind === 'priority' && s.pending.player === player); guard++) s = pass(s); return s; };
const toStep = (s: GameState, step: string): GameState => passUntil(s, (x) => x.turn.step === step && x.pending?.kind === 'priority', `the ${step} step`);
const castAs = (s: GameState, name: string, player: string, picks: Parameters<typeof settle>[1] = {}): GameState => settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never), picks);
const target = (id: ObjectId) => ({ targets: [{ kind: 'object', id }] }) as never;
const activations = (s: GameState, player: string, source: ObjectId) => legalActions(s, player).filter((a) => a.kind === 'activate' && (a as { object?: ObjectId }).object === source);
const plains = (n: number): string[] => Array(n).fill('Plains') as string[];
/** Answer every decision until the stack is empty and a player has priority: options by label (`option`), objects by name (`objects`), yes to questions. */
const run = (s0: GameState, want: { options?: string[]; objects?: string[]; targets?: unknown[] } = {}): { s: GameState; offered: string[][] } => {
  let s = s0;
  const offered: string[][] = [];
  for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: want.targets ?? [] } as never);
    else if (d.kind === 'chooseOption') {
      const options = (d as unknown as { options: { id: string; label: string }[] }).options;
      offered.push(options.map((o) => o.label));
      const pick = options.find((o) => (want.options ?? []).some((w) => o.label === w || o.id === w)) ?? options[0]!;
      s = answer(s, { kind: 'chooseOption', ids: [pick.id] } as DecisionAnswer);
    } else if (d.kind === 'chooseObjects') {
      const options = (d as unknown as { options: ObjectId[]; min: number }).options;
      offered.push(options.map((id) => defOf(s, id)));
      const pick = options.find((id) => (want.objects ?? []).includes(defOf(s, id)));
      s = answer(s, { kind: 'chooseObjects', ids: pick !== undefined ? [pick] : options.slice(0, (d as unknown as { min: number }).min) } as DecisionAnswer);
    } else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
  }
  return { s, offered };
};

const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };
const attackWith = (s0: GameState, name: string, defender = 'p2'): GameState => declareAttackers(toDeclareAttackers(s0), [[onField(s0, name)!, defender]]);

describe('CR 406.3, 608.2c, 401.4: "{T}, Sacrifice ~: Choose up to seven face-up exiled cards you own. Exile all the cards from your library, then put the chosen cards on top of your library." (Mirror of Fate)', () => {
  const MIRROR = card('Test Fate Glass', 'Artifact', '{T}, Sacrifice this artifact: Choose up to seven face-up exiled cards you own. Exile all the cards from your library, then put the chosen cards on top of your library.');
  const X = ['A', 'B', 'C'].map((x) => card(`Test Relic ${x}`, 'Artifact', ''));
  const start = (): GameState => mpScenario({ defs: [MIRROR, ...X], zones: { p1: { battlefield: ['Test Fate Glass'], exile: ['Test Relic A', 'Test Relic B'] }, p2: { exile: ['Test Relic C'] } } });
  const use = (s0: GameState, pick: string[]): { s: GameState; offered: string[] } => {
    const a = activations(s0, 'p1', onField(s0, 'Test Fate Glass')!);
    expect(a.length).toBe(1);
    let s = act(s0, a[0]!.action as never);
    let offered: string[] = [];
    for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseObjects') {
        const options = (d as unknown as { options: ObjectId[] }).options;
        offered = options.map((id) => defOf(s, id)).sort();
        s = answer(s, { kind: 'chooseObjects', ids: pick.map((n) => options.find((id) => defOf(s, id) === n)!) } as DecisionAnswer);
      } else if (d.kind === 'order') {
        const items = (d as unknown as { items: { id: string }[] }).items;
        s = answer(s, { kind: 'order', ids: pick.map((n) => items.find((x) => defOf(s, x.id) === n)!.id) } as DecisionAnswer);
      } else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return { s, offered };
  };
  it('is full', () => expect(full(MIRROR)).toBe(true));
  it('only your own exiled cards are offered; the library is exiled and the chosen cards are the whole library, in the chosen order', () => {
    const s0 = start();
    const before = s0.zones.library['p1']!.length;
    const { s, offered } = use(s0, ['Test Relic B', 'Test Relic A']);
    expect(offered).toEqual(['Test Relic A', 'Test Relic B']);
    expect(names(s, s.zones.library['p1'])).toEqual(['Test Relic B', 'Test Relic A']);
    expect(names(s, s.zones.exile).filter((n) => n === 'Plains').length).toBe(before);
    expect(names(s, s.zones.exile)).toContain('Test Relic C');
    expect(names(s, s.zones.graveyard['p1'])).toContain('Test Fate Glass');
  });
  it('choosing none exiles the library and leaves it empty; other players\' libraries are untouched', () => {
    const s0 = start();
    const p2 = s0.zones.library['p2']!.length;
    const { s } = use(s0, []);
    expect(s.zones.library['p1']!.length).toBe(0);
    expect(s.zones.library['p2']!.length).toBe(p2);
    expect(names(s, s.zones.exile)).toContain('Test Relic A');
  });
});

describe('CR 608.2c, 208.1, 613.4c: "Whenever ~ attacks, exile the top card of your library. If it\'s a creature card, ~ gets +X/+Y until end of turn, where X is the exiled creature card\'s power and Y is its toughness." (Bioplasm)', () => {
  const OOZE = card('Test Plasm', 'Creature — Ooze', "Whenever this creature attacks, exile the top card of your library. If it's a creature card, this creature gets +X/+Y until end of turn, where X is the exiled creature card's power and Y is its toughness.", ['4', '4']);
  const BIG = card('Test Giant', 'Creature — Giant', '', ['3', '5']);
  const GEM = card('Test Gem', 'Artifact', '');
  /** `top` is the card on top of the library when the Plasm attacks (a filler above it is the turn's draw). */
  const attack = (top: string): GameState => resolveAll(attackWith(mpScenario({ defs: [OOZE, BIG, GEM], zones: { p1: { battlefield: ['Test Plasm'], library: ['Plains', top] } } }), 'Test Plasm'));
  it('is full', () => expect(full(OOZE)).toBe(true));
  it('a creature card exiled from the top gives its power and toughness until end of turn', () => {
    const s = attack('Test Giant');
    expect(names(s, s.zones.exile)).toEqual(['Test Giant']);
    expect(pt(s, onField(s, 'Test Plasm')!)).toBe('7/9');
    const next = passUntil(s, (x) => x.turn.activePlayer === 'p2', "p2's turn", 400);
    expect(pt(next, onField(next, 'Test Plasm')!)).toBe('4/4');
  });
  it('negative: a noncreature card is exiled and gives nothing', () => {
    const s = attack('Test Gem');
    expect(names(s, s.zones.exile)).toEqual(['Test Gem']);
    expect(pt(s, onField(s, 'Test Plasm')!)).toBe('4/4');
  });
});

describe('CR 603.7, 614.1c: "When ~ enters, exile any number of other target permanents you control. Return those cards to the battlefield under their owner\'s control at the beginning of the next end step. If a land enters this way, it enters tapped." (Silver Surfer, Cosmic Voyager)', () => {
  const SURFER = card('Test Voyager', 'Creature — Alien', "When this creature enters, exile any number of other target permanents you control. Return those cards to the battlefield under their owner's control at the beginning of the next end step. If a land enters this way, it enters tapped.", ['3', '3']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const FIELD = card('Test Field', 'Land', '{T}: Add {C}.');
  const KEPT = card('Test Kept', 'Artifact', '');
  const start = (): GameState => mpScenario({ defs: [SURFER, BEAR, FIELD, KEPT], zones: { p1: { hand: ['Test Voyager'], battlefield: ['Test Bear', 'Test Field', 'Test Kept'] } } });
  const cast = (s0: GameState, targets: string[]): GameState => run(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Voyager', 'hand', 'p1') } as never), { targets: targets.map((n) => ({ kind: 'object', id: onField(s0, n)! })) }).s;
  it('is full', () => expect(full(SURFER)).toBe(true));
  it('the targets are exiled, then return at the beginning of the next end step: the land tapped, the creature untapped; an untargeted permanent never leaves', () => {
    const s1 = cast(start(), ['Test Bear', 'Test Field']);
    expect(names(s1, s1.zones.exile).sort()).toEqual(['Test Bear', 'Test Field']);
    expect(onField(s1, 'Test Kept')).toBeDefined();
    const s2 = resolveAll(toStep(s1, 'end'));
    expect(s2.objects[onField(s2, 'Test Field')!]!.tapped).toBe(true);
    expect(s2.objects[onField(s2, 'Test Bear')!]!.tapped).toBe(false);
    expect(names(s2, s2.zones.exile)).toEqual([]);
  });
  it('negative: with no target nothing is exiled and nothing returns', () => {
    const s2 = resolveAll(toStep(cast(start(), []), 'end'));
    expect(names(s2, s2.zones.exile)).toEqual([]);
    expect(s2.objects[onField(s2, 'Test Field')!]!.tapped).toBe(false);
  });
});

describe('CR 608.2c, 202.3, 401.4: "... You put that card onto the battlefield under your control and lose life equal to that permanent\'s mana value. That player puts the rest of the revealed cards on the bottom of their library in a random order." (Jhoira, Weatherlight Corsair)', () => {
  const JHOIRA = card('Test Corsair', 'Legendary Creature — Human Pirate', "Whenever Test Corsair enters or attacks, target opponent reveals cards from the top of their library until they reveal a historic permanent card. You put that card onto the battlefield under your control and lose life equal to that permanent's mana value. That player puts the rest of the revealed cards on the bottom of their library in a random order.", ['2', '2']);
  const RELIC = compileCard({ name: 'Test Old Relic', layout: 'normal', mana_cost: '{4}', type_line: 'Artifact', oracle_text: '', colors: [] } as never);
  const SPELL = card('Test Old Song', 'Legendary Sorcery', 'Draw a card.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const start = (lib: string[]): GameState => mpScenario({ defs: [JHOIRA, RELIC, SPELL, BEAR], zones: { p1: { hand: ['Test Corsair'] }, p2: { library: lib } } });
  const cast = (s0: GameState): GameState => run(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Corsair', 'hand', 'p1') } as never), { targets: [{ kind: 'player', id: 'p2' }] }).s;
  it('is full', () => expect(full(JHOIRA)).toBe(true));
  it('cards are revealed until a historic PERMANENT card (a legendary sorcery is passed over); it enters under your control, you lose its mana value, the rest go to the bottom', () => {
    const s0 = start(['Test Bear', 'Test Old Song', 'Test Old Relic', 'Test Bear']);
    const life = s0.players.find((p) => p.id === 'p1')!.life;
    const size = s0.zones.library['p2']!.length;
    const s = cast(s0);
    expect(s.objects[onField(s, 'Test Old Relic')!]!.controller).toBe('p1');
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(life - 4);
    const lib = names(s, s.zones.library['p2']);
    expect(lib.length).toBe(size - 1);
    expect(lib[0]).toBe('Test Bear'); // the card under the relic is the new top card
    expect(lib.slice(-2).sort()).toEqual(['Test Bear', 'Test Old Song']);
  });
  it('negative: no historic permanent card in the library: the whole library is revealed, nothing enters, no life is lost', () => {
    const s0 = mpScenario({ defs: [JHOIRA, RELIC, SPELL, BEAR], zones: { p1: { hand: ['Test Corsair'] } } });
    const life = s0.players.find((p) => p.id === 'p1')!.life;
    const size = s0.zones.library['p2']!.length;
    const s = cast(s0);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(life);
    expect(s.zones.library['p2']!.length).toBe(size);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1').map((id) => defOf(s, id))).toEqual(['Test Corsair']);
  });
});

describe('CR 401.4, 305.6, 608.2c: "... look at the top X cards of your library, where X is the number of basic land types among lands you control. Put up to one of them on top of your library and the rest on the bottom in a random order. Then if there are five basic land types among lands you control, draw a card." (Nael, Avizoa Aeronaut)', () => {
  const NAEL = card('Test Aeronaut', 'Legendary Creature — Elf Scout', 'Flying\nWhenever Test Aeronaut deals combat damage to a player, look at the top X cards of your library, where X is the number of basic land types among lands you control. Put up to one of them on top of your library and the rest on the bottom in a random order. Then if there are five basic land types among lands you control, draw a card.', ['2', '4']);
  const land = (name: string, types: string): CardDef => card(name, `Land — ${types}`, '');
  const LANDS = [land('Test Isle', 'Island'), land('Test Bog', 'Swamp'), land('Test Peak', 'Mountain'), land('Test Wood', 'Forest')];
  const CARDS = ['A', 'B', 'C', 'D', 'E', 'F'].map((x) => card(`Test Card ${x}`, 'Artifact', ''));
  const LIB = CARDS.map((c) => c.name);
  const hit = (lands: string[], keep: string | null): { s: GameState; offered: string[] } => {
    const s0 = mpScenario({ defs: [NAEL, ...LANDS, ...CARDS], zones: { p1: { battlefield: ['Test Aeronaut', ...lands], library: ['Plains', ...LIB] } } });
    let s = attackWith(s0, 'Test Aeronaut');
    let offered: string[] = [];
    for (let guard = 0; guard < 80 && s.turn.step !== 'main2'; guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'declareBlockers') s = declareBlockers(s, []);
      else if (d.kind === 'chooseObjects') {
        const options = (d as unknown as { options: ObjectId[] }).options;
        offered = options.map((id) => defOf(s, id));
        const pick = keep === null ? undefined : options.find((id) => defOf(s, id) === keep);
        s = answer(s, { kind: 'chooseObjects', ids: pick === undefined ? [] : [pick] } as DecisionAnswer);
      } else s = settle(s);
    }
    return { s, offered };
  };
  it('is full', () => expect(full(NAEL)).toBe(true));
  it('with three basic land types you look at three cards, keep one on top, the other two go to the bottom; no card is drawn', () => {
    const { s, offered } = hit(['Plains', 'Test Isle', 'Test Bog'], 'Test Card B');
    expect(offered.sort()).toEqual(LIB.slice(0, 3));
    const lib = names(s, s.zones.library['p1']);
    expect(lib.slice(0, 4)).toEqual(['Test Card B', 'Test Card D', 'Test Card E', 'Test Card F']);
    expect(lib.slice(-2).sort()).toEqual(['Test Card A', 'Test Card C']);
    expect(handOf(s, 'p1')).toEqual([]);
  });
  it('with five basic land types you look at five cards and then draw a card (the one you kept on top)', () => {
    const { s, offered } = hit(['Plains', 'Test Isle', 'Test Bog', 'Test Peak', 'Test Wood'], 'Test Card E');
    expect(offered.length).toBe(5);
    expect(handOf(s, 'p1')).toEqual(['Test Card E']);
    expect(names(s, s.zones.library['p1'])[0]).toBe('Test Card F');
  });
  it('keeping none puts every looked-at card on the bottom', () => {
    const { s } = hit(['Plains', 'Test Isle'], null);
    const lib = names(s, s.zones.library['p1']);
    expect(lib[0]).toBe('Test Card C');
    expect(lib.slice(-2).sort()).toEqual(['Test Card A', 'Test Card B']);
  });
});
