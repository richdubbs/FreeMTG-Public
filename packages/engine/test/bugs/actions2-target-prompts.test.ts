/**
 * Target questions: the count and the rule of the set they say (one for each player / color), and only candidates that can be part of a legal set are
 * offered (CR 601.2c, 115.1, 601.3b, 603.3d).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type OracleCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';
import { mpScenario } from '../m12/rules/helpers';

const FLASH_PHOTOGRAPHY = compileCard({ layout: 'normal', name: 'Flash Photography', mana_cost: '{2}{U}{U}', type_line: 'Sorcery', colors: ['U'],
  oracle_text: "You may cast this spell as though it had flash if it targets a permanent you control.\nCreate a token that's a copy of target permanent.\nFlashback {4}{U}{U}" } as OracleCard);

const castTo = (s: Parameters<typeof act>[0], name: string, player: 'p1' | 'p2' = 'p1') => act(s, { type: 'cast', player, card: find(s, name, 'hand', player) });

describe('X-3 / W3-3: the count of a "for each player / color" question', () => {
  it('Afterlife from the Loam says up to 2, one for each player', () => {
    const s = scenario(['Afterlife from the Loam', 'Grizzly Bears', 'Serra Angel', 'Swamp'], { p1: { hand: ['Afterlife from the Loam'], battlefield: Array(9).fill('Swamp'), graveyard: ['Grizzly Bears', 'Serra Angel'] }, p2: { graveyard: ['Grizzly Bears'] } });
    const d = castTo(s, 'Afterlife from the Loam').pending as { prompt: string; max: number };
    expect(d.max).toBe(2);
    expect(d.prompt).not.toMatch(/0 to 1 /);
    expect(d.prompt).toMatch(/0 to 2 targets \(one for each player\)/);
  }, 30000);

  it('All Suns\' Dawn says one of each color', () => {
    const s = scenario(["All Suns' Dawn", 'Grizzly Bears', 'Llanowar Elves', 'Serra Angel', 'Forest'], { p1: { hand: ["All Suns' Dawn"], battlefield: Array(5).fill('Forest'), graveyard: ['Grizzly Bears', 'Llanowar Elves', 'Serra Angel'] } });
    const d = castTo(s, "All Suns' Dawn").pending as { prompt: string; max: number };
    expect(d.prompt).toMatch(new RegExp(`0 to ${d.max} targets \\(one of each color\\)`));
  }, 30000);

  it('Turf War does not say "2 to 1"', () => {
    const s = scenario(['Turf War', 'Mountain', 'Hill Giant', 'Forest'], { p1: { hand: ['Turf War'], battlefield: [...Array(5).fill('Mountain'), 'Hill Giant'] }, p2: { battlefield: ['Forest'] } });
    let t = castTo(s, 'Turf War');
    if (t.pending?.kind === 'payCost') t = pass(pass(answer(t, { kind: 'payCost', auto: true })));
    const d = t.pending as { kind: string; prompt: string };
    expect(d.kind).toBe('chooseTargets');
    expect(d.prompt).not.toMatch(/2 to 1/);
    expect(d.prompt).toMatch(/Choose 2 targets \(one for each player\)/);
  }, 30000);
});

describe('Z-3: candidates the engine would refuse are not offered', () => {
  it('Flash Photography cast at instant speed offers only permanents its caster controls', () => {
    expect(FLASH_PHOTOGRAPHY.automation?.level ?? 'full').toBe('full');
    const s0 = mpScenario({ players: 3, cards: ['Island', 'Hill Giant', 'Grizzly Bears'], defs: [FLASH_PHOTOGRAPHY], zones: { p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Flash Photography'], battlefield: [...Array(4).fill('Island'), 'Hill Giant'] } } });
    const s = applyAction(s0, { type: 'pass', player: 'p1' }).state;
    const c = applyAction(s, { type: 'cast', player: 'p2', card: find(s, 'Flash Photography', 'hand', 'p2') });
    expect(c.error).toBeUndefined();
    const d = c.state.pending as { kind: string; objects: string[] };
    expect(d.kind).toBe('chooseTargets');
    expect(d.objects.length).toBeGreaterThan(0);
    expect(d.objects.every((id) => c.state.objects[id]!.controller === 'p2')).toBe(true);
  }, 30000);

  it('Call of the Death-Dweller (total mana value 3 or less) does not offer a creature card worth more than 3', () => {
    const s = scenario(['Call of the Death-Dweller', 'Swamp', 'Serra Angel', 'Grizzly Bears'], { p1: { hand: ['Call of the Death-Dweller'], battlefield: Array(3).fill('Swamp'), graveyard: ['Serra Angel', 'Grizzly Bears'] } });
    const d = castTo(s, 'Call of the Death-Dweller').pending as { kind: string; objects: string[] };
    expect(d.kind).toBe('chooseTargets');
    expect(d.objects).toEqual([find(s, 'Grizzly Bears', 'graveyard')]);
  }, 30000);
});

describe('A-35: a trigger whose second target reads the first offers only first targets with a completion', () => {
  it('Spawnbroker does not offer Llanowar Elves (no opponent creature has power 1 or less)', () => {
    const s = scenario(['Spawnbroker', 'Island', 'Llanowar Elves', 'Craw Wurm', 'Hill Giant'], { p1: { hand: ['Spawnbroker'], battlefield: ['Island', 'Island', 'Island', 'Llanowar Elves', 'Craw Wurm'] }, p2: { battlefield: ['Hill Giant'] } });
    let t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Spawnbroker', 'hand') });
    t = answer(t, { kind: 'payCost', auto: true });
    t = pass(pass(t));
    const d = t.pending as { kind: string; objects: string[] };
    expect(d.kind).toBe('chooseTargets');
    expect(d.objects).not.toContain(find(t, 'Llanowar Elves', 'battlefield'));
    expect(d.objects).toContain(find(t, 'Craw Wurm', 'battlefield'));
  }, 30000);
});

describe('Z5-4: an activated ability whose second target shares a type with the first', () => {
  it('Gauntlets of Chaos does not offer lands when the opponent has no land', () => {
    const s = scenario(['Gauntlets of Chaos', 'Island', 'Grizzly Bears', 'Darksteel Colossus'], { p1: { battlefield: [...Array(6).fill('Island'), 'Gauntlets of Chaos', 'Grizzly Bears'] }, p2: { battlefield: ['Darksteel Colossus'] } });
    const r = applyAction(s, { type: 'activate', player: 'p1', source: find(s, 'Gauntlets of Chaos', 'battlefield'), ability: 'p:0:0' });
    expect(r.error).toBeUndefined();
    let t = r.state;
    if (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
    const d = t.pending as { kind: string; objects: string[] };
    expect(d.kind).toBe('chooseTargets');
    expect(d.objects).toContain(find(s, 'Grizzly Bears', 'battlefield'));
    expect(d.objects.some((id) => t.objects[id]!.defId === s.objects[find(s, 'Island', 'battlefield')]!.defId)).toBe(false);
  }, 30000);
});
