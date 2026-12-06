/**
 * edh-b-42 (Commander group B, round 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10). Scryfall rulings read 2026-11-10 are named at each test; CR cites checked against the 2026-09-25 text.
 *
 *   CR 601.2f, 118.7, 611.2a, 504.1  "At the beginning of each player's draw step, that player may draw an additional card. If they do, spells they cast this turn cost {2} more
 *                                     to cast." (Academy Loremaster)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; colors?: string[]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [...(/^Enchant /.test(text) ? ['Enchant'] : []), ...(/^Soulbond/.test(text) ? ['Soulbond'] : [])], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who?: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => who === undefined || s.objects[id]!.controller === who);
const dbg = (s: GameState): string => JSON.stringify(s.pending).slice(0, 700);

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '4'] });

/** Answer every decision that is not a priority with `how` (costs are paid automatically, an order is kept) until a priority decision or the end of the answers. */
function settle(s0: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState {
  let s = s0;
  for (let i = 0; i < 40 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    if (d.kind === 'order') { s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) }); continue; }
    const a = how(d, s);
    if (a === null) throw new Error(`unexpected decision: ${dbg(s)}`);
    s = answer(s, a);
  }
  return s;
}
/** Everyone passes until the stack is empty; decisions on the way are answered with `how`. */
function resolveAll(s0: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null = () => null): GameState {
  let s = settle(s0, how);
  for (let i = 0; i < 60 && s.zones.stack.length > 0 && !s.result; i++) s = settle(pass(s), how);
  return s;
}
const target = (kind: 'object' | 'player', id: string): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind, id }] } as DecisionAnswer);
const cast = (s: GameState, name: string, player: PlayerId, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState =>
  settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), how);

// ---- Academy Loremaster -----------------------------------------------------------------------------------------------------------------------------------------------

const LORE = card('Test Loremaster', 'Creature — Human Wizard', "At the beginning of each player's draw step, that player may draw an additional card. If they do, spells they cast this turn cost {2} more to cast.", { pt: ['2', '3'] });

describe('CR 601.2f, 118.7, 611.2a, 504.1: "that player may draw an additional card. If they do, spells they cast this turn cost {2} more to cast."', () => {
  const start = (lands: number): GameState => mpScenario({
    players: 3, defs: [LORE, BEAR], cards: ['Plains'],
    zones: {
      p1: { hand: ['Test Loremaster'], library: ['Plains', 'Plains', 'Plains'] }, // cast in the first main phase (the scenario starts there, after the first draw step)
      p2: { hand: ['Test Bear'], battlefield: Array.from({ length: lands }, () => 'Plains'), library: ['Plains', 'Plains', 'Plains', 'Plains'] },
      p3: { library: ['Plains', 'Plains', 'Plains'] },
    },
  });
  /** The game at p2's first main phase (turn 2), every "draw an additional card?" answered with `draws` for the player asked; and how many cards p2 holds. */
  const mainOfP2 = (lands: number, draws: (who: PlayerId) => boolean): GameState => {
    let s = resolveAll(cast(start(lands), 'Test Loremaster', 'p1', () => null));
    for (let i = 0; i < 600; i++) {
      if (s.turn.number === 2 && s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.pending.player === 'p2' && s.zones.stack.length === 0) return s;
      const d = s.pending;
      if (!d || s.result) throw new Error('the game ended');
      if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (d.kind === 'priority') s = pass(s);
      else s = settle(s, (x) => (x.kind === 'yesNo' ? { kind: 'yesNo', yes: draws(x.player) } : x.kind === 'chooseObjects' ? ({ kind: 'chooseObjects', ids: x.options.slice(0, x.min) } as DecisionAnswer) : null));
    }
    throw new Error('never reached the main phase of p2');
  };
  const canCastBear = (s: GameState): boolean => { try { cast(s, 'Test Bear', 'p2', () => null); return true; } catch { return false; } };
  it('is automated: an optional draw, then a cost increase for that player\'s spells until end of turn', () => {
    expect(full(LORE)).toBe(true);
    const a = JSON.stringify(LORE.faces[0]!.abilities[0]);
    expect(a).toContain('{"op":"may","who":{"ref":"event","role":"player"},"do":[{"op":"draw","who":{"ref":"event","role":"player"},"count":1}],"as":"did"}');
    expect(a).toContain('"effects":[{"s":"costMod","applies":{"spells":{},"caster":{"ref":"event","role":"player"}},"change":{"kind":"increase","mana":[{"kind":"generic","amount":2}]}}]');
  });
  it('the player draws the additional card: two cards drawn in the draw step; a spell that costs {0} now needs {2}: not castable with one land, castable with two', () => {
    const one = mainOfP2(1, (who) => who === 'p2');
    expect(one.zones.hand.p2!.length).toBe(3); // the creature card, the card of the draw step and the additional card
    expect(canCastBear(one)).toBe(false);
    const two = mainOfP2(2, (who) => who === 'p2');
    expect(canCastBear(two)).toBe(true);
    const after = resolveAll(cast(two, 'Test Bear', 'p2', () => null));
    expect(on(after, 'Plains', 'p2').filter((id) => after.objects[id]!.tapped).length).toBe(2);
  });
  it('the negative case: the player does not draw: one card drawn, the spell is cast for its own cost', () => {
    const s = mainOfP2(0, () => false);
    expect(s.zones.hand.p2!.length).toBe(2);
    expect(canCastBear(s)).toBe(true);
  });
  it('the negative case: only other players would draw the additional card: p2, who declined, pays nothing more', () => {
    const s = mainOfP2(0, (who) => who !== 'p2');
    expect(canCastBear(s)).toBe(true);
  });
  it('Scryfall ruling 2022-09-09 and CR 611.2a: only that player\'s spells cost more (another player\'s instant in the same turn does not), and only this turn', () => {
    const ZAP = card('Test Jolt', 'Instant', 'You gain 1 life.');
    let s = mpScenario({ players: 3, defs: [LORE, BEAR, ZAP], cards: ['Plains'], zones: { p1: { hand: ['Test Loremaster'], library: ['Plains', 'Plains', 'Plains'] }, p2: { hand: ['Test Bear'], library: ['Plains', 'Plains', 'Plains', 'Plains'] }, p3: { hand: ['Test Jolt'], library: ['Plains', 'Plains', 'Plains'] } } });
    s = resolveAll(cast(s, 'Test Loremaster', 'p1', () => null));
    const step = (t: GameState, yes: (who: PlayerId) => boolean): GameState => {
      const d = t.pending;
      if (!d || t.result) throw new Error('the game ended');
      if (d.kind === 'declareAttackers') return answer(t, { kind: 'declareAttackers', attacks: [] });
      if (d.kind === 'declareBlockers') return answer(t, { kind: 'declareBlockers', blocks: [] });
      if (d.kind === 'priority') return pass(t);
      return settle(t, (x) => (x.kind === 'yesNo' ? { kind: 'yesNo', yes: yes(x.player) } : x.kind === 'chooseObjects' ? ({ kind: 'chooseObjects', ids: x.options.slice(0, x.min) } as DecisionAnswer) : null));
    };
    const at = (turn: number, who: PlayerId) => (t: GameState): boolean => t.turn.number === turn && t.turn.step === 'main1' && t.pending?.kind === 'priority' && t.pending.player === who && t.zones.stack.length === 0;
    for (let i = 0; i < 600 && !at(2, 'p2')(s); i++) s = step(s, (who) => who === 'p2');
    expect(canCastBear(s)).toBe(false); // p2 drew the additional card: {2} more, no land
    let t = s;
    for (let i = 0; i < 6 && t.pending?.player !== 'p3'; i++) t = pass(t);
    t = resolveAll(cast(t, 'Test Jolt', 'p3', () => null)); // p3's {0} instant in p2's turn: cast with no land
    expect(lifeOf(t, 'p3')).toBe(21);
    for (let i = 0; i < 900 && !at(5, 'p2')(s); i++) s = step(s, () => false);
    expect(canCastBear(s)).toBe(true); // p2's next turn, the draw declined: the increase of turn 2 has ended
  });
});
