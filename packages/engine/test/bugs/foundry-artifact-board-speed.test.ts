/**
 * Fabrication Foundry ("{2}{W}, {T}, Exile one or more other artifacts you control with total mana value X: Return target artifact card with mana value X or
 * less from your graveyard to the battlefield.", CR 107.3a, 118.3) on a board of many artifacts: whether it can be activated tries every X and many sets of
 * artifacts with that total mana value. Each artifact's mana value is read once per check, so the player's actions are listed quickly.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef } from '../../src/index';
import { scenario } from '../m3/scenario';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));

const ARTIFACTS = ['Scene of the Crime', 'Ichor Wellspring', 'Simulacrum Synthesizer', 'Spyglass Siren', 'Memnite', 'Ornithopter', 'Ornithopter', 'Memnite', 'Millikin', 'Myr Retriever'];

describe('Fabrication Foundry with many artifacts', () => {
  it('lists the actions quickly (about 0.15 s; 1.3 s before each value was read once), the Foundry among them', () => {
    const s = scenario(['Plains', 'Island'], {
      defs: [...new Set([...ARTIFACTS, 'Fabrication Foundry', 'Novice Inspector'])].map(indexCard),
      p1: {
        battlefield: ['Fabrication Foundry', 'Plains', ...ARTIFACTS, 'Simulacrum Synthesizer', 'Memnite', 'Ornithopter'],
        graveyard: ['Novice Inspector'],
      },
    });
    legalActions(s, 'p1'); // the modules and the card definitions warm up
    const t0 = performance.now();
    const actions = legalActions(s, 'p1');
    const ms = performance.now() - t0;
    expect(actions.some((a) => a.action.type === 'activate' && s.objects[(a.action as { source: string }).source]?.defId === 'Fabrication Foundry')).toBe(true);
    expect(ms).toBeLessThan(700);
  });
});
