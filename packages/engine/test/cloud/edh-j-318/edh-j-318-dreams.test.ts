/**
 * Round edh-j-318: Dreams of Steel and Oil's wording ("Target opponent reveals their hand. You choose an artifact or creature card from it, then choose an artifact or creature card from
 * their graveyard. Exile the chosen cards.") played through the engine with synthetic cards (invented names, design 6.10), in four-player games, with the negative cases. Scryfall rulings
 * (2022-10-14): both choices are mandatory when a card exists; the chosen cards are exiled together; if the hand or the graveyard holds no such card, the other choice is still made. CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const DREAMS = card('Test Rusted Dream', 'Sorcery', 'Target opponent reveals their hand. You choose an artifact or creature card from it, then choose an artifact or creature card from their graveyard. Exile the chosen cards.');
const GOLEM = card('Test Tin Golem', 'Artifact Creature — Golem', '', { pt: ['2', '2'] });
const BEAR = card('Test Pale Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const RING = card('Test Dull Ring', 'Artifact', '');
const SONG = card('Test Soft Song', 'Sorcery', 'You gain 1 life.');
const DEFS = [DREAMS, GOLEM, BEAR, RING, SONG];
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const names = (s: GameState, ids: ObjectId[]): string[] => ids.map((id) => nameOf(s, id)).sort();

interface Seen { hand: string[][]; grave: string[][] }
function play(zones: Partial<Record<PlayerId, { hand?: string[]; graveyard?: string[] }>>, pick: { hand?: string; grave?: string }, target: PlayerId = 'p2'): { s: GameState; seen: Seen } {
  const s0 = mpScenario({ players: 4, defs: DEFS, zones: { ...zones, p1: { hand: ['Test Rusted Dream'], ...(zones.p1 ?? {}) } } });
  const seen: Seen = { hand: [], grave: [] };
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Rusted Dream', 'hand', 'p1') });
  for (let g = 0; g < 80 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0); g++) {
    const p = s.pending!;
    if (p.kind === 'priority') s = pass(s);
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: target }] } as unknown as DecisionAnswer);
    else if (p.kind === 'chooseObjects') {
      const opts = [...p.options];
      const inHand = opts.some((o) => s.objects[o]!.zone === 'hand');
      (inHand ? seen.hand : seen.grave).push(names(s, opts));
      const want = inHand ? pick.hand : pick.grave;
      const id = opts.find((o) => nameOf(s, o) === want) ?? opts[0]!;
      s = answer(s, { kind: 'chooseObjects', ids: opts.length === 0 ? [] : [id] });
    } else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(`unexpected ${p.kind}`);
  }
  return { s, seen };
}
const inZone = (s: GameState, zone: 'hand' | 'graveyard', who: PlayerId, name: string): boolean => s.zones[zone][who]!.some((id) => nameOf(s, id) === name);
const exiled = (s: GameState): string[] => names(s, s.zones.exile);

describe('Dreams of Steel and Oil: reveal a hand, choose one card from it and one from their graveyard, exile both (CR 701.20a, 608.2c, 608.2d)', () => {
  it('is automated', () => expect(full(DREAMS), JSON.stringify(DREAMS.automation)).toBe(true));
  const zones = { p2: { hand: ['Test Tin Golem', 'Test Pale Bear', 'Test Soft Song'], graveyard: ['Test Dull Ring', 'Test Tin Golem', 'Test Soft Song'] } };
  it('offers only artifact or creature cards of the target opponent\'s hand and graveyard, and exiles the two chosen cards together', () => {
    const { s, seen } = play(zones, { hand: 'Test Pale Bear', grave: 'Test Dull Ring' });
    expect(seen.hand).toEqual([['Test Pale Bear', 'Test Tin Golem']]);
    expect(seen.grave).toEqual([['Test Dull Ring', 'Test Tin Golem']]);
    expect(exiled(s)).toEqual(['Test Dull Ring', 'Test Pale Bear']);
    expect(inZone(s, 'hand', 'p2', 'Test Tin Golem')).toBe(true);
    expect(inZone(s, 'hand', 'p2', 'Test Soft Song')).toBe(true);
    expect(inZone(s, 'graveyard', 'p2', 'Test Soft Song')).toBe(true);
  });
  it('negative: another player\'s hand and graveyard (and the caster\'s own graveyard) are not touched or offered', () => {
    const { s, seen } = play({ ...zones, p3: { hand: ['Test Tin Golem'], graveyard: ['Test Dull Ring'] }, p1: { graveyard: ['Test Pale Bear'] } }, {});
    expect(seen.grave).toEqual([['Test Dull Ring', 'Test Tin Golem']]); // only the target's graveyard
    expect(inZone(s, 'hand', 'p3', 'Test Tin Golem')).toBe(true);
    expect(inZone(s, 'graveyard', 'p3', 'Test Dull Ring')).toBe(true);
    expect(inZone(s, 'graveyard', 'p1', 'Test Pale Bear')).toBe(true);
    expect(exiled(s)).toHaveLength(2);
  });
  it('an empty graveyard (no artifact or creature card there): the hand choice is still exiled', () => {
    const { s } = play({ p2: { hand: ['Test Tin Golem'], graveyard: ['Test Soft Song'] } }, {});
    expect(exiled(s)).toEqual(['Test Tin Golem']);
  });
  it('no artifact or creature card in the hand: only the graveyard card is exiled, and the hand stays', () => {
    const { s } = play({ p2: { hand: ['Test Soft Song'], graveyard: ['Test Dull Ring'] } }, {});
    expect(exiled(s)).toEqual(['Test Dull Ring']);
    expect(inZone(s, 'hand', 'p2', 'Test Soft Song')).toBe(true);
  });
  it('a target other than the default opponent: the chosen player\'s zones are the ones used', () => {
    const { s } = play({ p3: { hand: ['Test Dull Ring'], graveyard: ['Test Tin Golem'] }, p2: { hand: ['Test Pale Bear'] } }, {}, 'p3');
    expect(exiled(s)).toEqual(['Test Dull Ring', 'Test Tin Golem']);
    expect(inZone(s, 'hand', 'p2', 'Test Pale Bear')).toBe(true);
  });
});
