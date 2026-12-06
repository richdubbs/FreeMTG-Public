/**
 * edh-j-521: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings). Each test is named after the rule it checks, with its negative case.
 *
 *   CR 607.2a, 613.1f, 702.66a   "If a creature card with flying was exiled with this creature's delve ability, this creature has flying. The same is true for ..." (Soulflayer)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { full, resolveAll } from '../cmd3/helpers';
import { getChars } from '../../../src/rules/characteristics';

const mk = (name: string, type: string, text: string, cost = '{0}'): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], power: type.includes('Creature') ? '1' : undefined, toughness: type.includes('Creature') ? '1' : undefined } as OracleCard);
const FLAYER = mk('Test Flayer', 'Creature — Demon', "Delve\nIf a creature card with flying was exiled with this creature's delve ability, this creature has flying. The same is true for first strike, haste, reach, and vigilance.", '{3}');
const FLYER = mk('Test Flyer', 'Creature — Bird', 'Flying');
const REACHER = mk('Test Reacher', 'Creature — Spider', 'Reach');
const WINGS = mk('Test Wings', 'Artifact', 'Flying');
const VANILLA = mk('Test Vanilla', 'Creature — Bear', '');
const DEFS = [FLAYER, FLYER, REACHER, WINGS, VANILLA];

const kw = (s: GameState, id: ObjectId): string[] => ((getChars(s, id)?.keywords ?? []) as unknown as { keyword: string }[]).map((k) => k.keyword);

/** Cast the Flayer from p1's hand delving the cards named in `yard` (all of them are exiled: the graveyard holds nothing else); returns the Flayer on the battlefield. */
function delve(yard: string[]): { s: GameState; id: ObjectId } {
  const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Flayer'], graveyard: yard } });
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Flayer', 'hand', 'p1') });
  for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending as unknown as { kind: string; options?: string[]; max?: number };
    if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d.options ?? []).slice(0, d.max ?? 0) } as never);
    else s = answer(s, { kind: 'payCost', auto: true } as never);
  }
  s = resolveAll(s);
  return { s, id: s.zones.battlefield.find((x) => s.objects[x]!.defId === 'Test Flayer')! };
}

describe('CR 607.2a, 702.66a, 613.1f: a creature card with a keyword exiled with delve gives the keyword (Soulflayer)', () => {
  it('is full', () => expect(full(FLAYER)).toBe(true));
  it('a creature card with flying exiled with its delve ability: it has flying, and not the keywords no exiled card has', () => {
    const { s, id } = delve(['Test Flyer', 'Test Vanilla', 'Test Vanilla']);
    expect(s.zones.battlefield).toContain(id);
    expect(kw(s, id)).toContain('flying');
    expect(kw(s, id)).not.toContain('reach');
  });
  it('the same is true for the listed keywords: a reach creature card gives reach, together with flying', () => {
    const { s, id } = delve(['Test Flyer', 'Test Reacher', 'Test Vanilla']);
    expect(kw(s, id)).toEqual(expect.arrayContaining(['flying', 'reach']));
  });
  it('negative: a noncreature card with flying exiled with delve gives nothing', () => {
    const { s, id } = delve(['Test Wings', 'Test Vanilla', 'Test Vanilla']);
    expect(kw(s, id)).not.toContain('flying');
  });
  it('negative: creature cards without the keyword give nothing', () => {
    const { s, id } = delve(['Test Vanilla', 'Test Vanilla', 'Test Vanilla']);
    expect(kw(s, id)).not.toContain('flying');
    expect(kw(s, id)).not.toContain('reach');
  });
  it('negative: a keyword that is not in the list is not shared (the list, not every keyword)', () => {
    const DEATH = mk('Test Toucher', 'Creature — Snake', 'Deathtouch');
    const s0 = scenario([], { defs: [...DEFS, DEATH], p1: { hand: ['Test Flayer'], graveyard: ['Test Toucher', 'Test Vanilla', 'Test Vanilla'] } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Flayer', 'hand', 'p1') });
    for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending as unknown as { kind: string; options?: string[]; max?: number };
      s = d.kind === 'chooseObjects' ? answer(s, { kind: 'chooseObjects', ids: (d.options ?? []).slice(0, d.max ?? 0) } as never) : answer(s, { kind: 'payCost', auto: true } as never);
    }
    s = resolveAll(s);
    const id = s.zones.battlefield.find((x) => s.objects[x]!.defId === 'Test Flayer')!;
    expect(kw(s, id)).not.toContain('deathtouch');
  });
});
