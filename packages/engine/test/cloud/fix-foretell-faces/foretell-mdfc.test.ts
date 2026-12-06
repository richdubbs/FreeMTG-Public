/**
 * Dream Devourer ("Each nonland card in your hand without foretell has foretell. Its foretell cost is equal to its mana cost reduced by {2}.") and a modal
 * double-faced card (CR 702.143a, 712.8b, 118.7a; ruling 2021-02-05: "If you foretell a modal double-faced card, the foretell cost will be based on the mana cost
 * of the face you cast from exile", Kolvori, God of Kinship {2}{G}{G} -> {G}{G}, The Ringhart Crest {1}{G} -> {G}). Synthetic cards (invented names).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type Action, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, dfc, drive, lands, scenario, until } from '../../m6/dfc/support';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const DEV = card('Test Dream Eater', 'Creature — Demon', 'Each nonland card in your hand without foretell has foretell. Its foretell cost is equal to its mana cost reduced by {2}.', { pt: ['2', '2'], cost: '{1}{B}' });
const KIN = dfc(
  { name: 'Test Kin God', type_line: 'Legendary Creature — God', mana_cost: '{2}{G}{G}', power: '1', toughness: '4' },
  { name: 'Test Kin Crest', type_line: 'Legendary Artifact', mana_cost: '{1}{G}' },
  'modal_dfc',
);
const KIN_X = dfc(
  { name: 'Test Wide God', type_line: 'Legendary Creature — God', mana_cost: '{2}{G}{G}', power: '1', toughness: '4' },
  { name: 'Test Wide Burst', type_line: 'Sorcery', mana_cost: '{X}{G}' },
  'modal_dfc',
);
const NAME = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const special = (s: GameState, name: string): Action | undefined =>
  legalActions(s, 'p1').find((a) => a.kind === 'special' && a.object !== undefined && NAME(s, a.object) === name)?.action;
const casts = (s: GameState, name: string): Action[] =>
  legalActions(s, 'p1').filter((x) => x.kind === 'cast' && x.object !== undefined && NAME(s, x.object) === name && ((x.action as { method?: string }).method ?? '').startsWith('foretell')).map((x) => x.action);
const mainOf = (s: GameState, player: 'p1' | 'p2'): GameState => until(s, (t) => t.turn.activePlayer === player && t.turn.step === 'main1' && t.pending?.kind === 'priority' && t.zones.stack.length === 0);
const tapped = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.tapped).length;
const foretold = (def: CardDef): GameState => {
  const s0 = scenario(['Forest'], { defs: [DEV, def], p1: { hand: [def.name], battlefield: ['Test Dream Eater', ...lands('Forest', 8)] }, p2: { battlefield: lands('Forest', 2) } });
  const a = special(s0, def.name);
  expect(a, 'the double-faced card is offered for foretell').toBeDefined();
  return mainOf(mainOf(drive(act(s0, a!)), 'p2'), 'p1');
};
const castFace = (s: GameState, name: string, face: number): Action => {
  const base = casts(s, name).find((a) => (a as { method?: string }).method === 'foretell');
  expect(base, 'cast with foretell offered').toBeDefined();
  return { ...(base as object), face } as Action;
};

describe('a foretold modal double-faced card is cast for the cost of the face cast, less {2} of generic mana', () => {
  it('the front face {2}{G}{G} is cast for {G}{G}', () => {
    const s = foretold(KIN);
    const before = tapped(s);
    const t = drive(act(s, castFace(s, KIN.name, 0)));
    expect(tapped(t) - before).toBe(2);
    expect(t.zones.stack.length).toBe(1);
  });
  it('the back face {1}{G} is cast for {G}', () => {
    const s = foretold(KIN);
    const before = tapped(s);
    const t = drive(act(s, castFace(s, KIN.name, 1)));
    expect(tapped(t) - before).toBe(1);
    const top = t.objects[t.zones.stack[t.zones.stack.length - 1]!]!;
    expect(top.stack?.kind === 'spell' ? top.stack.face : -1).toBe(1);
  });
  it('both faces are listed with foretell; a back face with {X} is not', () => {
    const faces = (s: GameState, name: string): number[] => casts(s, name).map((a) => (a as { face?: number }).face ?? 0).sort();
    expect(faces(foretold(KIN), KIN.name)).toEqual([0, 1]);
    expect(faces(foretold(KIN_X), KIN_X.name)).toEqual([0]);
  });
  it('fail closed: a back face with {X} is not cast that way; the front face still is', () => {
    const s = foretold(KIN_X);
    expect(() => act(s, castFace(s, KIN_X.name, 1))).toThrow();
    const before = tapped(s);
    const t = drive(act(s, castFace(s, KIN_X.name, 0)));
    expect(tapped(t) - before).toBe(2);
  });
});
