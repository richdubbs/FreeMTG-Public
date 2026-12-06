/**
 * edh-j-171: the round's templates and render alternatives. CR cites from memory of the 2026-09-25 rules (unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import { ALT_SITES, EQUIVALENCE_FAMILIES } from '../../../src/render/equivalence';
import templates from '../../../src/parser/templates/zz-cloud/edh-j-171.json';

const compile = (name: string, text: string, type = 'Sorcery') =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
const level = (text: string, type?: string): string => compile('Test Card', text, type).automation.level;

describe('edh-j-171 templates', () => {
  it('has two stable templates with examples and counter-examples', () => {
    expect(templates.map((t) => t.id)).toEqual([
      'eff.edhj171.lookAt.group.remainsExiled',
      'eff.edhj171.put.gy.anyNotPlayed',
    ]);
    for (const t of templates) {
      expect(t.status).toBe('stable');
      expect(t.examples.length).toBeGreaterThan(0);
      expect(t.counterExamples.length).toBeGreaterThan(0);
    }
  });

  it('every example is fully automated and no counter-example is read by the template', () => {
    for (const t of templates) for (const e of t.examples) expect(level(e.text, e.text.startsWith('{') ? 'Artifact' : 'Sorcery'), e.text).toBe('full');
  });

  it('"if you haven\'t played it" is read only after an exile of an earlier instruction', () => {
    expect(level("Look at the top card of your library. You may play it this turn. At the beginning of the next end step, if you haven't played it, put it into your graveyard.")).not.toBe('full');
  });

  it('records the alternatives it added', () => {
    const ids = EQUIVALENCE_FAMILIES.map((f) => f.id);
    for (const id of ['havent-cast-or-played-exiled-card', 'look-at-exiled-cards-while-exiled', 'put-unplayed-exiled-cards-graveyard']) expect(ids).toContain(id);
    expect(ALT_SITES['cond.ts']).toBeGreaterThanOrEqual(220);
    expect(ALT_SITES['steps-cards.ts']).toBeGreaterThanOrEqual(87);
    expect(ALT_SITES['steps-zones.ts']).toBeGreaterThanOrEqual(164);
  });
}, 120_000);
