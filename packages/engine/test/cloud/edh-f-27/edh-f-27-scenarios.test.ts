/**
 * Commander group F, round edh-f-27: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (wordings invented,
 * design 6.10), 4-player games, each with its negative cases.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId } from '../../../src/index';
import { act, answer, find, mpScenario, pass, passUntil } from '../../m12/rules/helpers';
import { card, full, resolveAll, settle } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';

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

void compileCard; void declareAttackers; void declareBlockers; void toDeclareAttackers; void toDeclareBlockers; void plains; void toStep; void passUntilPriority; void castAs; void resolveAll; void settle; void passUntil;

describe('CR 608.2c, 701.24a, 601.2: "The owner of target nonenchantment permanent shuffles it into their library, then exiles the top card of their library. If it\'s a land card, they put it onto the battlefield. Otherwise, they may cast it without paying its mana cost." (Audacious Swap)', () => {
  const SWAP = card('Test Bold Trade', 'Instant', "The owner of target nonenchantment permanent shuffles it into their library, then exiles the top card of their library. If it's a land card, they put it onto the battlefield. Otherwise, they may cast it without paying its mana cost.");
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);
  const AURA = card('Test Ward', 'Enchantment', '');
  /** p1 casts it on p2's permanent `name`; p2's library holds only `lib` (so the shuffled card or one of `lib` is exiled). */
  const swap = (name: string, lib: string[], yes = true): GameState => {
    const s0 = mpScenario({ defs: [SWAP, OGRE, AURA], zones: { p1: { hand: ['Test Bold Trade'] }, p2: { battlefield: [name] } }, setup: (s) => { for (const id of s.zones.library['p2']!) delete s.objects[id]; s.zones.library['p2'] = []; } });
    void lib;
    return run(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bold Trade', 'hand', 'p1') } as never), { targets: [{ kind: 'object', id: onField(s0, name)! }], options: [yes ? 'yes' : 'no'] }).s;
  };
  it('is full', () => expect(full(SWAP)).toBe(true));
  it('with an empty library the shuffled creature card is itself the top card: its owner exiles it and may cast it for free (it is back under its owner\'s control)', () => {
    const s = swap('Test Ogre', []);
    const ogre = onField(s, 'Test Ogre')!;
    expect(ogre).toBeDefined();
    expect(s.objects[ogre]!.controller).toBe('p2');
    expect(s.zones.library['p2']!.length).toBe(0);
  });
  it('a land shuffled into an empty library comes back onto the battlefield under its owner\'s control without being cast', () => {
    const s = swap('Plains', []);
    expect(s.zones.battlefield.filter((id) => defOf(s, id) === 'Plains' && s.objects[id]!.controller === 'p2').length).toBe(1);
    expect(names(s, s.zones.exile)).toEqual([]);
  });
  it('negative: an enchantment is not a legal target', () => {
    const s0 = mpScenario({ defs: [SWAP, OGRE, AURA], zones: { p1: { hand: ['Test Bold Trade'] }, p2: { battlefield: ['Test Ward'] } } });
    expect(() => run(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bold Trade', 'hand', 'p1') } as never), { targets: [{ kind: 'object', id: onField(s0, 'Test Ward')! }] })).toThrow();
  });
});

describe('CR 401.4, 701.23a, 701.23d: "Target opponent puts the cards from their hand on top of their library. Search that player\'s library for that many cards. That player puts those cards into their hand, then shuffles." (Jester\'s Mask)', () => {
  const MASK = card('Test Fool Mask', 'Artifact', "{T}, Sacrifice this artifact: Target opponent puts the cards from their hand on top of their library. Search that player's library for that many cards. That player puts those cards into their hand, then shuffles.");
  const CARDS = ['A', 'B', 'C', 'D'].map((x) => card(`Test Card ${x}`, 'Artifact', ''));
  const mask = (hand: string[], lib: string[], give: string[]) => {
    const s0 = mpScenario({ defs: [MASK, ...CARDS], zones: { p1: { battlefield: ['Test Fool Mask'] }, p2: { hand, library: lib } } });
    const a = activations(s0, 'p1', onField(s0, 'Test Fool Mask')!);
    expect(a.length).toBe(1);
    let s = act(s0, a[0]!.action as never);
    const searchers: string[] = [];
    let offered: string[] = [];
    for (let guard = 0; guard < 80 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer);
      else if (d.kind === 'chooseObjects') {
        const options = (d as unknown as { options: ObjectId[] }).options;
        searchers.push(d.player);
        offered = options.map((id) => defOf(s, id));
        const ids = give.map((n) => options.find((id) => defOf(s, id) === n)).filter((x): x is ObjectId => x !== undefined);
        s = answer(s, { kind: 'chooseObjects', ids } as DecisionAnswer);
      } else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return { s, searchers, offered };
  };
  it('is full', () => expect(full(MASK)).toBe(true));
  it('the opponent\'s two cards go into their library; you search it for exactly two cards (their old hand is among the choices) and those become their hand', () => {
    const { s, searchers, offered } = mask(['Test Card A', 'Test Card B'], ['Test Card C', 'Test Card D'], ['Test Card C', 'Test Card A']);
    expect(searchers).toContain('p1');
    expect(offered).toEqual(expect.arrayContaining(['Test Card A', 'Test Card B', 'Test Card C', 'Test Card D']));
    expect(handOf(s, 'p2')).toEqual(['Test Card A', 'Test Card C']);
    expect(names(s, s.zones.library['p2'])).toEqual(expect.arrayContaining(['Test Card B', 'Test Card D']));
    expect(names(s, s.zones.graveyard['p1'])).toContain('Test Fool Mask');
  });
  it('negative: choosing fewer cards than the hand held is refused (exactly that many)', () => {
    expect(() => mask(['Test Card A', 'Test Card B'], ['Test Card C', 'Test Card D'], ['Test Card C'])).toThrow();
  });
  it('negative: an empty hand: nothing is searched for and the hand stays empty', () => {
    const { s } = mask([], ['Test Card C', 'Test Card D'], ['Test Card C']);
    expect(handOf(s, 'p2')).toEqual([]);
  });
});

const castableFromExile = (s: GameState, name: string): boolean => {
  const id = s.zones.exile.find((x) => defOf(s, x) === name);
  return id !== undefined && legalActions(s, 'p1').some((a) => (a.kind === 'cast' || a.kind === 'playLand') && ((a as { card?: ObjectId }).card === id || (a as { object?: ObjectId }).object === id));
};

describe('CR 608.2c, 406.1, 611.2a: "When ~ dies, exile it. If you do, exile the top card of your library. Until the end of your next turn, you may play one of those cards." (Flameskull)', () => {
  const SKULL = card('Test Burning Skull', 'Creature — Skeleton', "Flying\nThis creature can't block.\nWhen this creature dies, exile it. If you do, exile the top card of your library. Until the end of your next turn, you may play one of those cards.", ['3', '1']);
  const GEM = card('Test Gem', 'Artifact', '');
  const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
  const died = (): GameState => {
    const s0 = mpScenario({ defs: [SKULL, GEM, DOOM], zones: { p1: { battlefield: ['Test Burning Skull'], hand: ['Test Doom'], library: ['Plains', 'Test Gem'] } } });
    return run(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Doom', 'hand', 'p1') } as never), { targets: [{ kind: 'object', id: onField(s0, 'Test Burning Skull')! }] }).s;
  };
  it('is full', () => expect(full(SKULL)).toBe(true));
  it('it and the top card of your library are exiled, and either may be played', () => {
    const s = died();
    expect(names(s, s.zones.exile).sort()).toEqual(['Test Burning Skull', 'Test Gem']);
    expect(castableFromExile(s, 'Test Burning Skull')).toBe(true);
    expect(castableFromExile(s, 'Test Gem')).toBe(true);
  });
  it('playing one of them uses the permission up: the other can no longer be played', () => {
    const s = died();
    const gem = s.zones.exile.find((x) => defOf(s, x) === 'Test Gem')!;
    const s1 = run(act(s, { type: 'cast', player: 'p1', card: gem } as never)).s;
    expect(onField(s1, 'Test Gem')).toBeDefined();
    expect(castableFromExile(s1, 'Test Burning Skull')).toBe(false);
  });
  it('negative: a creature that was not exiled as it died (it left the graveyard first) exiles no top card', () => {
    const SCOUR = card('Test Scour', 'Instant', 'Exile target card from a graveyard.');
    const s0 = mpScenario({ defs: [SKULL, GEM, DOOM, SCOUR], zones: { p1: { battlefield: ['Test Burning Skull'], hand: ['Test Doom', 'Test Scour'], library: ['Plains', 'Test Gem'] } } });
    // destroy it, and with its trigger on the stack exile the card from the graveyard: the trigger then finds no card to exile ("if you do" fails)
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Doom', 'hand', 'p1') } as never), { targets: [{ kind: 'object', id: onField(s0, 'Test Burning Skull')! }] } as never);
    s = passUntil(s, (x) => x.zones.graveyard['p1']!.some((id) => defOf(x, id) === 'Test Burning Skull') && x.zones.stack.length > 0 && x.pending?.kind === 'priority' && x.pending.player === 'p1', 'the dies trigger on the stack', 40);
    const dead = s.zones.graveyard['p1']!.find((id) => defOf(s, id) === 'Test Burning Skull')!;
    s = run(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Scour', 'hand', 'p1') } as never), { targets: [{ kind: 'object', id: dead }] } as never)).s;
    expect(names(s, s.zones.exile)).toEqual(['Test Burning Skull']);
    expect(defOf(s, s.zones.library['p1']![0]!)).toBe('Test Gem');
    expect(castableFromExile(s, 'Test Burning Skull')).toBe(false);
  });
});

describe('CR 608.2c, 406.1, 401.4: "... Then put the exiled instant and sorcery cards that weren\'t cast this way into your hand and the rest on the bottom of your library in a random order." (Muse Vortex)', () => {
  const xcard = (name: string, cost: string, type: string, text: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [] } as never);
  const VORTEX = xcard('Test Idea Storm', '{X}', 'Sorcery', "Exile the top X cards of your library. You may cast an instant or sorcery spell with mana value X or less from among them without paying its mana cost. Then put the exiled instant and sorcery cards that weren't cast this way into your hand and the rest on the bottom of your library in a random order.");
  const BOLT = xcard('Test Spark', '{1}', 'Instant', 'You gain 3 life.');
  const RITE = xcard('Test Rite', '{2}', 'Sorcery', 'You gain 5 life.');
  const HUGE = xcard('Test Huge Spell', '{9}', 'Sorcery', 'You gain 20 life.');
  const GEM = xcard('Test Gem', '{1}', 'Artifact', '');
  const vortex = (castName: string | null) => {
    const s0 = mpScenario({ defs: [VORTEX, BOLT, RITE, HUGE, GEM], zones: { p1: { hand: ['Test Idea Storm'], battlefield: plains(4), library: ['Plains', 'Test Spark', 'Test Rite', 'Test Huge Spell', 'Test Gem'] } } });
    const life = s0.players.find((p) => p.id === 'p1')!.life;
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Idea Storm', 'hand', 'p1') } as never);
    let offered: string[] = [];
    for (let guard = 0; guard < 80 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 4 } as never);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: castName !== null });
      else if (d.kind === 'chooseObjects') {
        const options = (d as unknown as { options: ObjectId[] }).options;
        offered = options.map((id) => defOf(s, id)).sort();
        const pick = castName === null ? undefined : options.find((id) => defOf(s, id) === castName);
        s = answer(s, { kind: 'chooseObjects', ids: pick === undefined ? [] : [pick] } as DecisionAnswer);
      } else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer);
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return { s, offered, gained: s.players.find((p) => p.id === 'p1')!.life - life };
  };
  it('is full', () => expect(full(VORTEX)).toBe(true));
  it('X = 4: only instants and sorceries with mana value 4 or less are offered; the one cast resolves, the other exiled instants and sorceries go to your hand, the rest to the bottom', () => {
    const { s, offered, gained } = vortex('Test Rite');
    expect(offered).toEqual(['Test Rite', 'Test Spark']);
    expect(gained).toBe(5);
    expect(handOf(s, 'p1')).toEqual(['Test Huge Spell', 'Test Spark']);
    expect(defOf(s, s.zones.library['p1']!.at(-1)!)).toBe('Test Gem');
    expect(names(s, s.zones.exile)).toEqual([]);
    expect(names(s, s.zones.graveyard['p1']).sort()).toEqual(['Test Idea Storm', 'Test Rite']);
  });
  it('negative: casting nothing puts every exiled instant and sorcery card into your hand', () => {
    const { s, gained } = vortex(null);
    expect(gained).toBe(0);
    expect(handOf(s, 'p1')).toEqual(['Test Huge Spell', 'Test Rite', 'Test Spark']);
    expect(defOf(s, s.zones.library['p1']!.at(-1)!)).toBe('Test Gem');
  });
});

describe('CR 701.23a, 303.4f, 608.2c: "When ~ enters, search your library for an Aura card that could enchant it. If ~ is still on the battlefield, put that Aura card onto the battlefield attached to it. Otherwise, reveal the Aura card and put it into your hand. Then shuffle." (Auratouched Mage)', () => {
  const MAGE = card('Test Aura Seeker', 'Creature — Human Wizard', 'When this creature enters, search your library for an Aura card that could enchant it. If this creature is still on the battlefield, put that Aura card onto the battlefield attached to it. Otherwise, reveal the Aura card and put it into your hand. Then shuffle.', ['3', '3']);
  const WINGS = card('Test Wings', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has flying.');
  const LANDAURA = card('Test Growth', 'Enchantment — Aura', 'Enchant land\nEnchanted land has "{T}: Add {G}{G}."');
  const GEM = card('Test Gem', 'Artifact', '');
  const enter = (lib: string[]) => {
    const s0 = mpScenario({ defs: [MAGE, WINGS, LANDAURA, GEM], zones: { p1: { hand: ['Test Aura Seeker'], library: ['Plains', ...lib] } } });
    return run(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Aura Seeker', 'hand', 'p1') } as never), { objects: ['Test Wings', 'Test Growth'] });
  };
  it('is full', () => expect(full(MAGE)).toBe(true));
  it('only an Aura that could enchant it is offered; it enters attached to the Mage', () => {
    const { s, offered } = enter(['Test Wings', 'Test Growth', 'Test Gem']);
    expect(offered.flat()).toContain('Test Wings');
    expect(offered.flat()).not.toContain('Test Growth');
    expect(offered.flat()).not.toContain('Test Gem');
    const wings = onField(s, 'Test Wings')!;
    expect(s.objects[wings]!.attachedTo).toBe(onField(s, 'Test Aura Seeker'));
  });
  it('the Mage destroyed with its trigger on the stack: an Aura that could have enchanted it (last known information) is found, revealed and put into your hand (review finding)', () => {
    const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
    const s0 = mpScenario({ defs: [MAGE, WINGS, LANDAURA, GEM, DOOM], zones: { p1: { hand: ['Test Aura Seeker', 'Test Doom'], library: ['Plains', 'Test Wings', 'Test Growth', 'Test Gem'] } } });
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Aura Seeker', 'hand', 'p1') } as never));
    s = passUntil(s, (x) => onField(x, 'Test Aura Seeker') !== undefined && x.zones.stack.length > 0 && x.pending?.kind === 'priority' && x.pending.player === 'p1', 'the enters trigger on the stack', 40);
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Doom', 'hand', 'p1') } as never), { targets: [{ kind: 'object', id: onField(s, 'Test Aura Seeker')! }] } as never);
    const { s: end, offered } = run(s, { objects: ['Test Wings', 'Test Growth'] });
    expect(onField(end, 'Test Aura Seeker')).toBeUndefined();
    expect(offered.flat()).not.toContain('Test Growth');
    expect(handOf(end, 'p1')).toEqual(['Test Wings']);
    expect(onField(end, 'Test Wings')).toBeUndefined();
  });
  it('negative: with no Aura that could enchant it nothing enters (an "enchant land" Aura stays in the library)', () => {
    const { s } = enter(['Test Growth', 'Test Gem']);
    expect(onField(s, 'Test Growth')).toBeUndefined();
    expect(handOf(s, 'p1')).toEqual([]);
  });
});
