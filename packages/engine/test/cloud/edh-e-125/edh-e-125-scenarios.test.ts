/**
 * edh-e-125 (Commander group E, lists edh-e-99/-101/-106 leftovers): the round's readings played through the engine with synthetic cards compiled by the game's default
 * compiler (invented names and wordings, design 6.10), in four-player games. Each test is named after the rule it checks, with its negative case.
 *
 *   CR 701.9a, 608.2c, 202.3, 119.3  "Each opponent discards a card. Each player who discarded a card with the greatest mana value among cards discarded this way loses life equal to that mana value."
 */
import { mpScenario, lifeOf } from '../../m12/rules/helpers';

import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, getChars, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}', pt?: [string, string], colors: string[] = []): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const pl = (id: PlayerId): TargetChoice => ({ kind: 'player', id } as never);
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name && (p === undefined || s.objects[id]!.controller === p));
const inZone = (s: GameState, z: 'hand' | 'graveyard' | 'library', p: PlayerId): string[] => s.zones[z][p]!.map((id) => nameOf(s, id));
const pt = (s: GameState, id: ObjectId): string => `${String(getChars(s, id).power)}/${String(getChars(s, id).toughness)}`;

interface Policy {
  /** yes/no answers by the asked player (default no). */
  yes?: Partial<Record<PlayerId, boolean>>;
  /** targets for the next target decisions, in order. */
  targets?: TargetChoice[][];
  /** objects chosen by the asked player: card names in order of preference (default: the first options). */
  pick?: Partial<Record<PlayerId, string[]>>;
  /** numbers (default the minimum). */
  asked?: string[];
}
/** Answer every decision until priority comes back with an empty stack or the stack is just passed; records what was asked. */
function settle(s0: GameState, pol: Policy = {}): GameState {
  let s = s0;
  const targets = [...(pol.targets ?? [])];
  for (let g = 0; g < 200; g++) {
    const p = s.pending as { kind: string; player: PlayerId; options?: ObjectId[]; min?: number; max?: number } | undefined;
    if (p && p.kind !== 'priority') {
      pol.asked?.push(`${p.player}:${p.kind}`);
      if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: pol.yes?.[p.player] ?? false });
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: targets.shift() ?? [] } as DecisionAnswer);
      else if (p.kind === 'chooseObjects') {
        const opts = p.options ?? [];
        const want = pol.pick?.[p.player] ?? [];
        const chosen: ObjectId[] = [];
        for (const n of want) { const id = opts.find((o) => nameOf(s, o) === n && !chosen.includes(o)); if (id !== undefined) chosen.push(id); }
        for (const o of opts) { if (chosen.length >= (p.min ?? 0)) break; if (!chosen.includes(o)) chosen.push(o); }
        s = answer(s, { kind: 'chooseObjects', ids: chosen.slice(0, p.max ?? chosen.length) } as DecisionAnswer);
      } else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min ?? 0 } as DecisionAnswer);
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as { items: { id: string }[] }).items.map((i) => i.id) } as DecisionAnswer);
      else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: ((s.pending as unknown as { options: { id: string }[] }).options).slice(0, p.min ?? 1).map((o) => o.id) } as DecisionAnswer);
      else throw new Error(`unexpected decision ${p.kind}`);
      continue;
    }
    if (s.zones.stack.length > 0) { s = pass(s); continue; }
    return s;
  }
  throw new Error('settle did not finish');
}
const cast = (s: GameState, name: string, pol: Policy = {}, player: PlayerId = 'p1'): GameState => settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never), pol);

const cardN = (name: string, mv: number): CardDef => card(name, 'Sorcery', 'Draw a card.', `{${mv}}`);
const SPECTER = card('Test Specter', 'Sorcery', 'Each opponent discards a card. Each player who discarded a card with the greatest mana value among cards discarded this way loses life equal to that mana value.');

describe('CR 701.9a, 608.2c, 202.3, 119.3: "Each player who discarded a card with the greatest mana value among cards discarded this way loses life equal to that mana value." (Scythe Specter)', () => {
  it('is full', () => expect(full(SPECTER)).toBe(true));
  it('every player who discarded a card of the greatest mana value loses that much life, the others lose nothing', () => {
    let s = mpScenario({ defs: [SPECTER, cardN('Test Big A', 3), cardN('Test Big B', 3), cardN('Test Small', 1)], zones: {
      p1: { hand: ['Test Specter'] }, p2: { hand: ['Test Big A'] }, p3: { hand: ['Test Big B'] }, p4: { hand: ['Test Small'] } } });
    s = cast(s, 'Test Specter');
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2'), lifeOf(s, 'p3'), lifeOf(s, 'p4')]).toEqual([20, 17, 17, 20]);
  });
  it('an opponent who had no card to discard loses nothing, and a lower discard loses nothing', () => {
    let s = mpScenario({ defs: [SPECTER, cardN('Test Big A', 4), cardN('Test Small', 1)], zones: {
      p1: { hand: ['Test Specter'] }, p2: { hand: ['Test Big A'] }, p3: { hand: ['Test Small'] }, p4: {} } });
    s = cast(s, 'Test Specter');
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2'), lifeOf(s, 'p3'), lifeOf(s, 'p4')]).toEqual([20, 16, 20, 20]);
  });
  it('the caster, who discarded nothing, loses nothing even when an opponent discards a land (mana value 0)', () => {
    let s = mpScenario({ defs: [SPECTER, card('Test Zero', 'Sorcery', 'Draw a card.')], zones: {
      p1: { hand: ['Test Specter'] }, p2: { hand: ['Test Zero'] }, p3: {}, p4: {} } });
    s = cast(s, 'Test Specter');
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2'), lifeOf(s, 'p3'), lifeOf(s, 'p4')]).toEqual([20, 20, 20, 20]);
  });
});

// ---- Creeping Dread -----------------------------------------------------------------------------------------------------------------------------------------------------

const DREAD = card('Test Dread', 'Sorcery', 'Each player discards a card. Each opponent who discarded a card that shares a card type with the card you discarded loses 3 life.');
const typed = (name: string, type: string): CardDef => card(name, type, 'Draw a card.', '{0}', type.includes('Creature') ? ['1', '1'] : undefined);
describe('CR 701.9a, 205.2a, 608.2c, 119.3: "Each opponent who discarded a card that shares a card type with the card you discarded loses 3 life." (Creeping Dread)', () => {
  it('is full', () => expect(full(DREAD)).toBe(true));
  it('opponents whose discarded card shares a card type with yours lose 3 life; the others, and you, lose nothing', () => {
    let s = mpScenario({ defs: [DREAD, typed('Test Bear', 'Creature — Bear'), typed('Test Golem', 'Artifact Creature — Golem'), typed('Test Forest', 'Land'), typed('Test Relic', 'Artifact')], zones: {
      p1: { hand: ['Test Dread', 'Test Bear'] }, p2: { hand: ['Test Golem'] }, p3: { hand: ['Test Forest'] }, p4: { hand: ['Test Relic'] } } });
    s = cast(s, 'Test Dread', { pick: { p1: ['Test Bear'] } });
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2'), lifeOf(s, 'p3'), lifeOf(s, 'p4')]).toEqual([20, 17, 20, 20]);
  });
  it('an opponent with nothing to discard loses nothing, and nobody loses life when you discarded nothing', () => {
    let s = mpScenario({ defs: [DREAD, typed('Test Bear', 'Creature — Bear')], zones: {
      p1: { hand: ['Test Dread'] }, p2: { hand: ['Test Bear'] }, p3: {}, p4: {} } });
    s = cast(s, 'Test Dread');
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2'), lifeOf(s, 'p3'), lifeOf(s, 'p4')]).toEqual([20, 20, 20, 20]);
  });
});

// ---- A discard a replacement effect sends to exile was discarded all the same (CR 701.9a, 614.6; review finding 1) -------------------------------------------------

const LEYLINE = card('Test Leyline', 'Enchantment', "If a card would be put into an opponent's graveyard from anywhere, exile it instead.");
const LEYLINE_MINE = card('Test Leyline Mine', 'Enchantment', "If a card would be put into your graveyard from anywhere, exile it instead.");
describe('CR 701.9a, 614.6: a discarded card that went to exile instead still counts, and its owner still discarded it', () => {
  it('Scythe Specter: the opponent whose greatest card was exiled instead still loses life equal to its mana value; the lower discard loses nothing', () => {
    let s = mpScenario({ defs: [SPECTER, LEYLINE, cardN('Test Big', 4), cardN('Test Small', 1)], zones: {
      p1: { hand: ['Test Specter'], battlefield: ['Test Leyline'] }, p2: { hand: ['Test Big'] }, p3: { hand: ['Test Small'] }, p4: {} } });
    s = cast(s, 'Test Specter');
    expect(s.zones.exile.map((id) => nameOf(s, id)).sort()).toEqual(['Test Big', 'Test Small']);
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2'), lifeOf(s, 'p3'), lifeOf(s, 'p4')]).toEqual([20, 16, 20, 20]);
  });
  it('Creeping Dread: your own discard exiled instead still shares its type with the opponent\'s, who loses 3 life', () => {
    let s = mpScenario({ defs: [DREAD, LEYLINE_MINE, typed('Test Bear', 'Creature — Bear'), typed('Test Ogre', 'Creature — Ogre')], zones: {
      p1: { hand: ['Test Dread', 'Test Bear'], battlefield: ['Test Leyline Mine'] }, p2: { hand: ['Test Ogre'] }, p3: {}, p4: {} } });
    s = cast(s, 'Test Dread');
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2'), lifeOf(s, 'p3'), lifeOf(s, 'p4')]).toEqual([20, 17, 20, 20]);
  });
});
