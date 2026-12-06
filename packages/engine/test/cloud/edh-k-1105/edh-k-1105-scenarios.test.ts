/**
 * Round edh-k-1105: Spellweaver Volute ("Enchant instant card in a graveyard. Whenever you cast a sorcery spell, copy the enchanted instant card. You may cast the copy without paying its mana
 * cost. If you do, exile the enchanted card and attach this Aura to another instant card in a graveyard."), played through the engine with synthetic cards (invented names) compiled by the
 * game's default compiler. CR cites from the Comprehensive Rules of 2026-09-25; the rulings of the card are cited from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}

const VOLUTE_TEXT = 'Enchant instant card in a graveyard\nWhenever you cast a sorcery spell, copy the enchanted instant card. You may cast the copy without paying its mana cost. If you do, exile the enchanted card and attach this Aura to another instant card in a graveyard.';
const VOLUTE = card('Test Volute Aura', 'Enchantment — Aura', VOLUTE_TEXT, { cost: '{0}' });
const GAIN = card('Test Gain Instant', 'Instant', 'You gain 3 life.', { cost: '{2}{U}' });
const DRAW = card('Test Draw Instant', 'Instant', 'Draw a card.', { cost: '{0}' });
const SORC = card('Test Tiny Sorcery', 'Sorcery', 'You gain 1 life.', { cost: '{0}' });
const SORC2 = card('Test Other Sorcery', 'Sorcery', 'You gain 1 life.', { cost: '{0}' });
const SORC_YARD = card('Test Grave Sorcery', 'Sorcery', 'You gain 5 life.', { cost: '{0}' });
const BOLT = card('Test Bolt Instant', 'Instant', 'Test Bolt Instant deals 3 damage to any target.', { cost: '{R}' });
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { cost: '{0}' });
const KILL = card('Test Kill Instant', 'Instant', 'Destroy target creature.', { cost: '{1}{B}' });
const EXILE_YARD = card('Test Exile Yard', 'Instant', 'Exile target card from a graveyard.', { cost: '{0}' });
const DEFS = [KILL, VOLUTE, GAIN, DRAW, SORC, SORC2, SORC_YARD, BOLT, BEAR];

const objTarget = (id: ObjectId): TargetChoice => ({ kind: 'object', id }) as TargetChoice;
const nameOf = (s: GameState, id: ObjectId): string => getChars(s, id)!.name;
const inYard = (s: GameState, who: 'p1' | 'p2', name: string): ObjectId[] => s.zones.graveyard[who]!.filter((id) => nameOf(s, id) === name);
const inExile = (s: GameState, name: string): ObjectId[] => s.zones.exile.filter((id) => nameOf(s, id) === name);
const life = (s: GameState, who: 'p1' | 'p2'): number => s.players.find((p) => p.id === who)!.life;

/** Answer every decision until a player has priority (targets from the queue, yes/no by `yes`, the first option of a choice unless `pick` names one). */
function drive(s0: GameState, o: { yes?: boolean; targets?: TargetChoice[][]; pick?: (s: GameState, options: ObjectId[]) => ObjectId } = {}): GameState {
  let s = s0;
  const tq = [...(o.targets ?? [])];
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending as unknown as { kind: string; options?: ObjectId[]; min?: number; max?: number };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: tq.shift() ?? [] });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: o.pick ? [o.pick(s, p.options!)] : p.options!.slice(0, Math.max(p.min ?? 0, 1)).slice(0, p.max) });
    else throw new Error(`unexpected decision ${JSON.stringify(s.pending)}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Parameters<typeof drive>[1] = {}): GameState {
  let s = drive(s0, o);
  for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, o);
  return s;
}
const onBf = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name);

describe('the cards are automated', () => {
  it('Spellweaver Volute compiles to full automation', () => expect(VOLUTE.automation.level).toBe('full'));
});

/** p1 holds the Aura and the sorceries; the graveyards hold the instants (`p1gy`, `p2gy`). The Aura is cast at `target` and resolves. */
function enchanted(o: { p1gy?: string[]; p2gy?: string[]; target: string; targetOwner: 'p1' | 'p2'; hand?: string[] }): GameState {
  const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Volute Aura', ...(o.hand ?? ['Test Tiny Sorcery'])], graveyard: o.p1gy ?? [], battlefield: [] }, p2: { graveyard: o.p2gy ?? [] } });
  const target = find(s0, o.target, 'graveyard', o.targetOwner);
  return resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Volute Aura', 'hand', 'p1') }), { targets: [[objTarget(target)]] });
}

describe('CR 303.4a, 702.5a: the Aura enchants an instant card in a graveyard', () => {
  it('is cast at an instant card in a graveyard and stays on the battlefield attached to that card', () => {
    const s = enchanted({ p2gy: ['Test Gain Instant'], target: 'Test Gain Instant', targetOwner: 'p2' });
    const aura = onBf(s, 'Test Volute Aura');
    expect(aura).toHaveLength(1);
    expect(s.objects[aura[0]!]!.attachedTo).toBe(inYard(s, 'p2', 'Test Gain Instant')[0]);
  });
  it('can not be cast at a sorcery card (the negative case): the only legal targets are instant cards', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Volute Aura'] }, p2: { graveyard: ['Test Grave Sorcery'] } });
    expect(() => act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Volute Aura', 'hand', 'p1') } as never)).toThrow(/no legal one/); // CR 601.2c
  });
});

describe('CR 707.12, 118.9, 603.2: whenever you cast a sorcery spell, copy the enchanted instant card and cast the copy for free', () => {
  it('casting a sorcery copies the enchanted card: you cast the copy for free (you gain 3 life), then the enchanted card is exiled and the Aura moves to another instant card', () => {
    let s = enchanted({ p1gy: ['Test Draw Instant'], p2gy: ['Test Gain Instant'], target: 'Test Gain Instant', targetOwner: 'p2' });
    const before = life(s, 'p1');
    const draw = inYard(s, 'p1', 'Test Draw Instant')[0]!;
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Tiny Sorcery', 'hand', 'p1') }), { yes: true, pick: (_s, opts) => (opts.includes(draw) ? draw : opts[0]!) });
    expect(life(s, 'p1')).toBe(before + 1 + 3); // the sorcery's 1 and the copy's 3
    expect(inYard(s, 'p2', 'Test Gain Instant')).toHaveLength(0);
    expect(inExile(s, 'Test Gain Instant')).toHaveLength(1);
    const aura = onBf(s, 'Test Volute Aura');
    expect(aura).toHaveLength(1);
    expect(s.objects[aura[0]!]!.attachedTo).toBe(draw);
    expect(s.zones.stack).toHaveLength(0);
  });
  it('the copy is a copy, not the card: the original card is what is exiled, and no copy is left behind in a graveyard', () => {
    let s = enchanted({ p1gy: ['Test Draw Instant'], p2gy: ['Test Gain Instant'], target: 'Test Gain Instant', targetOwner: 'p2' });
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Tiny Sorcery', 'hand', 'p1') }), { yes: true });
    expect(s.zones.graveyard.p1!.filter((id) => nameOf(s, id) === 'Test Gain Instant')).toHaveLength(0);
    expect(s.zones.graveyard.p2!.filter((id) => nameOf(s, id) === 'Test Gain Instant')).toHaveLength(0);
    expect(inExile(s, 'Test Gain Instant')).toHaveLength(1);
  });
  it('you may decline to cast the copy: then nothing is exiled and the Aura stays on the same card (the "If you do" does not happen)', () => {
    let s = enchanted({ p1gy: ['Test Draw Instant'], p2gy: ['Test Gain Instant'], target: 'Test Gain Instant', targetOwner: 'p2' });
    const gain = inYard(s, 'p2', 'Test Gain Instant')[0]!;
    const before = life(s, 'p1');
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Tiny Sorcery', 'hand', 'p1') }), { yes: false });
    expect(life(s, 'p1')).toBe(before + 1);
    expect(inYard(s, 'p2', 'Test Gain Instant')).toEqual([gain]);
    expect(inExile(s, 'Test Gain Instant')).toHaveLength(0);
    expect(s.objects[onBf(s, 'Test Volute Aura')[0]!]!.attachedTo).toBe(gain);
  });
  it('an instant spell does not trigger it (the negative case): only a sorcery spell does', () => {
    const s0 = enchanted({ p1gy: [], p2gy: ['Test Gain Instant'], target: 'Test Gain Instant', targetOwner: 'p2', hand: ['Test Draw Instant'] });
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Draw Instant', 'hand', 'p1') }), { yes: true });
    expect(inYard(s, 'p2', 'Test Gain Instant')).toHaveLength(1);
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
  });
  it('an opponent casting a sorcery does not trigger it (the negative case): "you cast"', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Volute Aura'] }, p2: { hand: ['Test Tiny Sorcery'], graveyard: ['Test Gain Instant'] } });
    const s1 = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Volute Aura', 'hand', 'p1') }), { targets: [[objTarget(find(s0, 'Test Gain Instant', 'graveyard', 'p2'))]] });
    const mine = life(s1, 'p1');
    const s2 = tweak(s1, (t) => { t.turn.activePlayer = 'p2'; (t.pending as { player: string }).player = 'p2'; }); // p2's own main phase
    const s = resolveAll(act(s2, { type: 'cast', player: 'p2', card: find(s2, 'Test Tiny Sorcery', 'hand', 'p2') }), { yes: true });
    expect(life(s, 'p2')).toBe(life(s2, 'p2') + 1); // the sorcery resolved
    expect(life(s, 'p1')).toBe(mine); // no copy was cast for p1
    expect(inYard(s, 'p2', 'Test Gain Instant')).toHaveLength(1);
    expect(inExile(s, 'Test Gain Instant')).toHaveLength(0);
    expect(onBf(s, 'Test Volute Aura')).toHaveLength(1);
  });
});

describe('CR 704.5m: the card it enchants leaves the graveyard', () => {
  it('with no other instant card in any graveyard the Aura has nowhere to go: it is put into the graveyard as a state-based action', () => {
    let s = enchanted({ p2gy: ['Test Gain Instant'], target: 'Test Gain Instant', targetOwner: 'p2' });
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Tiny Sorcery', 'hand', 'p1') }), { yes: true });
    expect(inExile(s, 'Test Gain Instant')).toHaveLength(1);
    expect(onBf(s, 'Test Volute Aura')).toHaveLength(0);
    expect(inYard(s, 'p1', 'Test Volute Aura')).toHaveLength(1);
  });
});

describe('CR 707.12, 601.2c, 608.2g: the copy is cast like any spell, with its targets', () => {
  it('a copy of a damage spell is cast at a target chosen as it is cast, and the copy resolves', () => {
    let s = enchanted({ p1gy: ['Test Draw Instant'], p2gy: ['Test Bolt Instant'], target: 'Test Bolt Instant', targetOwner: 'p2' });
    const before = life(s, 'p2');
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Tiny Sorcery', 'hand', 'p1') }), { yes: true, targets: [[{ kind: 'player', id: 'p2' } as TargetChoice]] });
    expect(life(s, 'p2')).toBe(before - 3);
    expect(inExile(s, 'Test Bolt Instant')).toHaveLength(1);
    expect(s.objects[onBf(s, 'Test Volute Aura')[0]!]!.attachedTo).toBe(inYard(s, 'p1', 'Test Draw Instant')[0]);
  });
  it('a copy that has no legal target can not be cast: nothing is exiled and the Aura stays where it is (the "If you do" does not happen)', () => {
    let s = enchanted({ p1gy: ['Test Draw Instant'], p2gy: ['Test Kill Instant'], target: 'Test Kill Instant', targetOwner: 'p2' });
    const kill = inYard(s, 'p2', 'Test Kill Instant')[0]!;
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Tiny Sorcery', 'hand', 'p1') }), { yes: true });
    expect(inYard(s, 'p2', 'Test Kill Instant')).toEqual([kill]);
    expect(inExile(s, 'Test Kill Instant')).toHaveLength(0);
    expect(s.objects[onBf(s, 'Test Volute Aura')[0]!]!.attachedTo).toBe(kill);
  });
});

describe('CR 303.4a, 608.2d: "another instant card in a graveyard" is chosen as the ability resolves', () => {
  it('only instant cards are offered, from any graveyard; a sorcery card and the exiled card are not', () => {
    let s = enchanted({ p1gy: ['Test Grave Sorcery', 'Test Draw Instant'], p2gy: ['Test Gain Instant', 'Test Bolt Instant'], target: 'Test Gain Instant', targetOwner: 'p2' });
    const sorcery = inYard(s, 'p1', 'Test Grave Sorcery')[0]!;
    const seen: ObjectId[][] = [];
    const bolt = inYard(s, 'p2', 'Test Bolt Instant')[0]!;
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Tiny Sorcery', 'hand', 'p1') }), { yes: true, pick: (_s, opts) => { seen.push(opts); return opts.includes(bolt) ? bolt : opts[0]!; } });
    const offered = seen.find((o) => o.includes(bolt))!;
    expect(offered).toContain(inYard(s, 'p1', 'Test Draw Instant')[0]);
    expect(offered).not.toContain(sorcery);
    expect(s.objects[onBf(s, 'Test Volute Aura')[0]!]!.attachedTo).toBe(bolt); // an opponent's graveyard counts too
  });
});

describe('CR 704.5m, 608.2b: the enchanted card is exiled while the trigger waits on the stack', () => {
  it('the Aura is put into the graveyard and the trigger copies nothing: you only gain the 1 life of the sorcery', () => {
    const s0 = scenario([], { defs: [...DEFS, EXILE_YARD], p1: { hand: ['Test Volute Aura', 'Test Tiny Sorcery'] }, p2: { hand: ['Test Exile Yard'], graveyard: ['Test Gain Instant'] } });
    const gain = find(s0, 'Test Gain Instant', 'graveyard', 'p2');
    let s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Volute Aura', 'hand', 'p1') }), { targets: [[objTarget(gain)]] });
    const before = life(s, 'p1');
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Tiny Sorcery', 'hand', 'p1') }));
    expect(s.zones.stack.length).toBeGreaterThan(0); // the sorcery and the trigger
    s = pass(s); // p1 passes with the trigger on top; p2 answers
    s = drive(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Exile Yard', 'hand', 'p2') }), { targets: [[objTarget(gain)]] });
    s = resolveAll(s, { yes: true });
    expect(inExile(s, 'Test Gain Instant')).toHaveLength(1);
    expect(onBf(s, 'Test Volute Aura')).toHaveLength(0);
    expect(life(s, 'p1')).toBe(before + 1);
  });
});
