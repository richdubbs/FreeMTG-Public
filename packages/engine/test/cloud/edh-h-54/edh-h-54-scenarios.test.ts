/**
 * edh-h-54 (Commander group F, round edh-h-54): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) is the active player, Bob (p2) the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (unverified).
 *
 *   CR 608.2d, 404.1, 701.24a, 400.3   "Choose three cards in each graveyard. Their owners shuffle those cards into their libraries." (The Three Seasons, chapter III)
 *   CR 603.3d, 601.2c, 303.4f, 400.7   "When enchanted creature dies, its controller chooses target creature one of their opponents controls. Return ~ from its owner's graveyard to the
 *                                       battlefield attached to that creature." (Necrotic Plague)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { act, answer, find, pass, put, scenario } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';
import { card, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const bf = (s: GameState, defId: string, p?: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));
const zone = (s: GameState, z: 'hand' | 'graveyard' | 'library', p: string): string[] => s.zones[z][p]!.map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort(); // the scenario fills libraries with Plains
const LOG = process.env['EDHH54_LOG'] === '1';
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (LOG && p.kind !== 'priority') console.log(p.kind, p.player, JSON.stringify(p).slice(0, 500));
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const targets = (...ids: string[]): DecisionAnswer => ({ kind: 'chooseTargets', targets: ids.map((id) => ({ kind: 'object', id })) } as DecisionAnswer);

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);
const IMP = card('Test Imp', 'Creature — Imp', '', ['1', '1']);
const RELIC = card('Test Relic', 'Artifact', '');
const TOME = card('Test Tome', 'Artifact', '');
const ZAP = card('Test Zap', 'Instant', 'Destroy target creature.');

describe('CR 608.2d, 404.1, 701.24a, 400.3: "Choose three cards in each graveyard. Their owners shuffle those cards into their libraries." (The Three Seasons, chapter III)', () => {
  const TURN = card('Test Turning Year', 'Sorcery', 'Choose three cards in each graveyard. Their owners shuffle those cards into their libraries.');
  const defs = [TURN, BEAR, OGRE, IMP, RELIC, TOME];
  it('is full', () => expect(full(TURN)).toBe(true));
  it('you choose three cards in a graveyard of four and both cards of a graveyard of two; each card goes into its owner\'s library; the unchosen card stays', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Turning Year'], graveyard: ['Test Bear', 'Test Ogre', 'Test Imp', 'Test Relic'] }, p2: { graveyard: ['Test Tome', 'Test Bear'] } });
    const choosers: string[] = [];
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Turning Year', 'hand', 'p1') }), (p, st) => {
      if (p.kind !== 'chooseObjects') return undefined;
      choosers.push(p.player);
      const mine = p.options.filter((id) => st.objects[id]!.owner === 'p1');
      if (mine.length > 0) { expect(p.options.length).toBe(4); return { kind: 'chooseObjects', ids: mine.filter((id) => defOf(st, id) !== 'Test Relic') }; }
      return { kind: 'chooseObjects', ids: p.options.slice(0, Math.max(p.min, Math.min(p.max, p.options.length))) };
    });
    expect(choosers.every((c) => c === 'p1')).toBe(true); // "choose": the controller chooses in every graveyard
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Relic', 'Test Turning Year']);
    expect(zone(s, 'graveyard', 'p2')).toEqual([]);
    expect(zone(s, 'library', 'p1')).toEqual(['Test Bear', 'Test Imp', 'Test Ogre']);
    expect(zone(s, 'library', 'p2')).toEqual(['Test Bear', 'Test Tome']);
  });
  it('fewer than three is not an option when a graveyard has three or more (negative): the choice is exactly three', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Turning Year'], graveyard: ['Test Bear', 'Test Ogre', 'Test Imp', 'Test Relic'] } });
    let seen = false;
    drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Turning Year', 'hand', 'p1') }), (p) => {
      if (p.kind !== 'chooseObjects') return undefined;
      seen = true;
      expect(p.min).toBe(3);
      expect(p.max).toBe(3);
      return undefined;
    });
    expect(seen).toBe(true);
  });
  it('empty graveyards (negative): nothing moves', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Turning Year'] } });
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Turning Year', 'hand', 'p1') }));
    expect(zone(s, 'library', 'p1')).toEqual([]);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Turning Year']);
  });
});

describe('CR 603.3d, 601.2c, 303.4f, 400.7: "When enchanted creature dies, its controller chooses target creature one of their opponents controls. Return ~ from its owner\'s graveyard to the battlefield attached to that creature." (Necrotic Plague)', () => {
  const ROT = card('Test Creeping Rot', 'Enchantment — Aura', "Enchant creature\nWhen enchanted creature dies, its controller chooses target creature one of their opponents controls. Return ~ from its owner's graveyard to the battlefield attached to that creature.");
  const defs = [ROT, BEAR, OGRE, IMP, ZAP];
  /** The Aura (Alice's) on the first creature named `host` that `hostOwner` controls; Alice then destroys that creature. */
  const play = (p1bf: string[], p2bf: string[], host: string, hostOwner: 'p1' | 'p2', pickName?: string): { s: GameState; chooser: string | null; offered: string[] } => {
    const s0 = scenario([], { defs, p1: { battlefield: p1bf, hand: ['Test Zap'] }, p2: { battlefield: p2bf } });
    const hostId = bf(s0, host, hostOwner)[0]!;
    const s1 = tweak(s0, (t) => { t.objects[put(t, 'p1', 'battlefield', 'Test Creeping Rot')]!.attachedTo = hostId; });
    let chooser: string | null = null;
    let offered: string[] = [];
    let first = true;
    const s = drive(act(s1, { type: 'cast', player: 'p1', card: find(s1, 'Test Zap', 'hand', 'p1') }), (p, st) => {
      if (p.kind !== 'chooseTargets') return undefined;
      if (first) { first = false; return targets(hostId); }
      chooser = p.player;
      const legal = JSON.stringify(p);
      offered = st.zones.battlefield.filter((id) => legal.includes(`"${id}"`)).map((id) => `${st.objects[id]!.controller}:${defOf(st, id)}`).sort();
      const pick = st.zones.battlefield.find((id) => legal.includes(`"${id}"`) && (pickName === undefined || defOf(st, id) === pickName))!;
      return targets(pick);
    });
    return { s, chooser, offered };
  };
  it('is full', () => expect(full(ROT)).toBe(true));
  it('your creature dies: you choose a creature an opponent controls (never your own), and the Aura returns attached to it under your control', () => {
    const { s, chooser, offered } = play(['Test Bear', 'Test Imp'], ['Test Ogre'], 'Test Bear', 'p1');
    expect(chooser).toBe('p1');
    expect(offered).toEqual(['p2:Test Ogre']);
    const rot = bf(s, 'Test Creeping Rot')[0]!;
    expect(s.objects[rot]!.attachedTo).toBe(bf(s, 'Test Ogre', 'p2')[0]);
    expect(s.objects[rot]!.controller).toBe('p1');
  });
  it('an opponent\'s enchanted creature dies: that opponent chooses, among the creatures of their opponents (yours)', () => {
    const { s, chooser, offered } = play(['Test Bear', 'Test Imp'], ['Test Ogre'], 'Test Ogre', 'p2', 'Test Imp');
    expect(chooser).toBe('p2');
    expect(offered).toEqual(['p1:Test Bear', 'p1:Test Imp']);
    const rot = bf(s, 'Test Creeping Rot')[0]!;
    expect(s.objects[rot]!.attachedTo).toBe(bf(s, 'Test Imp', 'p1')[0]);
  });
  it('no creature of an opponent (negative, CR 603.3d): the ability has no target and the Aura stays in its owner\'s graveyard', () => {
    const { s, chooser } = play(['Test Bear', 'Test Imp'], [], 'Test Bear', 'p1');
    expect(chooser).toBe(null);
    expect(bf(s, 'Test Creeping Rot')).toEqual([]);
    expect(zone(s, 'graveyard', 'p1')).toContain('Test Creeping Rot');
  });
});
