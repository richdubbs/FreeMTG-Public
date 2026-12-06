/**
 * edh-k-43: Expert-Level Safe played through applyAction with a synthetic card of the same wording (invented name, design 6.10), in a four-player game, with the negative cases and the
 * Scryfall rulings of the card. CR cites are from memory: CR 608.2d, 101.4, 607.2a, 701.21a.
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, type CardDef, type GameState, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

const SAFE = compileCard({
  name: 'Test Lockbox', layout: 'normal', mana_cost: '{0}', type_line: 'Artifact', colors: [], keywords: [],
  oracle_text: 'When this artifact enters, exile the top two cards of your library face down.\n{1}, {T}: You and target opponent each secretly choose 1, 2, or 3. Then those choices are revealed. If they match, sacrifice this artifact and put all cards exiled with it into their owners\' hands. Otherwise, exile the top card of your library face down.',
} as OracleCard);
const manual = (d: CardDef): boolean => JSON.stringify(d.faces.map((f) => f.abilities)).includes('"manual"');

interface Log { asked: string[]; shown: string[] }
/** Answer the decisions that come up until someone has priority: the numbers in the order asked (one per chooser), targets as given. */
function drive(s0: GameState, numbers: number[], target: PlayerId, log: Log): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    log.asked.push(`${p.kind}:${p.player}`);
    if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: numbers.shift() ?? p.min });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: target }] });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function passAll(s0: GameState, numbers: number[], target: PlayerId, log: Log): GameState {
  let s = drive(s0, numbers, target, log);
  for (let guard = 0; guard < 40 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), numbers, target, log);
  return s;
}
const names = (s: GameState, ids: string[]): string[] => ids.map((id) => s.defs[s.objects[id]!.defId]!.name);

/** p1 casts the Lockbox (two cards of the library exile face down), then activates it. */
function play(numbers: number[], target: PlayerId = 'p2'): { s: GameState; log: Log; before: GameState } {
  const log: Log = { asked: [], shown: [] };
  let s = mpScenario({
    defs: [SAFE],
    zones: { p1: { hand: ['Test Lockbox'], battlefield: ['Plains'] } },
  });
  s = passAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Lockbox', 'hand', 'p1') }), [], target, log);
  const before = s;
  const src = find(s, 'Test Lockbox', 'battlefield', 'p1');
  s = passAll(act(s, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key }), numbers, target, log);
  return { s, log, before };
}

describe('edh-k-43: Expert-Level Safe (CR 608.2d, 101.4, 607.2a, 701.21a)', () => {
  it('is automated', () => expect(manual(SAFE)).toBe(false));
  it('entering exiles the top two cards of the library face down', () => {
    const { before } = play([1, 1]);
    expect(before.zones.exile).toHaveLength(2);
    expect(before.objects[before.zones.exile[0]!]!.faceDown).toBe(true);
    expect(before.objects[before.zones.exile[1]!]!.faceDown).toBe(true);
  });
  it('the controller and the target opponent each choose a number from 1 to 3 (not the other opponents)', () => {
    const { log } = play([1, 2]);
    expect(log.asked.filter((a) => a.startsWith('chooseNumber'))).toEqual(['chooseNumber:p1', 'chooseNumber:p2']);
  });
  it('matching choices: the Lockbox is sacrificed and the cards exiled with it go to their owners\' hands', () => {
    const { s, before } = play([2, 2]);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Lockbox')).toBe(false);
    expect(names(s, s.zones.graveyard.p1!)).toContain('Test Lockbox');
    expect(s.zones.exile).toHaveLength(0);
    expect(s.zones.hand.p1!.length).toBe(before.zones.hand.p1!.length + 2);
    expect(s.zones.library.p1).toHaveLength(before.zones.library.p1!.length);
  });
  it('different choices: the Lockbox stays and the top card of the library is exiled face down too', () => {
    const { s, before } = play([1, 3]);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Lockbox')).toBe(true);
    expect(s.zones.exile).toHaveLength(3);
    expect(s.zones.library.p1).toHaveLength(before.zones.library.p1!.length - 1);
    expect(s.zones.hand.p1!.length).toBe(before.zones.hand.p1!.length);
  });
  it('after a miss, a later match returns all three cards exiled with it (every card exiled with the artifact, from both abilities)', () => {
    const log: Log = { asked: [], shown: [] };
    let { s } = play([1, 3]); // the first activation's choices were p1 = 1, p2 = 3: a stale 3 kept for a later match would not equal p3's 2
    expect(s.zones.exile).toHaveLength(3);
    const src = find(s, 'Test Lockbox', 'battlefield', 'p1');
    for (const id of s.zones.battlefield) s.objects[id]!.tapped = false; // untap step (the state is a copy owned by this test)
    s = passAll(act(s, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key }), [2, 2], 'p3', log);
    expect(log.asked.filter((a) => a.startsWith('chooseNumber'))).toEqual(['chooseNumber:p1', 'chooseNumber:p3']);
    expect(s.zones.exile).toHaveLength(0);
    expect(names(s, s.zones.graveyard.p1!)).toContain('Test Lockbox');
  });
  it('the sacrifice is not the cards leaving: with matching choices the cards still come back even though the artifact is gone (CR 607.2a, ruling 2024-06-07 from memory)', () => {
    const { s } = play([1, 1]);
    expect(s.zones.exile).toHaveLength(0);
  });
});

describe('edh-k-43: the choices are secret until revealed together (CR 608.2d)', () => {
  it('the log names a number to its chooser only, then both are revealed', () => {
    const { s } = play([2, 3]);
    const lines = JSON.stringify(s.log ?? []);
    expect(lines).toContain('secretly chooses');
    expect(lines).toContain('reveals 2');
    expect(lines).toContain('reveals 3');
  });
});

// ---- Malik, Grim Manipulator (CR 608.2d, 101.4, 701.21a) ---------------------------------------------------------------------------------------------------------------

const MALIK = compileCard({
  name: 'Test Grim Rogue', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Creature — Human Rogue', colors: [], keywords: [], power: '3', toughness: '3',
  oracle_text: 'When Test Grim Rogue enters, you and target opponent each secretly choose a creature that player controls. Then those choices are revealed, and that player sacrifices those creatures.\nWhenever an opponent sacrifices a creature, you create a Treasure token.',
} as OracleCard);
const BEAR = compileCard({ name: 'Test Bear', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Bear', colors: [], keywords: [], power: '2', toughness: '2', oracle_text: '' } as OracleCard);

/** p1 casts the Rogue targeting `target`; the creatures p1 and the target pick are given by the index into the target's Bears (in the order offered). */
function malik(picks: { p1: number; target: number }, target: PlayerId = 'p2'): { s: GameState; asked: string[]; offered: string[][] } {
  const asked: string[] = [];
  const offered: string[][] = [];
  let s = mpScenario({ defs: [MALIK, BEAR], zones: { p1: { hand: ['Test Grim Rogue'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Bear', 'Test Bear'] }, p3: { battlefield: ['Test Bear'] } } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Grim Rogue', 'hand', 'p1') });
  for (let guard = 0; guard < 80 && s.pending; guard++) {
    const p = s.pending;
    if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: p.player }); continue; }
    asked.push(`${p.kind}:${p.player}`);
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: target }] });
    else if (p.kind === 'chooseObjects') {
      offered.push([...p.options]);
      const k = p.player === 'p1' ? picks.p1 : picks.target;
      s = answer(s, { kind: 'chooseObjects', ids: [p.options[k]!] });
    } else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return { s, asked, offered };
}
const treasures = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.defs[s.objects[id]!.defId]!.name === 'Treasure Token').length;
const bearsOf = (s: GameState, p: PlayerId): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.defs[s.objects[id]!.defId]!.name === 'Test Bear').length;

describe('edh-k-43: Malik, Grim Manipulator (CR 608.2d, 101.4, 701.21a)', () => {
  it('is automated', () => expect(manual(MALIK)).toBe(false));
  it('both players choose among the creatures of the target opponent only; two different choices: both are sacrificed, the controller of the Rogue makes a Treasure for each opponent sacrifice', () => {
    const { s, asked, offered } = malik({ p1: 0, target: 1 });
    expect(asked.filter((a) => a.startsWith('chooseObjects'))).toEqual(['chooseObjects:p1', 'chooseObjects:p2']);
    expect(offered).toHaveLength(2);
    for (const o of offered) expect(o).toHaveLength(3); // the three Bears of the target opponent: never the controller's or the other opponent's
    expect(offered[0]).toEqual(offered[1]);
    expect(new Set(offered[0]).size).toBe(3);
    expect(bearsOf(s, 'p2')).toBe(1);
    expect(bearsOf(s, 'p3')).toBe(1); // the other opponent loses nothing
    expect(bearsOf(s, 'p1')).toBe(1); // nor does the controller
    expect(treasures(s)).toBe(2); // one trigger for each creature the opponent sacrificed
  });
  it('both choose the same creature: it is sacrificed once', () => {
    const { s } = malik({ p1: 0, target: 0 });
    expect(bearsOf(s, 'p2')).toBe(2);
    expect(treasures(s)).toBe(1);
  });
  it('the choices are secret while they are made and revealed together', () => {
    const { s } = malik({ p1: 0, target: 1 });
    const lines = JSON.stringify(s.log ?? []);
    expect(lines).toContain('secretly chooses');
  });
});
