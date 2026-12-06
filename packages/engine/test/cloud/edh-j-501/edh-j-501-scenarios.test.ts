/**
 * edh-j-501: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). Alice (p1) controls the card under test.
 * CR cites are from memory: unverified.
 *
 *   CR 610.3, 613.1f, 613.4c, 607.2a  "When ~ enters, exile another artifact you control until ~ leaves the battlefield. ~ has all activated and triggered abilities of the exiled card and gets
 *                                      +X/+X, where X is the exiled card's mana value." (Idris, Soul of the TARDIS)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { answer, find, pass } from '../../m3/scenario';
import { attackWith, card, full, pt } from '../cmd3/helpers';
import { mpScenario } from '../../m12/rules/helpers';
import { activate, cast, resolveAll, target } from '../../m5/cr-examples/helpers';

const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const onField = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => defOf(s, id) === name);

describe('CR 610.3, 613.1f, 607.2a: the exiled artifact\'s abilities and mana value go to the card that exiled it', () => {
  const HOST = card('Test Host', 'Creature — Human', 'When ~ enters, exile another artifact you control until ~ leaves the battlefield.\n~ has all activated and triggered abilities of the exiled card and gets +X/+X, where X is the exiled card\'s mana value.', ['1', '1']);
  const GADGET = card('Test Gadget', 'Artifact', '{0}: Draw a card.\nWhenever you gain life, you may draw a card.', undefined, '{3}');
  const TRINKET = card('Test Trinket', 'Artifact', '', undefined, '{1}');
  const play = (field: string[]): GameState => resolveAll(cast(mpScenario({ defs: [HOST, GADGET, TRINKET], zones: { p1: { hand: ['Test Host'], battlefield: field } } }), 'Test Host'), [{ kind: 'chooseObjects', ids: [] }]);
  const exiling = (field: string[], pick: string): GameState => {
    const s0 = mpScenario({ defs: [HOST, GADGET, TRINKET], zones: { p1: { hand: ['Test Host'], battlefield: field } } });
    let s = cast(s0, 'Test Host');
    for (let i = 0; i < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
      const p = s.pending as { kind: string; options?: ObjectId[] };
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options!.filter((id) => defOf(s, id) === pick).slice(0, 1) });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return s;
  };
  it('is full', () => expect(full(HOST)).toBe(true));
  it('exiles the artifact it is told to, gets +X/+X for its mana value and can use its activated ability', () => {
    const s = exiling(['Test Gadget', 'Test Trinket'], 'Test Gadget');
    expect(s.zones.exile.map((id) => defOf(s, id))).toEqual(['Test Gadget']);
    const host = find(s, 'Test Host', 'battlefield', 'p1');
    expect(pt(s, host)).toBe('4/4'); // 1/1 + mana value 3
    const before = s.zones.hand['p1']!.length;
    const after = resolveAll(activate(s, host));
    expect(after.zones.hand['p1']!.length).toBe(before + 1);
  });
  it('a different exiled card gives its own mana value', () => {
    const s = exiling(['Test Gadget', 'Test Trinket'], 'Test Trinket');
    expect(pt(s, find(s, 'Test Host', 'battlefield', 'p1'))).toBe('2/2');
  });
  it('negative: choosing nothing (or no artifact to choose) leaves it a plain 1/1 with no activated ability', () => {
    const s = play([]);
    expect(onField(s, 'Test Host')).toHaveLength(1);
    expect(pt(s, onField(s, 'Test Host')[0]!)).toBe('1/1');
  });
  it('negative: an opponent\'s artifact is not offered (nothing is exiled, no boost)', () => {
    const s0 = mpScenario({ defs: [HOST, GADGET], zones: { p1: { hand: ['Test Host'] }, p2: { battlefield: ['Test Gadget'] } } });
    const s = resolveAll(cast(s0, 'Test Host'));
    expect(s.zones.exile).toHaveLength(0);
    expect(pt(s, onField(s, 'Test Host')[0]!)).toBe('1/1');
  });
});

// ---- Foreboding Steamboat ---------------------------------------------------------------------------------------------------------------------------------------
describe('CR 101.4, 610.3, 607.2a, 608.2c: "each player chooses two nontoken, non-Vehicle creatures they control. Exile them until ~ leaves the battlefield." / "put a card exiled with it into its owner\'s graveyard. If you do, investigate."', () => {
  const BOAT = card('Test Boat', 'Artifact — Vehicle', 'When ~ enters, each player chooses two nontoken, non-Vehicle creatures they control. Exile them until ~ leaves the battlefield.\nWhenever ~ attacks, put a card exiled with it into its owner\'s graveyard. If you do, investigate.', ['3', '3']);
  const SMITE = card('Test Smite', 'Instant', 'Destroy target artifact.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);
  const WOLF = card('Test Wolf', 'Creature — Wolf', '', ['3', '1']);
  /** Answers every choice: each player's picks are the first creatures offered. */
  const drive2 = (s0: GameState, until: (s: GameState) => boolean = () => false): GameState => {
    let s = s0;
    const asked: string[] = [];
    for (let i = 0; i < 60 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
      const p = s.pending as { kind: string; options?: ObjectId[]; objects?: ObjectId[]; min?: number; max?: number };
      if (p.kind === 'priority') { s = pass(s); continue; }
      asked.push(p.kind);
      if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options!.slice(0, p.max ?? 1) });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else throw new Error(`unexpected decision ${p.kind}`);
      if (until(s)) break;
    }
    return s;
  };
  const enter = (field: Record<string, string[]>): GameState => drive2(cast(mpScenario({ defs: [BOAT, BEAR, OGRE, WOLF, SMITE], zones: { p1: { hand: ['Test Boat'], battlefield: field['p1'] ?? [] }, p2: { battlefield: field['p2'] ?? [] } } }), 'Test Boat'));
  it('is full', () => expect(full(BOAT)).toBe(true));
  it('every player exiles two of their own creatures (not the Boat itself); a player with fewer exiles what they have', () => {
    const s = enter({ p1: ['Test Bear', 'Test Ogre', 'Test Wolf'], p2: ['Test Wolf'] });
    const exiled = s.zones.exile.map((id) => `${s.objects[id]!.owner}:${defOf(s, id)}`).sort();
    expect(exiled.filter((x) => x.startsWith('p1')).length).toBe(2);
    expect(exiled.filter((x) => x.startsWith('p2'))).toEqual(['p2:Test Wolf']);
    expect(onField(s, 'Test Boat')).toHaveLength(1);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1')).toHaveLength(2); // the Boat and the one creature kept
  });
  it('when the Boat leaves the battlefield, the exiled creatures come back', () => {
    const s0 = enter({ p1: ['Test Bear', 'Test Ogre'], p2: ['Test Wolf'] });
    expect(s0.zones.exile).toHaveLength(3);
    const withSmite = drive2(cast(mpScenario({ defs: [BOAT, BEAR, OGRE, WOLF, SMITE], zones: { p1: { hand: ['Test Boat', 'Test Smite'], battlefield: ['Test Bear', 'Test Ogre'] }, p2: { battlefield: ['Test Wolf'] } } }), 'Test Boat'));
    const sm = cast(withSmite, 'Test Smite', [target(find(withSmite, 'Test Boat', 'battlefield', 'p1'))]);
    const after = drive2(sm);
    expect(after.zones.exile).toHaveLength(0);
    expect(after.zones.battlefield.map((id) => defOf(after, id)).sort()).toEqual(['Test Bear', 'Test Ogre', 'Test Wolf']);
  });
  it('negative: with nothing to choose, nothing is exiled', () => {
    const s = enter({});
    expect(s.zones.exile).toHaveLength(0);
  });
});

describe('CR 607.2a, 608.2c, 400.3: "Whenever ~ attacks, put a card exiled with it into its owner\'s graveyard. If you do, investigate."', () => {
  const SCOUT = card('Test Scout', 'Creature — Human', 'Haste\nWhen ~ enters, exile the top card of your library.\nWhenever ~ attacks, put a card exiled with it into its owner\'s graveyard. If you do, investigate.', ['2', '2']);
  const FILLER = card('Test Filler', 'Creature — Bear', '', ['1', '1']);
  const clues = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1').length;
  const settle = (s0: GameState): GameState => {
    let s = s0;
    for (let i = 0; i < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
      const p = s.pending as { kind: string; options?: ObjectId[] };
      if (p.kind === 'priority') { s = pass(s); continue; }
      if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options!.slice(0, 1) });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return s;
  };
  const entered = (): GameState => settle(cast(mpScenario({ defs: [SCOUT, FILLER], zones: { p1: { hand: ['Test Scout'], library: ['Test Filler', 'Test Filler'] } } }), 'Test Scout'));
  it('is full', () => expect(full(SCOUT)).toBe(true));
  it('the card it exiled goes to its owner\'s graveyard and you investigate', () => {
    const s0 = entered();
    expect(s0.zones.exile).toHaveLength(1);
    const s = settle(attackWith(s0, [find(s0, 'Test Scout', 'battlefield', 'p1')]));
    expect(s.zones.exile).toHaveLength(0);
    expect((s.zones.graveyard['p1'] ?? []).map((id) => defOf(s, id))).toEqual(['Test Filler']);
    expect(clues(s)).toBe(1);
  });
  it('negative: with nothing exiled with it (it never entered), the attack puts nothing into a graveyard and makes no Clue', () => {
    const s0 = mpScenario({ defs: [SCOUT, FILLER], zones: { p1: { battlefield: ['Test Scout'], graveyard: [] } } });
    const s = settle(attackWith(s0, [find(s0, 'Test Scout', 'battlefield', 'p1')]));
    expect(clues(s)).toBe(0);
    expect(s.zones.graveyard['p1'] ?? []).toHaveLength(0);
  });
});
