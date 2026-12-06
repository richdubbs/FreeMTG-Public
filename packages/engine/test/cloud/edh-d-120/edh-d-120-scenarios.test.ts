/**
 * edh-d-120 (Commander group D, own round 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * the cards' wordings, design 6.10), in four-player games. CR cites from memory (unverified).
 *
 *   CR 602.2b, 303.4, 115.1      "Tap enchanted creature: Target creature other than the creature tapped this way gets +2/+1 until end of turn. Activate only if enchanted
 *                               creature is untapped."
 *   CR 608.2d, 613.4c, 702.1     "{0}: ~ gets -1/-1 and gains your choice of banding, flying, first strike, or trample until end of turn."
 *   CR 608.2c, 608.2d, 400.3     "Target player returns a creature they control to its owner's hand, then repeats this process for an artifact, an enchantment, and a land."
 *   CR 701.26a-b, 608.2c         "Simultaneously untap all tapped creatures and tap all untapped creatures."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, hasKeyword, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; colors?: string[]; keywords?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: opts.keywords ?? [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);

function settle(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 200; guard++) {
    const p = s.pending;
    if (!p) break;
    if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const cast = (s: GameState, name: string): GameState => settle(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }));


// ---- Breaking Wave ----------------------------------------------------------------------------------------------------------------------------------------------

const WAVE = card('Test Wave', 'Sorcery', 'Simultaneously untap all tapped creatures and tap all untapped creatures.');
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const ELK = card('Test Elk', 'Creature — Elk', '', { pt: ['3', '3'], colors: ['G'] });
const RELIC = card('Test Relic', 'Artifact', '');

describe('CR 701.26a-b, 608.2c: "Simultaneously untap all tapped creatures and tap all untapped creatures."', () => {
  const defs = [WAVE, BEAR, ELK, RELIC];
  it('is automated', () => expect(full(WAVE)).toBe(true));
  it('every tapped creature untaps and every untapped creature becomes tapped, whoever controls it; none flips twice; a tapped artifact that is no creature stays tapped', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Wave'], battlefield: [{ name: 'Test Elk', tapped: true }, 'Test Bear', { name: 'Test Relic', tapped: true }] }, p2: { battlefield: [{ name: 'Test Bear', tapped: true }, 'Test Elk', 'Test Relic'] } } } as never);
    const s = cast(s0, 'Test Wave');
    const tapped = (name: string, who: PlayerId): boolean => s.objects[on(s, name, who)[0]!]!.tapped === true;
    expect(tapped('Test Elk', 'p1')).toBe(false);
    expect(tapped('Test Bear', 'p1')).toBe(true);
    expect(tapped('Test Bear', 'p2')).toBe(false);
    expect(tapped('Test Elk', 'p2')).toBe(true);
    expect(tapped('Test Relic', 'p1')).toBe(true); // not a creature (the negative case)
    expect(tapped('Test Relic', 'p2')).toBe(false);
  });
});

// ---- Veteran's Voice --------------------------------------------------------------------------------------------------------------------------------------------

const VOICE = card('Test Voice', 'Enchantment — Aura', 'Enchant creature you control\nTap enchanted creature: Target creature other than the creature tapped this way gets +2/+1 until end of turn. Activate only if enchanted creature is untapped.', { keywords: ['Enchant'] });

describe('CR 602.2b, 303.4, 115.1: "Tap enchanted creature: Target creature other than the creature tapped this way gets +2/+1 until end of turn. Activate only if enchanted creature is untapped."', () => {
  const defs = [VOICE, BEAR, ELK];
  /** p1 casts the Aura on its Elk; returns the state with priority back and the ids. */
  const ready = (): { s: GameState; voice: ObjectId; elk: ObjectId; bear: ObjectId } => {
    let s = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Voice'], battlefield: ['Test Elk', 'Test Bear'] } } });
    const elk = on(s, 'Test Elk', 'p1')[0]!;
    const bear = on(s, 'Test Bear', 'p1')[0]!;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Voice', 'hand', 'p1') });
    if (s.pending?.kind !== 'chooseTargets') throw new Error(`expected the target choice, got ${s.pending?.kind}`);
    s = settle(answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: elk }] as never }));
    const voice = on(s, 'Test Voice', 'p1')[0]!;
    expect(s.objects[voice]!.attachedTo).toBe(elk);
    return { s, voice, elk, bear };
  };
  const offer = (s: GameState, voice: ObjectId) => legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === voice);
  it('is automated', () => expect(full(VOICE)).toBe(true));
  it('the enchanted creature is tapped as the cost and another creature gets +2/+1; then it cannot be activated again while that creature is tapped', () => {
    const { s: s0, voice, elk, bear } = ready();
    const a = offer(s0, voice);
    expect(a).toBeDefined();
    let s = act(s0, a!.action);
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'priority'; guard++) {
      const p = s.pending!;
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] as never });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [elk] });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    s = settle(s);
    expect(s.objects[elk]!.tapped).toBe(true);
    expect(Number(getChars(s, bear).power)).toBe(4);
    expect(Number(getChars(s, bear).toughness)).toBe(3);
    expect(Number(getChars(s, elk).power)).toBe(3);
    expect(offer(s, voice)).toBeUndefined(); // the enchanted creature is tapped (the negative case)
  });
  it('the creature tapped this way is no legal target (the negative case)', () => {
    const { s: s0, voice, elk } = ready();
    let s = act(s0, offer(s0, voice)!.action);
    let refused = false;
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'priority'; guard++) {
      const p = s.pending!;
      if (p.kind === 'chooseTargets') { try { s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: elk }] as never }); } catch { refused = true; } break; }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [elk] });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    expect(refused).toBe(true);
  });
});

// ---- Urza's Avenger ---------------------------------------------------------------------------------------------------------------------------------------------

const AVENGER = card('Test Avenger', 'Artifact Creature — Shapeshifter', '{0}: ~ gets -1/-1 and gains your choice of banding, flying, first strike, or trample until end of turn.', { pt: ['4', '4'] });

describe('CR 608.2d, 613.4c, 702.1: "{0}: ~ gets -1/-1 and gains your choice of banding, flying, first strike, or trample until end of turn."', () => {
  const defs = [AVENGER];
  const activate = (s0: GameState, id: ObjectId, pick: string): GameState => {
    const a = legalActions(s0, 'p1').find((x) => x.kind === 'activate' && x.object === id);
    expect(a).toBeDefined();
    let s = act(s0, a!.action);
    for (let guard = 0; guard < 20; guard++) {
      const p = s.pending;
      if (!p) break;
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseOption') {
        expect(p.options.map((o) => o.label.toLowerCase())).toEqual(['banding', 'flying', 'first strike', 'trample']);
        s = answer(s, { kind: 'chooseOption', ids: [p.options.find((o) => o.label.toLowerCase() === pick)!.id] });
      } else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
    }
    return s;
  };
  it('is automated', () => expect(full(AVENGER)).toBe(true));
  it('each activation is -1/-1 and ONE keyword of your choice, as it resolves; the others are not gained', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Avenger'] } } });
    const id = on(s0, 'Test Avenger', 'p1')[0]!;
    let s = activate(s0, id, 'flying');
    let c = getChars(s, id);
    expect([Number(c.power), Number(c.toughness)]).toEqual([3, 3]);
    expect(hasKeyword(c, 'flying')).toBe(true);
    expect(hasKeyword(c, 'trample')).toBe(false); // the negative case
    expect(hasKeyword(c, 'first strike')).toBe(false);
    s = activate(s, id, 'trample');
    c = getChars(s, id);
    expect([Number(c.power), Number(c.toughness)]).toEqual([2, 2]);
    expect(hasKeyword(c, 'flying')).toBe(true);
    expect(hasKeyword(c, 'trample')).toBe(true);
    expect(hasKeyword(c, 'banding')).toBe(false);
    s = activate(s, id, 'banding');
    expect(hasKeyword(getChars(s, id), 'banding')).toBe(true);
  });
});

// ---- Linessa, Zephyr Mage (the grandeur ability's effect) -------------------------------------------------------------------------------------------------------

const PROCESS = card('Test Process', 'Sorcery', "Target player returns a creature they control to its owner's hand, then repeats this process for an artifact, an enchantment, and a land.");
const CHARM = card('Test Charm', 'Enchantment', '');
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', { pt: ['4', '4'] });

describe('CR 608.2c, 608.2d, 400.3: "Target player returns a creature they control to its owner\'s hand, then repeats this process for an artifact, an enchantment, and a land."', () => {
  const defs = [PROCESS, BEAR, RELIC, CHARM, GOLEM];
  const play = (theirs: string[]): GameState => {
    let s = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Process'], battlefield: ['Test Bear', 'Test Relic'] }, p2: { battlefield: theirs } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Process', 'hand', 'p1') });
    if (s.pending?.kind !== 'chooseTargets') throw new Error(`expected the target choice, got ${s.pending?.kind}`);
    return settle(answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] as never }));
  };
  const names = (s: GameState, zone: 'hand' | 'battlefield'): string[] => (zone === 'hand' ? s.zones.hand['p2']! : Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === 'p2').map((o) => o.id)).map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
  it('is automated', () => expect(full(PROCESS)).toBe(true));
  it('that player returns one creature, one artifact, one enchantment and one land; your own permanents are untouched', () => {
    const s = play(['Test Bear', 'Test Relic', 'Test Charm', 'Plains', 'Plains']);
    expect(names(s, 'hand')).toEqual(['Plains', 'Test Bear', 'Test Charm', 'Test Relic']);
    expect(names(s, 'battlefield')).toEqual(['Plains']);
    expect(on(s, 'Test Bear', 'p1')).toHaveLength(1);
    expect(on(s, 'Test Relic', 'p1')).toHaveLength(1);
  });
  it('a kind the player does not control is skipped (the negative case); an artifact creature returned as the creature is not there for the artifact', () => {
    const s = play(['Test Golem', 'Plains']);
    expect(names(s, 'hand')).toEqual(['Plains', 'Test Golem']);
    expect(names(s, 'battlefield')).toEqual([]);
  });
});
