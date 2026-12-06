import { describe, expect, it } from 'vitest';
import { applyAction, legalActions } from '../../src/index';
import { find, scenario } from '../m3/scenario';
import { mpScenario } from '../m12/rules/helpers';

const nonMana = (s: any, p: any) => legalActions(s, p).filter((a) => a.kind === 'activate' && !(a as any).isMana);

describe('a spec whose filter reads another target is searched as a whole (CR 601.2c, 602.2b, 115.1)', () => {
  it('Searing Blaze with only an opponent creature', () => {
    const s = scenario(['Searing Blaze', 'Mountain', 'Hill Giant'], { p1: { hand: ['Searing Blaze'], battlefield: ['Mountain', 'Mountain'] }, p2: { battlefield: ['Hill Giant'] } });
    const r = applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'Searing Blaze', 'hand') });
    expect(r.error).toBeUndefined();
  }, 30000);
  it('The Fall of Kroog when only the second opponent has a land', () => {
    const s = mpScenario({ players: 3, cards: ['The Fall of Kroog', 'Mountain', 'Forest'], zones: { p1: { hand: ['The Fall of Kroog'], battlefield: Array(6).fill('Mountain') }, p3: { battlefield: ['Forest'] } } });
    const r = applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'The Fall of Kroog', 'hand') });
    expect(r.error).toBeUndefined();
  }, 30000);
  it('Searing Blaze with no legal pair is still refused', () => {
    const s = scenario(['Searing Blaze', 'Mountain'], { p1: { hand: ['Searing Blaze'], battlefield: ['Mountain', 'Mountain'] } });
    const r = applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'Searing Blaze', 'hand') });
    expect(r.error).toBeDefined();
  }, 30000);
  it('A-34: Goblin Welder, Gauntlets of Chaos, Keeper of the Dead', () => {
    const a = scenario(['Goblin Welder', 'Ornithopter', 'Bonesplitter', 'Darksteel Colossus'], { p1: { battlefield: ['Goblin Welder', 'Ornithopter'] }, p2: { battlefield: ['Bonesplitter'], graveyard: ['Darksteel Colossus'] } });
    expect(nonMana(a, 'p1').length).toBe(1);
    const b = scenario(['Gauntlets of Chaos', 'Forest', 'Grizzly Bears', 'Hill Giant'], { p1: { battlefield: [...Array(5).fill('Forest'), 'Gauntlets of Chaos', 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] } });
    expect(nonMana(b, 'p1').length).toBe(1);
    const c = mpScenario({ players: 3, cards: ['Keeper of the Dead', 'Swamp', 'Grizzly Bears', 'Hill Giant'], zones: { p1: { battlefield: ['Keeper of the Dead', 'Swamp'], graveyard: ['Grizzly Bears', 'Grizzly Bears'] }, p3: { battlefield: ['Hill Giant'] } } });
    expect(nonMana(c, 'p1').length).toBe(1);
  }, 60000);
});
