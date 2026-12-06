/**
 * Twilight Mire ("{B/G}, {T}: Add {B}{B}, {B}{G}, or {G}{G}.", CR 605.3b, 106.1b): activated by hand, it asks for the type of each of its two mana in turn.
 * The two questions said the same words, so the second looked like the first asked again. Now they say "(mana 1 of 2)" and "(mana 2 of 2)". A land with one
 * mana of a choice (Birds-style "Add one mana of any color", City of Brass) keeps the plain question.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { charsOfObject } from '../../src/rules/characteristics';
import { act, answer, find, pool, scenario } from '../m3/scenario';

const MIRE: CardDef = compileCard({ name: 'Twilight Mire', layout: 'normal', mana_cost: '', type_line: 'Land', colors: [], keywords: [], oracle_text: '{T}: Add {C}.\n{B/G}, {T}: Add {B}{B}, {B}{G}, or {G}{G}.' } as OracleCard);

describe('filter land: the two colour questions are numbered', () => {
  it('CR 605.3b: "(mana 1 of 2)", then "(mana 2 of 2)"; {G}{G} is added for the {B} paid', () => {
    let s = scenario(['Swamp'], { p1: { battlefield: ['Twilight Mire', 'Swamp'] }, defs: [MIRE] });
    const swamp = find(s, 'Swamp', 'battlefield', 'p1');
    s = act(s, { type: 'activate', player: 'p1', source: swamp, ability: charsOfObject(s, s.objects[swamp]!).abilities.find((a) => a.def.kind === 'activated')!.key } as never);
    expect(pool(s, 'p1')).toBe('B');
    const mire = find(s, 'Twilight Mire', 'battlefield', 'p1');
    const filter = charsOfObject(s, s.objects[mire]!).abilities.filter((a) => a.def.kind === 'activated')[1]!.key;
    s = act(s, { type: 'activate', player: 'p1', source: mire, ability: filter } as never);
    const asked: string[] = [];
    for (let i = 0; i < 6 && s.pending !== null && s.pending.kind !== 'priority'; i++) {
      if (s.pending.kind === 'chooseColor') { asked.push(s.pending.prompt); s = answer(s, { kind: 'chooseColor', color: 'G' } as never); } else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error('unexpected ' + s.pending.kind + ': ' + s.pending.prompt);
    }
    expect(asked).toEqual(['Choose a type of mana for Twilight Mire (mana 1 of 2).', 'Choose a type of mana for Twilight Mire (mana 2 of 2).']);
    expect(pool(s, 'p1')).toBe('GG');
  });
  it('one mana of a choice: the plain question', () => {
    const brass = compileCard({ name: 'City of Brass', layout: 'normal', mana_cost: '', type_line: 'Land', colors: [], keywords: [], oracle_text: 'Whenever City of Brass becomes tapped, it deals 1 damage to you.\n{T}: Add one mana of any color.' } as OracleCard);
    let s = scenario([], { p1: { battlefield: ['City of Brass'] }, defs: [brass] });
    const city = find(s, 'City of Brass', 'battlefield', 'p1');
    s = act(s, { type: 'activate', player: 'p1', source: city, ability: charsOfObject(s, s.objects[city]!).abilities.find((a) => a.def.kind === 'activated')!.key } as never);
    expect(s.pending?.kind).toBe('chooseColor');
    expect(s.pending?.prompt).toBe('Choose a type of mana for City of Brass.');
  });
});
