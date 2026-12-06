/**
 * Group E, round edh-e-127: the round adds no template file; its three readings are hole and filter readings (parser/holes/cond.ts#graveyardAbove, parser/holes/filter.ts, rules/filter.ts),
 * an announcement check (actions/announce-cond.ts, case graveyardPos) and a render alternative (render/cond.ts). Guard G9 (design 6.8) for them: each synthetic wording lowers, is automated and passes the
 * exact render gate (G6); each near miss fails or is something else. Wordings are synthetic (design 6.10). CR cites are from memory: UNVERIFIED (not checked against the text fetched
 * for the round).
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { ALT_SITES, EQUIVALENCE_FAMILIES } from '../../../src/render/equivalence';
import { automated, bare, card, fullyAutomated } from '../../m5/templates/support';
import review from '../../m5/golden/cards/edh-e-127-review.json';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (type: string, text: string) => parseCard(card('Example Subject', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const ok = (type: string, text: string): boolean => fullyAutomated(face(type, text));

describe('edh-e-127 readings (guard G9)', () => {
  it('the three golden cards are listed', () => {
    expect(review.map((r) => r.card)).toEqual(['Ashen Ghoul', 'Kitesail Skirmisher', 'Tallowisp']);
  });
  it('cond: "N or more <cards> are above this card" is the graveyard position of CR 404.2, in an activation restriction', () => {
    const w = (n: string) => `{B}: Return this card from your graveyard to the battlefield. Activate only if ${n} creature cards are above this card.`;
    expect(ok('Creature — Zombie', w('three or more'))).toBe(true);
    expect(ok('Creature — Zombie', w('four or more'))).toBe(true);
    const f = face('Creature — Zombie', w('three or more'));
    expect(JSON.stringify(f.abilities)).toContain('"cond":"graveyardPos"');
    expect(JSON.stringify(f.abilities)).toContain('"atLeast":3');
  });
  it('cond: the older wording "is in your graveyard with three or more creature cards above it" still reads the same', () => {
    const old = face('Creature — Zombie', '{B}: Return this card from your graveyard to the battlefield. Activate only if this card is in your graveyard with three or more creature cards above it.');
    const nu = face('Creature — Zombie', '{B}: Return this card from your graveyard to the battlefield. Activate only if three or more creature cards are above this card.');
    const pos = (f: ReturnType<typeof face>) => /"cond":"graveyardPos"[^}]*\}/.exec(JSON.stringify(f.abilities))?.[0];
    expect(pos(old)).toBeDefined();
    expect(pos(old)).toBe(pos(nu));
  });
  it('cond near misses: not "three or fewer", not an exact count, not another card, not a graveyard that is not yours', () => {
    const w = (t: string) => `{B}: Return this card from your graveyard to the battlefield. Activate only if ${t}.`;
    for (const t of ['three or fewer creature cards are above this card', 'three creature cards are above this card', 'three or more creature cards are above target creature', 'three or more creature cards are above this card in an opponent\'s graveyard', 'one or more creature cards are above this card']) {
      const f = face('Creature — Zombie', w(t));
      expect(/"cond":"graveyardPos"/.test(JSON.stringify(f.abilities)) && fullyAutomated(f), t).toBe(false);
    }
  });
  it('filter: "creature attacking the same player or planeswalker" is the attackingSameAs filter, with "another" and in a trigger of the attacker', () => {
    const w = (t: string) => `Whenever this creature attacks, ${t} gains flying until end of turn.`;
    expect(ok('Creature — Human', w('another target creature attacking the same player or planeswalker'))).toBe(true);
    expect(ok('Creature — Human', w('target creature attacking the same player or planeswalker'))).toBe(true);
    expect(JSON.stringify(face('Creature — Human', w('another target creature attacking the same player or planeswalker')).abilities)).toContain('"attackingSameAs":true');
  });
  it('filter near misses: not "the same creature", not "a different player", not "attacking you"', () => {
    const w = (t: string) => `Whenever this creature attacks, ${t} gains flying until end of turn.`;
    for (const t of ['another target creature attacking the same creature', 'another target creature attacking a different player', 'another target creature attacking the same player']) {
      expect(JSON.stringify(face('Creature — Human', w(t)).abilities).includes('"attackingSameAs":true') && fullyAutomated(face('Creature — Human', w(t))), t).toBe(false);
    }
  });
  it('filter: "an Aura card with enchant creature" (land, artifact, enchantment too) is the enchantsType filter in a search', () => {
    const w = (t: string) => `Whenever you cast a Spirit or Arcane spell, you may search your library for ${t}, reveal it, put it into your hand, then shuffle.`;
    expect(ok('Creature — Spirit', w('an Aura card with enchant creature'))).toBe(true);
    expect(ok('Creature — Spirit', w('an Aura card with enchant land'))).toBe(true);
    expect(JSON.stringify(face('Creature — Spirit', w('an Aura card with enchant land')).abilities)).toContain('"enchantsType":"Land"');
  });
  it('filter near misses: "enchant creature you control", "enchant permanent", "enchant player" are no enchantsType', () => {
    const w = (t: string) => `Whenever you cast a Spirit or Arcane spell, you may search your library for ${t}, reveal it, put it into your hand, then shuffle.`;
    for (const t of ['an Aura card with enchant creature you control', 'an Aura card with enchant permanent', 'an Aura card with enchant player']) {
      const f = face('Creature — Spirit', w(t));
      expect(JSON.stringify(f.abilities).includes('"enchantsType"') && fullyAutomated(f), t).toBe(false);
    }
  });
  it('render: the alternative "N or more X are above ~" is one reviewed family with one new alt site in cond.ts', () => {
    expect(EQUIVALENCE_FAMILIES.some((f) => f.id === 'cards-above-self' && f.where.includes('cond.ts'))).toBe(true);
    expect(ALT_SITES['cond.ts']).toBeGreaterThanOrEqual(208);
  });
  it('the readings never touch an automated card without them (a plain activated ability is unchanged)', () => {
    const f = face('Creature — Zombie', '{B}: Return this card from your graveyard to the battlefield.');
    expect(automated(f.abilities)).toBe(true);
    expect(bare(f.abilities).length).toBe(1);
  });
});
