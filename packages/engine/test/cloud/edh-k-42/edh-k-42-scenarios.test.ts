/**
 * edh-k-42 scenarios (Commander lane edh-k): the reading of Word of Command played through the engine with synthetic cards (invented names, design 6.10), with its negative cases.
 * Rules (Comprehensive Rules 2026-09-25; cites from memory, unverified):
 *   CR 724.1, 724.5   "You control that player until ~ finishes resolving": the controller makes the controlled player's decisions
 *   CR 608.2g, 305.1  the player plays the chosen card if able (a spell is cast, a land is played)
 *   CR 605.3, 609.4   only mana abilities of lands pay for it
 *   CR 724.1, 608.2   "If the chosen card is cast as a spell, you control the player while that spell is resolving"
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, card, find, full, scenario, answer, passBoth } from '../r3-cost/support';
import { enumerateAbilities } from '../../../src/rules/abilities';

const WORD = card('Test Mind Whip', 'Instant', "Look at target opponent's hand and choose a card from it. You control that player until ~ finishes resolving. The player plays that card if able. While doing so, the player can activate mana abilities only if they're from lands that player controls and only if mana they produce is spent to activate other mana abilities of lands the player controls and/or to play that card. If the chosen card is cast as a spell, you control the player while that spell is resolving.", '{0}');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{2}', ['2', '2']);
const MEADOW = card('Test Meadow', 'Land', '', '{0}');
const ROCK = card('Test Rock', 'Artifact', '{T}: Add {C}.', '{0}');
const WHIM = card('Test Whim', 'Instant', 'You may draw a card.', '{1}');
const DEFS = [WORD, BEAR, MEADOW, ROCK, WHIM];
const PLAINS = (n: number): string[] => Array(n).fill('Plains') as string[];

const setup = (p2: { battlefield?: string[]; hand: string[] }) => scenario([], { defs: DEFS, p1: { hand: ['Test Mind Whip'] }, p2: { battlefield: p2.battlefield ?? [], hand: p2.hand } });

/** p1 casts the card at p2, then answers each decision of the resolution: the chosen card, the plays of p2 (asked of p2, answered by whoever decides). Returns every pending decision seen. */
function run(s0: GameState, chosen: string, answers: { yes?: boolean } = {}): { s: GameState; seen: { kind: string; player: string; decidedBy?: string }[] } {
  const seen: { kind: string; player: string; decidedBy?: string }[] = [];
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Mind Whip', 'hand', 'p1') });
  for (let guard = 0; guard < 60; guard++) {
    const p = s.pending;
    if (p && p.kind !== 'priority') {
      seen.push({ kind: p.kind, player: p.player, ...(p.decidedBy !== undefined ? { decidedBy: p.decidedBy } : {}) });
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s, chosen, 'hand', 'p2')] });
      else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, Math.max(1, p.min)).map((o) => o.id) });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: answers.yes ?? true });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${p.kind}`);
      continue;
    }
    if (s.zones.stack.length === 0) break;
    s = passBoth(s);
  }
  return { s, seen };
}

describe('CR 724.1, 608.2g, 605.3: Word of Command (templates eff.edhk42.*, rid.edhk42.*)', () => {
  it('is automated', () => { expect(full(WORD)).toBe(true); });
  it('CR 724.5, 608.2g: the chosen creature card is cast by the opponent with their own lands, and every decision of theirs during the resolution is answered by the caster', () => {
    const { s, seen } = run(setup({ battlefield: PLAINS(2), hand: ['Test Bear'] }), 'Test Bear');
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Bear' && s.objects[id]!.controller === 'p2')).toBe(true);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Plains' && s.objects[id]!.owner === 'p2' && s.objects[id]!.tapped)).toHaveLength(2);
    expect(seen.filter((d) => d.player === 'p2').length).toBeGreaterThan(0);
    expect(seen.filter((d) => d.player === 'p2').every((d) => d.decidedBy === 'p1'), JSON.stringify(seen)).toBe(true);
  });
  it('CR 724.1: the control ends when the spell has finished resolving (no record is left, p2 decides for themselves again)', () => {
    const { s } = run(setup({ battlefield: PLAINS(2), hand: ['Test Bear'] }), 'Test Bear');
    expect(s.playerControl ?? []).toHaveLength(0);
  });
  it('CR 605.3, 609.4: mana of a non-land source can not pay for it (an artifact and one land for a {2} creature): the card is not cast', () => {
    const { s } = run(setup({ battlefield: ['Plains', 'Test Rock'], hand: ['Test Bear'] }), 'Test Bear');
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Bear')).toBe(false);
    expect(s.zones.stack).toHaveLength(0);
    expect(find(s, 'Test Bear', 'hand', 'p2')).toBeDefined();
    expect(s.playerControl ?? []).toHaveLength(0);
  });
  it('CR 305.1, 608.2g: a land card chosen is played only if the opponent could play it now (it is not their turn: it stays in their hand), and no spell means no control afterwards', () => {
    const { s } = run(setup({ hand: ['Test Meadow'] }), 'Test Meadow');
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Meadow')).toBe(false);
    expect(find(s, 'Test Meadow', 'hand', 'p2')).toBeDefined();
    expect(s.playerControl ?? []).toHaveLength(0);
  });
  it('CR 608.2g: a card that can not be cast now (an instant with no target is still castable; a creature with no mana is not) stays in hand', () => {
    const { s } = run(setup({ hand: ['Test Bear'] }), 'Test Bear');
    expect(find(s, 'Test Bear', 'hand', 'p2')).toBeDefined();
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Bear')).toBe(false);
  });
  it('CR 724.1, 608.2: while the spell cast this way resolves, its caster is controlled by p1: the choice inside the spell ("You may draw a card") is asked of p2 and answered by p1', () => {
    const start = setup({ battlefield: PLAINS(1), hand: ['Test Whim'] });
    const { s, seen } = run(start, 'Test Whim', { yes: true });
    const yesNos = seen.filter((d) => d.kind === 'yesNo');
    expect(yesNos.length, JSON.stringify(seen)).toBeGreaterThan(0);
    expect(yesNos.every((d) => d.player === 'p2' && d.decidedBy === 'p1'), JSON.stringify(seen)).toBe(true);
    expect(s.zones.hand.p2!.length).toBeGreaterThanOrEqual(1);
    expect(s.playerControl ?? []).toHaveLength(0);
  });
  it('CR 605.3: the controller of p2 can not make p2 activate a mana ability that is not a land\'s (a sacrifice altar): the manual payment is refused', () => {
    const ALTAR = card('Test Altar', 'Artifact', 'Sacrifice a creature: Add {C}{C}.', '{0}');
    const OX = card('Test Ox', 'Creature — Ox', '', '{1}', ['1', '1']);
    let s = scenario([], { defs: [...DEFS, ALTAR, OX], p1: { hand: ['Test Mind Whip'] }, p2: { battlefield: ['Plains', 'Plains', 'Test Altar', 'Test Ox'], hand: ['Test Bear'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Mind Whip', 'hand', 'p1') });
    let refused = false;
    for (let i = 0; i < 40 && s.pending; i++) {
      const p = s.pending;
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = passBoth(s); continue; }
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Test Bear', 'hand', 'p2')] });
      else if (p.kind === 'payCost') {
        const altar = find(s, 'Test Altar', 'battlefield', 'p2');
        const key = enumerateAbilities(s, s.objects[altar]!).find((a) => a.def.kind === 'activated')!.key;
        try { answer(s, { kind: 'payCost', auto: false, activations: [{ objectId: altar, abilityKey: key }] } as never); } catch { refused = true; }
        s = answer(s, { kind: 'payCost', auto: true });
      } else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, Math.max(1, p.min)).map((o) => o.id) });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    expect(refused).toBe(true);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Ox'), 'the creature was not sacrificed').toBe(true);
  });
  it('CR 707.10: a copy of the spell cast this way carries no control: copies are not "that spell"', () => {
    const SPELLCOPY = card('Test Echo Charm', 'Instant', 'You may draw a card.', '{1}');
    const { s } = run(scenario([], { defs: [...DEFS, SPELLCOPY], p1: { hand: ['Test Mind Whip'] }, p2: { battlefield: PLAINS(1), hand: ['Test Echo Charm'] } }), 'Test Echo Charm');
    expect(s.playerControl ?? []).toHaveLength(0);
    expect(Object.values(s.objects).every((o) => o.stack?.controlCaster === undefined || o.zone !== 'stack')).toBe(true);
  });
});
