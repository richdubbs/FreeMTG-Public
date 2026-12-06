/**
 * fix-ci-rules6: Lim-Dûl's Vault (the order of the cards put on the bottom, the cards named with "repeat this process?"), the end of the game in the middle of a
 * spell, the "attack a player other than you" requirement's words, the "Chosen:" line of a filter land. CR cites from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { answer, card, cast, passBoth, scenario } from '../cloud/r4-cost/support';
import { applyAction, compileCard, requirementsFor, type CardDef, type GameState, type OracleCard, type YesNoDecision } from '../../src/index';
import { act, drive, find, mpScenario, pass, passUntil } from '../m12/rules/helpers';
import { act as act2, find as find2, scenario as scenario2 } from '../m3/scenario';

const synthetic = (name: string, type: string, cost: string, text: string): CardDef =>
  compileCard({ name, layout: 'normal', type_line: type, mana_cost: cost, oracle_text: text, colors: [] } as unknown as OracleCard);

describe("Lim-Dûl's Vault", () => {
  const VAULT = card('Test Vault', 'Instant', 'Look at the top five cards of your library. As many times as you choose, you may pay 1 life, put those cards on the bottom of your library in any order, then look at the top five cards of your library. Then shuffle and put the last cards you looked at this way on top in any order.', '{0}');
  const LIB = 'ABCDEFGHIJKLMNO'.split('').map((c) => `Test Card ${c}`);
  const defs = [VAULT, ...LIB.map((n) => card(n, 'Sorcery', '', '{0}'))];
  const resolving = (): GameState => {
    let s: GameState = scenario([], { defs, p1: { hand: ['Test Vault'], library: LIB } });
    s = cast(s, 'Test Vault');
    for (let i = 0; i < 10 && s.pending?.kind === 'priority'; i++) s = passBoth(s);
    return s;
  };
  it('CR 701.20a, 608.2d: "repeat this process?" names the five cards looked at, each time', () => {
    let s = resolving();
    expect(s.pending?.kind).toBe('yesNo');
    expect((s.pending as YesNoDecision).prompt).toBe('Test Vault: repeat this process? Those cards: Test Card A, Test Card B, Test Card C, Test Card D, Test Card E.');
    s = answer(s, { kind: 'yesNo', yes: true });
    s = answer(s, { kind: 'order', ids: (s.pending as { items: { id: string }[] }).items.map((x) => x.id) });
    expect((s.pending as YesNoDecision).prompt).toBe('Test Vault: repeat this process? Those cards: Test Card F, Test Card G, Test Card H, Test Card I, Test Card J.');
  });
  it('CR 400.2: the other player trying to act while the question is open is not told the cards', () => {
    const s = resolving();
    const err = applyAction(s, { type: 'pass', player: 'p2' }).error?.message ?? '';
    expect(err).toMatch(/must first answer/);
    expect(err).not.toMatch(/Test Card/);
    expect(applyAction(s, { type: 'pass', player: 'p1' }).error?.message).toMatch(/Test Card A/);
  });
  it('CR 401.4: the cards go to the bottom in the order chosen (the moves are logged as listed; the order is secret)', () => {
    let s = resolving();
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(s.pending?.kind).toBe('order');
    s = answer(s, { kind: 'order', ids: (s.pending as { items: { id: string }[] }).items.map((x) => x.id).reverse() });
    expect(s.zones.library.p1!.slice(-5).map((id) => s.objects[id]!.defId)).toEqual(['Test Card E', 'Test Card D', 'Test Card C', 'Test Card B', 'Test Card A']);
  });
});

describe('CR 104.1, 104.2: once a player has won, nothing more of the resolving spell happens', () => {
  const WISDOM = synthetic('Test Wisdom', 'Sorcery', '{0}', 'Each player draws a card. You gain 3 life.');
  it('four players: the Laboratory Maniac player wins on their draw; the next player draws nothing and the spell\'s last instruction does not happen', () => {
    let s = mpScenario({ defs: [WISDOM], cards: ['Laboratory Maniac'], zones: { p1: { hand: ['Test Wisdom'] }, p2: { battlefield: ['Laboratory Maniac'] } }, setup: (t) => { for (const id of t.zones.library.p2!) delete t.objects[id]; t.zones.library.p2 = []; } });
    const hands = ['p1', 'p3', 'p4'].map((p) => s.zones.hand[p]!.length);
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Wisdom', 'hand', 'p1') }));
    for (let i = 0; i < 8 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.result).toMatchObject({ winner: 'p2' });
    expect(['p1', 'p3', 'p4'].map((p) => s.zones.hand[p]!.length)).toEqual(hands);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(20);
    // the first line naming the win is the replacement itself ("Laboratory Maniac: Bob would draw a card; Bob wins the game instead."): only the lines after it count
    const won = s.log.findIndex((l) => /wins the game/.test(l.text));
    expect(won).toBeGreaterThanOrEqual(0);
    const after = s.log.slice(won + 1);
    expect(after.some((l) => /draws|would draw|gains|stops resolving|resolves/.test(l.text))).toBe(false);
  });
});

describe('CR 508.1d: the words of "attack a player other than you if able" from a resolved effect', () => {
  const DOOM = synthetic('Test Doom', 'Sorcery', '{0}', 'Until your next turn, creatures your opponents control attack each combat if able and attack a player other than you if able.');
  const BEAR = synthetic('Test Bear', 'Creature — Bear', '{0}', '');
  BEAR.faces[0]!.power = '2'; BEAR.faces[0]!.toughness = '2';
  it('the second requirement names the player it may not attack; the plain one still reads "attacks if able"', () => {
    let s = mpScenario({ players: 4, defs: [DOOM, BEAR], zones: { p1: { hand: ['Test Doom'] }, p2: { battlefield: ['Test Bear'] } } });
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Doom', 'hand', 'p1') }));
    for (let i = 0; i < 8 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    s = passUntil(s, (t) => t.pending?.kind === 'declareAttackers' && t.pending.player === 'p2', 'the declaration of p2');
    const texts = requirementsFor(s, 'attack', 'p2').map((r) => r.text);
    expect(texts).toEqual(['Test Bear attacks if able (an effect of Test Doom).', 'Test Bear attacks a player other than Alice if able (an effect of Test Doom).']);
  });
  it('"attack you if able" (Taunt) in a three-player game names the player it must attack, not the one left out', () => {
    const TAUNT = synthetic('Test Taunt', 'Sorcery', '{0}', "During target player's next turn, creatures that player controls attack you if able.");
    let s = mpScenario({ players: 3, defs: [TAUNT, BEAR], zones: { p1: { hand: ['Test Taunt'] }, p2: { battlefield: ['Test Bear'] } } });
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Taunt', 'hand', 'p1') }));
    if (s.pending?.kind === 'chooseTargets') s = drive(answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never));
    for (let i = 0; i < 8 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    s = passUntil(s, (t) => t.pending?.kind === 'declareAttackers' && t.pending.player === 'p2', 'the declaration of p2');
    expect(requirementsFor(s, 'attack', 'p2').map((r) => r.text)).toEqual(['Test Bear attacks Alice if able (an effect of Test Taunt).']);
  });
});

describe('CR 605.3a: a filter ability in the payment question says what it costs and what one activation adds', () => {
  const HEATH = synthetic('Test Heath', 'Land', '', '{T}: Add {C}.\n{W/B}, {T}: Add {W}{W}, {W}{B}, or {B}{B}.');
  const RECKONER = synthetic('Test Reckoner', 'Sorcery', '{R/W}{R/W}{R/W}', 'Draw a card.');
  it('the filter lists [[W,B],[W,B]] and {W/B}; a plain land lists neither; paying Swamp, then the filter (W), then a Mountain pays {W}{W}{R}', () => {
    const s = scenario2(['Swamp', 'Mountain'], { defs: [HEATH, RECKONER], p1: { hand: ['Test Reckoner'], battlefield: ['Swamp', 'Test Heath', 'Mountain'] } });
    const pay = act2(s, { type: 'cast', player: 'p1', card: find2(s, 'Test Reckoner', 'hand', 'p1') });
    expect(pay.pending?.kind).toBe('payCost');
    const srcs = (pay.pending as { manaSources: { objectId: string; abilityKey: string; adds?: string[][]; manaCost?: string }[] }).manaSources;
    const heath = find2(s, 'Test Heath', 'battlefield');
    const filter = srcs.find((m) => m.objectId === heath && m.manaCost !== undefined)!;
    expect(filter).toMatchObject({ adds: [['W', 'B'], ['W', 'B']], manaCost: '{W/B}' });
    const swamp = srcs.find((m) => m.objectId === find2(s, 'Swamp', 'battlefield'))!;
    expect(swamp.adds).toBeUndefined();
    expect(swamp.manaCost).toBeUndefined();
    const mountain = srcs.find((m) => m.objectId === find2(s, 'Mountain', 'battlefield'))!;
    let t = answer(pay, { kind: 'payCost', auto: false, activations: [{ objectId: swamp.objectId, abilityKey: swamp.abilityKey }, { objectId: filter.objectId, abilityKey: filter.abilityKey, color: 'W' }, { objectId: mountain.objectId, abilityKey: mountain.abilityKey }] });
    if (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true }); // the filter's own {W/B}, from the {B} in the pool
    expect(t.log.some((l) => /pays \{R\/W\}\{R\/W\}\{R\/W\} with (\{W\}\{W\}\{R\}|\{R\}\{W\}\{W\})/.test(l.text))).toBe(true);
  });
});

describe('CR 608.2f, 701.10e: doubling the counters on each creature asks no order', () => {
  const DOUBLE = synthetic('Test Doubling', 'Sorcery', '{0}', 'Double the number of +1/+1 counters on each creature you control.');
  const BEAR = synthetic('Test Cub', 'Creature — Bear', '{0}', '');
  BEAR.faces[0]!.power = '1'; BEAR.faces[0]!.toughness = '1';
  it('three creatures of the caster (two with counters): no order question, each one doubled by its own number', () => {
    const s0 = scenario2([], { defs: [DOUBLE, BEAR], p1: { hand: ['Test Doubling'], battlefield: ['Test Cub', 'Test Cub', 'Test Cub'] } });
    const cubs = s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === 'Test Cub');
    s0.objects[cubs[0]!]!.counters = { '+1/+1': 3 };
    s0.objects[cubs[1]!]!.counters = { '+1/+1': 1 };
    let s = act2(s0, { type: 'cast', player: 'p1', card: find2(s0, 'Test Doubling', 'hand', 'p1') });
    const asked: string[] = [];
    for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) {
      if (s.pending?.kind === 'priority') s = passBoth(s);
      else { asked.push(s.pending!.kind); break; }
    }
    expect(asked).toEqual([]);
    expect(cubs.map((id) => s.objects[id]?.counters?.['+1/+1'] ?? 0)).toEqual([6, 2, 0]);
  });
});

describe('CR 401.4, 701.9a: discarded cards put on top of the library together are ordered by their owner', () => {
  const LENG = synthetic('Test Leng', 'Artifact', '{0}', 'If an effect causes you to discard a card, discard it, but you may put it on top of your library instead of into your graveyard.');
  const DUMP = synthetic('Test Dump', 'Sorcery', '{0}', 'Discard your hand.');
  const A = synthetic('Test Alpha', 'Sorcery', '{0}', 'You gain 1 life.');
  const B = synthetic('Test Beta', 'Sorcery', '{0}', 'You gain 2 life.');
  const C = synthetic('Test Gamma', 'Sorcery', '{0}', 'You gain 3 life.');
  it('three cards kept on top: one order question for the owner, and the order chosen is the order of the library', () => {
    const s0 = scenario2([], { defs: [LENG, DUMP, A, B, C], p1: { hand: ['Test Dump', 'Test Alpha', 'Test Beta', 'Test Gamma'], battlefield: ['Test Leng'] } });
    let s = act2(s0, { type: 'cast', player: 'p1', card: find2(s0, 'Test Dump', 'hand', 'p1') });
    const asked: string[] = [];
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = passBoth(s);
      else if (d.kind === 'yesNo') { asked.push('yesNo'); s = answer(s, { kind: 'yesNo', yes: true }); }
      else if (d.kind === 'order') {
        asked.push(`order:${d.player}`);
        const items = (d as { items: { id: string; label: string }[] }).items;
        expect(items.map((x) => x.label).sort()).toEqual(['Test Alpha', 'Test Beta', 'Test Gamma']);
        const by = (n: string) => items.find((x) => x.label === n)!.id;
        s = answer(s, { kind: 'order', ids: [by('Test Beta'), by('Test Alpha'), by('Test Gamma')] });
      } else throw new Error(`unexpected ${d.kind}`);
    }
    expect(asked).toEqual(['yesNo', 'yesNo', 'yesNo', 'order:p1']);
    expect(s.zones.library.p1!.slice(0, 3).map((id) => s.objects[id]!.defId)).toEqual(['Test Beta', 'Test Alpha', 'Test Gamma']);
  });
});

describe('CR 601.2h: the payment question says Sol Ring adds two mana', () => {
  it('Sol Ring: adds [[C],[C]], no mana cost of its own', () => {
    const s = scenario2(['Sol Ring', 'Forest', 'Grizzly Bears'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Sol Ring', 'Forest'] } });
    const pay = act2(s, { type: 'cast', player: 'p1', card: find2(s, 'Grizzly Bears', 'hand', 'p1') });
    const srcs = (pay.pending as { manaSources: { objectId: string; adds?: string[][]; manaCost?: string }[] }).manaSources;
    const ring = srcs.find((m) => m.objectId === find2(s, 'Sol Ring', 'battlefield'))!;
    expect(ring.adds).toEqual([['C'], ['C']]);
    expect(ring.manaCost).toBeUndefined();
  });
});
