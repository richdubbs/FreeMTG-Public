/**
 * Group F, round edh-h-55 (big piece "blocked since your last upkeep"): the parser, renderer and capability changes. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard } from '../../../src/index';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { card, fullyAutomated } from '../../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const json = (type: string, text: string): string => JSON.stringify(face(type, text).abilities);
const lead = 'At the beginning of your upkeep, ';

describe('edh-h-55 filter blockedSinceLastUpkeep (parser/holes/cond.ts, rules/history.ts, render/cond.ts; CR 509.1, 500.1)', () => {
  it('"it has blocked or been blocked since your last upkeep" is the object itself, with the history filter (capability filter:blockedSinceLastUpkeep)', () => {
    expect(ENGINE_CAPABILITIES.has('filter:blockedSinceLastUpkeep')).toBe(true);
    const t = `${lead}put a +1/+1 counter on ~ if it has blocked or been blocked since your last upkeep. Otherwise, remove a +1/+1 counter from it.`;
    expect(fullyAutomated(face('Creature — Beast', t))).toBe(true);
    expect(json('Creature — Beast', t)).toContain('"cond":{"cond":"matches","object":{"ref":"self"},"filter":{"blockedSinceLastUpkeep":true}}');
  });
  it('the other wordings of the tense say the same', () => {
    const a = json('Creature — Beast', `${lead}draw a card if it has blocked or been blocked since your last upkeep.`);
    const b = json('Creature — Beast', `${lead}draw a card if it blocked or was blocked since your last upkeep.`);
    expect(a.replace(/"text":"[^"]*",?/g, '')).toBe(b.replace(/"text":"[^"]*",?/g, ''));
  });
  it('near misses stay manual: only blocked, this turn, since the last upkeep of anyone, another subject', () => {
    for (const t of [`${lead}draw a card if it has blocked since your last upkeep.`, `${lead}draw a card if it has blocked or been blocked since the last upkeep.`,
      `${lead}draw a card if it has blocked or been blocked since an opponent's last upkeep.`, `${lead}draw a card if target creature has blocked or been blocked since your last upkeep.`]) {
      expect(fullyAutomated(face('Creature — Beast', t)), t).toBe(false);
    }
  });
  it('a static ability cannot read it (stays manual)', () => {
    const level = compileCard({ name: 'Test Card', layout: 'normal', mana_cost: '{1}', type_line: 'Creature — Beast', oracle_text: '~ gets +1/+1 as long as it has blocked or been blocked since your last upkeep.', colors: [], power: '2', toughness: '2' } as never).automation.level;
    expect(level).not.toBe('full'); // needs sfilter:blockedSinceLastUpkeep, which nothing registers
  });
});

describe('edh-h-55 anaphora (parser/lower/anaphora.ts; CR 608.2c, 201.5, design 6.4): a bare "it" in the condition of a sentence that says "~" once is ~', () => {
  it('"put a +1/+1 counter on ~ if it ..." in an ability with no event of its own', () => {
    expect(fullyAutomated(face('Creature — Beast', `${lead}put a +1/+1 counter on ~ if it has blocked or been blocked since your last upkeep.`))).toBe(true);
    expect(fullyAutomated(face('Creature — Beast', '{T}: Put a +1/+1 counter on ~ if it has blocked or been blocked since your last upkeep.'))).toBe(true);
  });
  it('fails closed where "it" could be something else: no "~" before it, another object named, a target', () => {
    for (const t of [`${lead}draw a card if it has blocked or been blocked since your last upkeep.`,
      `${lead}put a +1/+1 counter on target creature if it has blocked or been blocked since your last upkeep.`,
      `${lead}put a +1/+1 counter on another creature you control if it has blocked or been blocked since your last upkeep.`]) {
      expect(fullyAutomated(face('Creature — Beast', t)), t).toBe(false);
    }
  });
});
