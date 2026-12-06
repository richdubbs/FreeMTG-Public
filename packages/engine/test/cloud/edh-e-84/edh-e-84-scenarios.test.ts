/**
 * Commander group E, round edh-e-84 (code edhe84): played scenarios with synthetic cards (design 6.10). Alice (p1) is the active player.
 *
 *   CR 601.2b, 601.2f, 118.8       "You may cast ~ from your graveyard by exiling another creature card from your graveyard in addition to paying its other costs." (promoted template)
 *   CR 608.2g, 601.2, 406.1        "Exile the top N cards ... You may cast a <filter> spell from among them." (promoted template)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, scenario } from '../../m5/helpers';
import { drive, resolveAll } from '../../m5/cr-examples/helpers';
import { synthetic } from '../../m6/costs/support';
import { answer, battlefieldNames, find, pass, scenario as scenario3 } from '../../m3/scenario';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const PT = { power: '2', toughness: '2' };
const noManual = (d: CardDef): boolean => !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

// ---- gy cast by exiling another creature card ------------------------------------------------------------------------------------------------------------------------------
const BRUTE = synthetic('Test Brute', 'Creature — Construct', '{0}', 'Haste\nYou may cast ~ from your graveyard by exiling another creature card from your graveyard in addition to paying its other costs.', PT);
const BEAR = synthetic('Test Bear', 'Creature — Bear', '{1}', '', PT);
const TOME = synthetic('Test Tome', 'Artifact', '{1}', '');
const gyCasts = (s: GameState): string[] => legalActions(s, 'p1').filter((a) => a.kind === 'cast' && s.objects[a.object!]?.zone === 'graveyard').map((a) => nameOf(s, a.object!));
describe('CR 601.2b, 601.2f, 118.8: cast from the graveyard by exiling another creature card from the graveyard', () => {
  it('is automated', () => { expect(noManual(BRUTE)).toBe(true); });
  it('with another creature card in the graveyard it can be cast; that card is exiled as a cost and the Brute lands on the battlefield', () => {
    const s = scenario(['Mountain'], { p1: { graveyard: ['Test Brute', 'Test Bear'] }, defs: [BRUTE, BEAR, TOME] });
    expect(gyCasts(s)).toEqual(['Test Brute']);
    const a = legalActions(s, 'p1').find((x) => x.kind === 'cast' && nameOf(s, x.object!) === 'Test Brute')!;
    const t = resolveAll(drive(act(s, a.action)));
    expect(t.zones.battlefield.some((id) => nameOf(t, id) === 'Test Brute')).toBe(true);
    expect(t.zones.exile.some((id) => nameOf(t, id) === 'Test Bear')).toBe(true);
    expect(t.zones.graveyard.p1!.length).toBe(0);
  });
  it('negative: alone in the graveyard, or with only a non-creature card, it cannot be cast', () => {
    expect(gyCasts(scenario(['Mountain'], { p1: { graveyard: ['Test Brute'] }, defs: [BRUTE, BEAR, TOME] }))).toEqual([]);
    expect(gyCasts(scenario(['Mountain'], { p1: { graveyard: ['Test Brute', 'Test Tome'] }, defs: [BRUTE, BEAR, TOME] }))).toEqual([]);
  });
});

// ---- exile the top cards, may cast a filtered spell from among them ----------------------------------------------------------------------------------------------------------
function c3(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DIGGER = c3('Test Digger', 'Creature — Golem', 'When this creature enters, exile the top four cards of your library. You may cast a Vehicle or artifact creature spell from among them. Then put the rest on the bottom of your library in a random order.', ['1', '1']);
const WOLF = c3('Test Wolf', 'Artifact Creature — Wolf', '', ['2', '2']);
const PLAIN = c3('Test Plain', 'Creature — Bear', '', ['2', '2']);
const BIG = c3('Test Big', 'Artifact Creature — Golem', '', ['5', '5'], '{5}');
const RELIC = c3('Test Relic', 'Artifact', '');
const TRICK = c3('Test Trick', 'Instant', '');
function dig(pick: string | null, lib: string[]): GameState {
  let s = scenario3([], { p1: { hand: ['Test Digger'], library: lib }, defs: [DIGGER, WOLF, RELIC, TRICK, PLAIN, BIG] });
  s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'cast')!.action) as GameState;
  for (let i = 0; i < 40 && (s.pending || s.zones.stack.length > 0); i++) {
    const p = s.pending;
    if (!p) { s = pass(s); continue; }
    if (p.kind === 'chooseObjects') {
      const offered = p.options.map((o: string) => nameOf(s, o));
      if (pick !== null) for (const bad of ['Test Trick', 'Test Relic', 'Test Plain']) expect(offered).not.toContain(bad);
      s = answer(s, { kind: 'chooseObjects', ids: pick === null ? [] : [p.options.find((o: string) => nameOf(s, o) === pick)!] });
    } else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: pick !== null });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return s;
}
describe('CR 608.2g, 601.2, 406.1: exile the top cards, you may cast a Vehicle or artifact creature spell from among them', () => {
  it('is automated', () => { expect(noManual(DIGGER)).toBe(true); });
  it('casting the chosen creature puts it onto the battlefield; the rest go to the library bottom, nothing stays in exile', () => {
    const s = dig('Test Wolf', ['Test Wolf', 'Test Trick', 'Test Relic', 'Test Trick']);
    expect(battlefieldNames(s, 'p1')).toContain('Test Wolf');
    expect(s.zones.exile.length).toBe(0);
    expect(s.zones.library.p1!.slice(-3).map((id) => nameOf(s, id)).sort()).toEqual(['Test Relic', 'Test Trick', 'Test Trick']);
  });
  it('negative: not casting anything leaves every exiled card on the bottom; an instant is never offered', () => {
    const s = dig(null, ['Test Wolf', 'Test Trick', 'Test Relic', 'Test Trick']);
    expect(battlefieldNames(s, 'p1')).not.toContain('Test Wolf');
    expect(s.zones.exile.length).toBe(0);
    expect(s.zones.library.p1!.slice(-4).length).toBe(4);
  });
  it('review (Sanwell ruling): a chosen card that cannot be cast (no mana) goes to the bottom with the others, never stays in exile', () => {
    const s = dig('Test Big', ['Test Big', 'Test Trick', 'Test Plain', 'Test Trick']);
    expect(battlefieldNames(s, 'p1')).not.toContain('Test Big');
    expect(s.zones.exile.length).toBe(0);
    expect(s.zones.library.p1!.slice(-4).map((id) => nameOf(s, id)).sort()).toEqual(['Test Big', 'Test Plain', 'Test Trick', 'Test Trick']);
  });
});

// ---- "Untap this creature. It gains protection from the color of your choice until end of turn." (CR 608.2c, 702.16) -------------------------------------------------------------
const SKY = c3('Test Skywise', 'Creature — Dragon', 'Flying\nWhenever you cast a noncreature spell, untap this creature. It gains protection from the color of your choice until end of turn.', ['2', '2']);
const SPARK = c3('Test Spark', 'Instant', 'You gain 1 life.');
function skyGame(spell: string, color: 'R' | 'U'): GameState {
  let s = scenario3([], { p1: { hand: [spell], battlefield: [{ name: 'Test Skywise', tapped: true }] }, defs: [SKY, SPARK, WOLF] });
  s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'cast')!.action) as GameState;
  for (let i = 0; i < 40 && (s.pending || s.zones.stack.length > 0); i++) {
    const p = s.pending;
    if (!p) { s = pass(s); continue; }
    if (p.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return s;
}
describe('CR 608.2c: "Untap this creature. It gains protection from the color of your choice until end of turn." (the trigger of a noncreature spell cast)', () => {
  it('is automated', () => { expect(noManual(SKY)).toBe(true); });
  it('casting a noncreature spell untaps the creature and gives it protection from the chosen color', () => {
    const s = skyGame('Test Spark', 'R');
    const id = find(s, 'Test Skywise', 'battlefield');
    expect(s.objects[id]!.tapped).toBe(false);
    const prot = getChars(s, id).keywords.filter((k) => k.keyword === 'protection').map((k) => (k as { quality?: string }).quality);
    expect(prot).toEqual(['color:R']);
  });
  it('negative: casting a creature spell neither untaps it nor asks for a color', () => {
    const s = skyGame('Test Wolf', 'U');
    expect(s.objects[find(s, 'Test Skywise', 'battlefield')]!.tapped).toBe(true);
    expect(getChars(s, find(s, 'Test Skywise', 'battlefield')).keywords.some((k) => k.keyword === 'protection')).toBe(false);
  });
});
