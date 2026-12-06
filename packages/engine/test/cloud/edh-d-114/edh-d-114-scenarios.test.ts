/**
 * edh-d-114 (Commander group D, own round 2026-11-09): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * the cards' wordings, design 6.10), in four-player games. Scryfall rulings: General Tazri (2016-01-22) "The last ability checks only Ally creatures you control as the ability resolves.
 * The value of X will be between 0 and 5. Colorless is not a color." and "Once the last ability resolves, the bonus given doesn't change, even if the number of colors among your Allies
 * does."; Sudden Salvation: none.
 *
 *   CR 105.1, 608.2h, 611.2c     "Ally creatures you control get +X/+X until end of turn, where X is the number of colors among those creatures."
 *   CR 102.3, 608.2h, 400.7      "Return them to the battlefield ... You draw a card for each opponent who controls one or more of those permanents."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

interface Script { objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; targets?: ObjectId[][] }
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (script.targets?.shift() ?? []).map((id) => ({ kind: 'object', id })) as never });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function castFree(s0: GameState, name: string, script: Script = {}): GameState {
  let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') }), script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 120; guard++) s = drive(pass(s), script);
  return s;
}
const handOf = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;
const powerOf = (s: GameState, id: ObjectId): number => Number(getChars(s, id).power);
const mine = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);

// ---- General Tazri ----------------------------------------------------------------------------------------------------------------------------------------------

const RALLY = card('Test Rally', 'Sorcery', 'Ally creatures you control get +X/+X until end of turn, where X is the number of colors among those creatures.');
const W_ALLY = card('Test White Ally', 'Creature — Human Ally', '', { pt: ['1', '1'], colors: ['W'] });
const U_ALLY = card('Test Blue Ally', 'Creature — Merfolk Ally', '', { pt: ['1', '1'], colors: ['U'] });
const WU_ALLY = card('Test Azorius Ally', 'Creature — Human Ally', '', { pt: ['1', '1'], colors: ['W', 'U'] });
const R_ALLY = card('Test Red Ally', 'Creature — Goblin Ally', '', { pt: ['1', '1'], colors: ['R'] });
const G_BEAST = card('Test Green Beast', 'Creature — Beast', '', { pt: ['1', '1'], colors: ['G'] });
const GREY_ALLY = card('Test Grey Ally', 'Artifact Creature — Golem Ally', '', { pt: ['1', '1'] });

describe('CR 105.1, 608.2h, 611.2c: "Ally creatures you control get +X/+X until end of turn, where X is the number of colors among those creatures."', () => {
  const defs = [RALLY, W_ALLY, U_ALLY, WU_ALLY, R_ALLY, G_BEAST, GREY_ALLY];
  it('is automated', () => expect(full(RALLY)).toBe(true));
  it('X counts the colors among YOUR Allies only (not a non-Ally of yours, not an opponent\'s Ally, colorless adds none); only your Allies get it', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Rally'], battlefield: ['Test White Ally', 'Test Azorius Ally', 'Test Grey Ally', 'Test Green Beast'] }, p2: { battlefield: ['Test Red Ally'] } } });
    const s = castFree(s0, 'Test Rally');
    for (const n of ['Test White Ally', 'Test Azorius Ally', 'Test Grey Ally']) expect(powerOf(s, mine(s, n, 'p1')[0]!), n).toBe(3); // white and blue: X = 2
    expect(powerOf(s, mine(s, 'Test Green Beast', 'p1')[0]!)).toBe(1);
    expect(powerOf(s, mine(s, 'Test Red Ally', 'p2')[0]!)).toBe(1);
  });
  it('the bonus is fixed as it resolves: an Ally of a new color arriving later changes nothing (ruling), and is not pumped itself (CR 611.2c)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Rally', 'Test Red Ally'], battlefield: ['Test White Ally', 'Test Blue Ally'] } } });
    let s = castFree(s0, 'Test Rally');
    expect(powerOf(s, mine(s, 'Test White Ally', 'p1')[0]!)).toBe(3);
    s = castFree(s, 'Test Red Ally');
    expect(powerOf(s, mine(s, 'Test White Ally', 'p1')[0]!)).toBe(3);
    expect(powerOf(s, mine(s, 'Test Red Ally', 'p1')[0]!)).toBe(1);
  });
  it('with no colored Ally (the negative case): X is 0', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Rally'], battlefield: ['Test Grey Ally'] } } });
    const s = castFree(s0, 'Test Rally');
    expect(powerOf(s, mine(s, 'Test Grey Ally', 'p1')[0]!)).toBe(1);
  });
});

// ---- Sudden Salvation -------------------------------------------------------------------------------------------------------------------------------------------

const PURGE = card('Test Purge', 'Sorcery', 'Destroy all creatures.');
const SALVATION = card('Test Salvation', 'Instant', "Choose up to three target permanent cards in graveyards that were put there from the battlefield this turn. Return them to the battlefield tapped under their owners' control. You draw a card for each opponent who controls one or more of those permanents.");
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });

describe('CR 102.3, 608.2h, 400.7: "Return them to the battlefield tapped under their owners\' control. You draw a card for each opponent who controls one or more of those permanents."', () => {
  const defs = [PURGE, SALVATION, BEAR];
  const setup = (): GameState => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Purge', 'Test Salvation'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] }, p3: { battlefield: ['Test Bear'] } } });
    return castFree(s0, 'Test Purge');
  };
  const inGy = (s: GameState, p: PlayerId): ObjectId[] => s.zones.graveyard[p]!.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Bear');
  it('is automated', () => expect(full(SALVATION)).toBe(true));
  it('one card per OPPONENT who controls a returned permanent: two of p2\'s and one of p3\'s returned is two cards (p2 counted once; your own returned card counts nothing)', () => {
    const s0 = setup();
    const before = handOf(s0, 'p1');
    const s = castFree(s0, 'Test Salvation', { targets: [[inGy(s0, 'p2')[0]!, inGy(s0, 'p3')[0]!, inGy(s0, 'p1')[0]!]] });
    expect(handOf(s, 'p1')).toBe(before - 1 + 2);
    expect(mine(s, 'Test Bear', 'p2')).toHaveLength(1);
    expect(mine(s, 'Test Bear', 'p3')).toHaveLength(1);
    expect(mine(s, 'Test Bear', 'p1')).toHaveLength(1);
    expect(findAll(s, 'Test Bear', 'battlefield').every((id) => s.objects[id]!.tapped)).toBe(true);
  });
  it('only your own permanents returned (the negative case): no card', () => {
    const s0 = setup();
    const before = handOf(s0, 'p1');
    const s = castFree(s0, 'Test Salvation', { targets: [[inGy(s0, 'p1')[0]!]] });
    expect(handOf(s, 'p1')).toBe(before - 1);
  });
  it('two of the same opponent\'s permanents: one card', () => {
    const s0 = setup();
    const before = handOf(s0, 'p1');
    const s = castFree(s0, 'Test Salvation', { targets: [inGy(s0, 'p2')] });
    expect(handOf(s, 'p1')).toBe(before - 1 + 1);
  });
});
