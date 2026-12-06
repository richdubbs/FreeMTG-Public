/**
 * edh-h-25 (Commander group F, third wave, round edh-h-25): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names and wordings, design 6.10). Alice (p1) controls the card under test. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25, cited from
 * memory: unverified. Scryfall rulings could not be fetched (no network to Scryfall): none is cited.
 *
 *   CR 601.2c, 603.3d, 506.2    "Whenever ~ attacks, put a +1/+1 counter on target creature of defending player's choice." (Erithizon)
 *   CR 601.2c, 601.7a, 707.2    "{4}, {T}: An opponent chooses target creature they control. Create a token that's a copy of that creature. That token gains haste until end of
 *                                turn. Exile the token at the beginning of the next end step." (Echo Chamber)
 *   CR 607.2a, 603.4, 705.1     "At the beginning of your upkeep, if there are four or more creature cards exiled with ~, flip a coin. If you lose the flip, sacrifice ~ and
 *                                return a card exiled with it at random to its owner's hand." (Negative Zone Portal)
 *   CR 701.23a, 701.23b, 201.2  "Exile all cards from target player's graveyard other than basic land cards. For each card exiled this way, search that player's library for all
 *                                cards with the same name as that card and exile them. Then that player shuffles." (Haunting Echoes)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, advanceTo, card, drive, find, full, legal, resolveAll, scenario } from '../r3-cost/support';
import { mpScenario } from '../../m12/rules/helpers';
import { answer, pass } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

const nameOf = (s: GameState, id: string): string => s.objects[id]!.defId;
const on = (s: GameState, name: string, p?: PlayerId): ObjectId | undefined => s.zones.battlefield.find((id) => nameOf(s, id) === name && (p === undefined || s.objects[id]!.controller === p));
const counters = (s: GameState, id: ObjectId): number => s.objects[id]!.counters['+1/+1'] ?? 0;
const zone = (s: GameState, z: 'graveyard' | 'library' | 'hand', p: PlayerId): string[] => s.zones[z][p]!.map((id) => nameOf(s, id)).filter((n) => n !== 'Plains').sort();
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id)).sort();

const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{0}', ['4', '4']);
const IMP = card('Test Imp', 'Creature — Imp', '', '{0}', ['1', '1']);

describe('CR 601.2c, 603.3d, 506.2: "Whenever ~ attacks, put a +1/+1 counter on target creature of defending player\'s choice."', () => {
  const QUILL = card('Test Quillbeast', 'Creature — Beast', 'Whenever Test Quillbeast attacks, put a +1/+1 counter on target creature of defending player\'s choice.', '{0}', ['4', '4']);
  it('is full; the chooser is the defending player', () => {
    expect(full(QUILL)).toBe(true);
    expect(JSON.stringify(QUILL.faces[0]!.abilities)).toContain('"targets":[{"id":"t0","kind":"object","min":1,"max":1,"text":"target creature of defending player\'s choice","filter":{"types":["Creature"]},"chooser":{"ref":"defending"}}]');
  });
  it('two players: the defending player (not you) is asked for the target and may choose their own creature', () => {
    const s0 = scenario([], { defs: [QUILL, BEAR, OGRE], p1: { battlefield: [{ name: 'Test Quillbeast', since: -1 } as never, 'Test Bear'] }, p2: { battlefield: ['Test Ogre'] } });
    let s = declareAttackers(toDeclareAttackers(s0), [[on(s0, 'Test Quillbeast')!]]);
    let asked: string | undefined;
    for (let i = 0; i < 20 && !(s.pending?.kind === 'priority' && s.zones.stack.length === 0); i++) {
      const d = s.pending!;
      if (d.kind === 'chooseTargets') { asked = d.player; s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: on(s, 'Test Ogre')! }] }); }
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else if (d.kind === 'declareBlockers') break;
      else s = pass(s);
    }
    expect(asked).toBe('p2');
    expect(counters(s, on(s, 'Test Ogre')!)).toBe(1);
    expect(counters(s, on(s, 'Test Bear')!)).toBe(0);
  });
  it('four players: the player attacked chooses, not another opponent', () => {
    const s0 = mpScenario({ defs: [QUILL, BEAR, OGRE, IMP], zones: { p1: { battlefield: [{ name: 'Test Quillbeast', since: -1 } as never] }, p2: { battlefield: ['Test Bear'] }, p3: { battlefield: ['Test Ogre'] }, p4: { battlefield: ['Test Imp'] } } });
    let s = toDeclareAttackers(s0);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: on(s, 'Test Quillbeast')!, defender: 'p3' }] });
    let asked: string | undefined;
    for (let i = 0; i < 30 && !(s.pending?.kind === 'priority' && s.zones.stack.length === 0); i++) {
      const d = s.pending!;
      if (d.kind === 'chooseTargets') { asked = d.player; s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: on(s, 'Test Imp')! }] }); }
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else if (d.kind === 'declareBlockers') break;
      else s = act(s, { type: 'pass', player: d.player });
    }
    expect(asked).toBe('p3');
    expect(counters(s, on(s, 'Test Imp')!)).toBe(1);
  });
  it('negative: outside an attack trigger nobody is the defending player: the ability is not automated as a spell or an enters trigger that could be put on the stack with a target', () => {
    const odd = card('Test Oddity', 'Creature — Beast', 'When Test Oddity enters, put a +1/+1 counter on target creature of defending player\'s choice.', '{0}', ['1', '1']);
    const s0 = scenario([], { defs: [odd, BEAR], p1: { hand: ['Test Oddity'], battlefield: ['Test Bear'] }, p2: {} });
    const s = resolveAll(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Oddity', 'hand', 'p1') })));
    expect(counters(s, on(s, 'Test Bear')!)).toBe(0);
    expect(full(odd)).toBe(false); // review: outside an ability triggered by its own attack the reading is not automated
    expect(full(card('Test Oddity Bolt', 'Instant', 'Destroy target creature of defending player\'s choice.'))).toBe(false);
    expect(full(card('Test Oddity Rod', 'Artifact', '{0}: Put a +1/+1 counter on target creature of defending player\'s choice.'))).toBe(false);
  });
});

describe('CR 601.2c, 601.7a: "{4}, {T}: An opponent chooses target creature they control. Create a token that\'s a copy of that creature. ... Exile the token at the beginning of the next end step."', () => {
  const ECHO = card('Test Resonator', 'Artifact', '{4}, {T}: An opponent chooses target creature they control. Create a token that\'s a copy of that creature. That token gains haste until end of turn. Exile the token at the beginning of the next end step. Activate only as a sorcery.');
  const board = (theirs: string[]): GameState => scenario([], { defs: [ECHO, BEAR, OGRE], p1: { battlefield: ['Test Resonator', 'Test Bear', 'Plains', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: theirs } });
  const abilities = (s: GameState) => legal(s, 'p1', 'activate').filter((a) => a.object === on(s, 'Test Resonator') && a.isMana !== true);
  it('is full', () => expect(full(ECHO)).toBe(true));
  it('the opponent chooses among their own creatures; you get a token copy with haste, exiled at the next end step', () => {
    const s0 = board(['Test Ogre', 'Test Bear']);
    const res = on(s0, 'Test Resonator')!;
    let s = act(s0, { type: 'activate', player: 'p1', source: res, ability: activatedAbilities(s0, s0.objects[res]!)[0]!.key });
    let asked: string | undefined;
    let offered: string[] = [];
    for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'chooseTargets') {
        asked = d.player;
        offered = ((d as unknown as { objects?: string[] }).objects ?? []).map((id) => nameOf(s, id)).sort();
        s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: on(s, 'Test Ogre', 'p2')! }] });
      } else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${d.kind}`);
    }
    expect(asked).toBe('p2');
    expect(offered).toEqual(['Test Bear', 'Test Ogre']);
    s = resolveAll(s);
    const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
    expect(token).toBeDefined();
    expect(s.objects[token]!.controller).toBe('p1');
    expect(nameOf(s, token)).toContain('Test Ogre');
    const end = advanceTo(s, 2, 'upkeep');
    expect(end.zones.battlefield.some((id) => end.objects[id]!.kind === 'token')).toBe(false);
  });
  it('negative: the opponent cannot choose your creature; with no creature an opponent controls the ability cannot be activated', () => {
    const s0 = board(['Test Ogre']);
    const res = on(s0, 'Test Resonator')!;
    let s = act(s0, { type: 'activate', player: 'p1', source: res, ability: activatedAbilities(s0, s0.objects[res]!)[0]!.key });
    for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'chooseTargets'; i++) s = answer(s, { kind: 'payCost', auto: true });
    expect(() => answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: on(s, 'Test Bear', 'p1')! }] })).toThrow();
    expect(abilities(board([])).length).toBe(0);
  });
});

describe('CR 701.23a, 701.23b, 201.2: "Exile all cards from target player\'s graveyard other than basic land cards. For each card exiled this way, search that player\'s library for all cards with the same name as that card and exile them. Then that player shuffles."', () => {
  const ECHOES = card('Test Haunting', 'Sorcery', 'Exile all cards from target player\'s graveyard other than basic land cards. For each card exiled this way, search that player\'s library for all cards with the same name as that card and exile them. Then that player shuffles.');
  const HUT = card('Test Hut', 'Land', '');
  const defs = [ECHOES, BEAR, OGRE, IMP, HUT];
  const start = (): GameState => scenario([], { defs, p1: { hand: ['Test Haunting'], library: ['Test Bear'], graveyard: ['Test Bear'] }, p2: { graveyard: ['Test Bear', 'Test Hut', 'Plains'], library: ['Test Bear', 'Test Ogre', 'Test Bear', 'Test Hut', 'Test Imp'], hand: ['Test Bear'] } });
  it('is full', () => expect(full(ECHOES)).toBe(true));
  it('the graveyard is exiled but for basic land cards; every library card with one of those names is found and exiled; other cards, the hand and other players are untouched', () => {
    const s0 = start();
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Haunting', 'hand', 'p1') }), { targets: [[{ kind: 'player', id: 'p2' }]] });
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'chooseObjects') { expect(d.player).toBe('p1'); s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, typeof d.max === 'number' ? d.max : d.options.length) }); }
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else s = pass(s);
    }
    expect(exiled(s)).toEqual(['Test Bear', 'Test Bear', 'Test Bear', 'Test Hut', 'Test Hut']);
    expect(s.zones.graveyard['p2']!.map((id) => nameOf(s, id))).toEqual(['Plains']);
    expect(zone(s, 'library', 'p2')).toEqual(['Test Imp', 'Test Ogre']);
    expect(zone(s, 'hand', 'p2')).toEqual(['Test Bear']);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Bear', 'Test Haunting']);
    expect(zone(s, 'library', 'p1')).toEqual(['Test Bear']);
  });
  it('CR 701.23b: the library is a hidden zone: you may leave cards with those names there', () => {
    const s0 = start();
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Haunting', 'hand', 'p1') }), { targets: [[{ kind: 'player', id: 'p2' }]] });
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [] });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else s = pass(s);
    }
    expect(exiled(s)).toEqual(['Test Bear', 'Test Hut']);
    expect(zone(s, 'library', 'p2')).toEqual(['Test Bear', 'Test Bear', 'Test Hut', 'Test Imp', 'Test Ogre']);
  });
  it('negative: an empty graveyard (or only basic lands): nothing is exiled from the library', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Haunting'] }, p2: { graveyard: ['Plains'], library: ['Test Bear', 'Test Ogre'] } });
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Haunting', 'hand', 'p1') }), { targets: [[{ kind: 'player', id: 'p2' }]] });
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options });
      else s = pass(s);
    }
    expect(exiled(s)).toEqual([]);
    expect(zone(s, 'library', 'p2')).toEqual(['Test Bear', 'Test Ogre']);
  });
});

describe('CR 607.2a, 603.4, 705.1: "... if there are four or more creature cards exiled with ~, flip a coin. If you lose the flip, sacrifice ~ and return a card exiled with it at random to its owner\'s hand."', () => {
  const GATE = card('Test Rift', 'Artifact', '{0}: Exile target card from an opponent\'s graveyard. If it\'s a creature card, draw a card.\nAt the beginning of your upkeep, if there are four or more creature cards exiled with Test Rift, flip a coin. If you lose the flip, sacrifice Test Rift and return a card exiled with it at random to its owner\'s hand.');
  const TRINKET = card('Test Trinket', 'Artifact', '');
  const defs = [GATE, BEAR, OGRE, IMP, TRINKET];
  /** p1 exiles every card of p2's graveyard with the Rift on turn 1, then the game runs to p1's next upkeep (turn 3) and the stack empties. */
  const run = (yard: string[], seed: string): GameState => {
    let s = scenario([], { defs, seed, p1: { battlefield: ['Test Rift'] }, p2: { graveyard: yard } });
    const rift = on(s, 'Test Rift')!;
    for (const _ of yard) {
      const target = s.zones.graveyard['p2']![0]!;
      s = resolveAll(drive(act(s, { type: 'activate', player: 'p1', source: rift, ability: activatedAbilities(s, s.objects[rift]!)[0]!.key }), { targets: [[{ kind: 'object', id: target }]] }));
    }
    expect(s.zones.graveyard['p2']!.length).toBe(0);
    s = advanceTo(s, 3, 'upkeep');
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [d.options[0]!.id] }); // the call of the coin
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else if (d.kind === 'priority') s = pass(s);
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return s;
  };
  const SEEDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  it('is full; the condition counts only the creature cards among the linked cards', () => {
    expect(full(GATE)).toBe(true);
    expect(JSON.stringify(GATE.faces[0]!.abilities)).toContain('"interveningIf":{"cond":"compare","left":{"q":"count","of":{"ref":"each","filter":{"types":["Creature"],"zone":"exile","is":{"ref":"linked","link":"exiled"}}}},"op":">=","right":4}');
  });
  it('four creature cards exiled with it: a lost flip sacrifices it and returns exactly one of those cards to its owner\'s hand; a won flip changes nothing; both happen over some seeds', () => {
    const outcomes = SEEDS.map((seed) => {
      const s = run(['Test Bear', 'Test Ogre', 'Test Imp', 'Test Bear'], seed);
      const lost = on(s, 'Test Rift') === undefined;
      const back = zone(s, 'hand', 'p2');
      if (lost) {
        expect(back.length).toBe(1);
        expect(['Test Bear', 'Test Ogre', 'Test Imp']).toContain(back[0]);
        expect(exiled(s).length).toBe(3);
        expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Rift']);
      } else {
        expect(back).toEqual([]);
        expect(exiled(s).length).toBe(4);
      }
      return lost;
    });
    expect(outcomes.includes(true)).toBe(true);
    expect(outcomes.includes(false)).toBe(true);
  });
  it('negative: three creature cards and a noncreature card exiled with it: the ability never triggers, whatever the coin would say', () => {
    for (const seed of SEEDS) {
      const s = run(['Test Bear', 'Test Ogre', 'Test Imp', 'Test Trinket'], seed);
      expect(on(s, 'Test Rift')).toBeDefined();
      expect(exiled(s).length).toBe(4);
      expect(zone(s, 'hand', 'p2')).toEqual([]);
    }
  });
});
