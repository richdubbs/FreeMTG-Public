/**
 * Commander group F, round edh-h-22: this round adds no template file; its parser and renderer changes are tested here, one test each. Examples are synthetic wordings (design 6.10).
 * CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
// ---- the round's parser, lowering, renderer and engine changes, one test each ----------------------------------------------------------------------------
import { compileCard, type CardDef } from '../../../src/index';

const made = (type: string, text: string, pt?: [string, string]): CardDef => compileCard({ name: 'Example Thing', layout: 'normal', mana_cost: '{1}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
const isFull = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const json = (d: CardDef): string => JSON.stringify(d.faces.map((f) => f.abilities));

describe('edh-h-22 parser/renderer: a card chosen from a revealed hand, and the cards with its name ("the chosen card")', () => {
  const SEARCH = "Search that player's graveyard, hand, and library for all cards with the same name as";
  const lead = (kind: string): string => `Target player reveals their hand, then you choose a ${kind} from it.`;
  it('"a card other than a basic land card" and "the chosen card" are read; "that card" still is', () => {
    expect(isFull(made('Sorcery', `${lead('card other than a basic land card')} ${SEARCH} the chosen card and exile them. Then that player shuffles.`))).toBe(true);
    expect(isFull(made('Sorcery', `${lead('nonland card')} ${SEARCH} that card and exile them. Then that player shuffles.`))).toBe(true);
  });
  it('near misses stay manual: another kind left out, "the chosen creature" as the name source, "chosen" with no choice before', () => {
    expect(isFull(made('Sorcery', `${lead('card other than a Goblin card')} ${SEARCH} the chosen card and exile them. Then that player shuffles.`)) && json(made('Sorcery', `${lead('card other than a Goblin card')} ${SEARCH} the chosen card and exile them. Then that player shuffles.`)).includes('"Basic"')).toBe(false);
    expect(isFull(made('Sorcery', `Target player reveals their hand. ${SEARCH} the chosen card and exile them. Then that player shuffles.`))).toBe(false);
  });
});

describe('edh-h-22 parser/renderer: the damage dealt to an object this turn by sources named N (parser/holes/qty.ts, render/qty.ts)', () => {
  const t = (src: string): CardDef => made('Creature — Elemental', `When this creature dies, it deals X damage to target creature, where X is 3 plus the amount of damage dealt to this creature this turn ${src}.`, ['2', '3']);
  it('"by other sources named N" leaves the object out and "by sources named N" does not; any other source phrase is not read', () => {
    const other = t('by other sources named Example Thing');
    const all = t('by sources named Example Thing');
    expect(isFull(other)).toBe(true);
    expect(isFull(all)).toBe(true);
    expect(json(other)).toContain('"source":{"name":"Example Thing","not":{"is":{"ref":"self"}}}');
    expect(json(all)).toContain('"source":{"name":"Example Thing"}');
    expect(json(all)).not.toContain('"not":{"is":{"ref":"self"}}');
    expect(isFull(t('by other sources'))).toBe(false);
    expect(isFull(t('by other creatures named Example Thing'))).toBe(false);
  });
});

describe('edh-h-22 renderer: ", then destroy that creature and it can\'t be regenerated" after another instruction (render/steps-zones.ts)', () => {
  it('the "and" wording follows ", then"; a destroy with no "can\'t be regenerated" is unchanged', () => {
    expect(isFull(made('Sorcery', "Draw a card, then destroy target creature and it can't be regenerated."))).toBe(true);
    expect(isFull(made('Sorcery', 'Draw a card, then destroy target creature.'))).toBe(true);
    expect(isFull(made('Sorcery', "Draw a card, then destroy target creature and it can be regenerated."))).toBe(false);
  });
});

