/**
 * edh-j-663 (code edhj663): "As this creature transforms into ~, it becomes a copy of a creature card exiled with it, except its name is ~, it's 4/4, and it's a legendary blue and
 * black Zombie in addition to its other colors and types. Put a number of +1/+1 counters on ~ equal to the number of creature cards exiled with it." (Ludevic, Necrogenius // Olag,
 * Ludevic's Hubris), played with synthetic cards compiled by the game's default compiler. CR cites from memory, unverified.
 *   - CR 607.2a, 712.8: the cards the front face's activated ability exiled as a cost are "exiled with" the permanent, which is one object across its faces
 *   - CR 712.20, 614.1e: the replacement is on the face the permanent transforms into; the controller picks one linked creature card as it transforms
 *   - CR 707.9b, 613.2a: the copy has Olag's name, base 4/4, legendary, blue and black and a Zombie besides what the card has; the counters follow the copy
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, activations, card, drive, find, full, resolveAll, scenario } from '../r4-cost/support';

const face = (name: string, type: string, text: string, pt?: [string, string], colors: string[] = []) => ({ name, mana_cost: '', type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) });
const MORT: CardDef = compileCard({
  name: 'Test Mortician // Test Revenant', layout: 'transform', type_line: 'Legendary Creature — Human Wizard // Legendary Creature — Zombie', colors: ['U', 'B'],
  card_faces: [
    face('Test Mortician', 'Legendary Creature — Human Wizard', 'Exile two creature cards from your graveyard: Transform ~. Activate only as a sorcery.', ['2', '2'], ['U', 'B']),
    face('Test Revenant', 'Legendary Creature — Zombie', "As this creature transforms into Test Revenant, it becomes a copy of a creature card exiled with it, except its name is Test Revenant, it's 4/4, and it's a legendary blue and black Zombie in addition to its other colors and types. Put a number of +1/+1 counters on Test Revenant equal to the number of creature cards exiled with it.", ['4', '4'], ['U', 'B']),
  ],
} as unknown as OracleCard);
const HAWK = card('Test Hawk', 'Creature — Bird', 'Flying', '{0}', ['1', '1'], ['W']);
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2'], ['G']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{0}', ['3', '3'], ['R']);
const defs = [MORT, HAWK, BEAR, OGRE];

const board = (grave: string[]): GameState => scenario([], { defs, p1: { battlefield: ['Test Mortician // Test Revenant'], graveyard: grave } });
const flip = (s: GameState, exile: string[], pick: string | null): GameState => {
  const m = find(s, 'Test Mortician // Test Revenant', 'battlefield', 'p1');
  const a = activations(s, 'Test Mortician // Test Revenant')[0]!;
  const ids = exile.map((n) => find(s, n, 'graveyard', 'p1'));
  const t = drive(act(s, { type: 'activate', player: 'p1', source: m, ability: (a.action as { ability: string }).ability } as never), { objects: [ids] });
  return resolveAll(t, pick === null ? undefined : { objects: [[find(t, pick, 'exile', 'p1')]], options: [[pick]] });
};

describe('Olag, Ludevic\'s Hubris: "As this creature transforms into ~, it becomes a copy of a creature card exiled with it, except ..."', () => {
  it('is full', () => expect(full(MORT)).toBe(true));
  it('compiles to a replacement of the transform with a linked copy and counters', () => {
    const j = JSON.stringify(MORT.faces);
    expect(j).toContain('"what":"transformed"');
    expect(j).toContain('"otherFace":true');
    expect(j).toContain('"link":"exiled"');
  });
  it('the front face alone is a 2/2 and has copied nothing (negative)', () => {
    const s = board(['Test Hawk', 'Test Bear']);
    const m = find(s, 'Test Mortician // Test Revenant', 'battlefield', 'p1');
    expect(s.objects[m]!.face ?? 0).toBe(0);
    expect(getChars(s, m)!.name).toBe('Test Mortician');
  });
  it('transforming copies the picked exiled card: its flying, Olag\'s name, 4/4 plus one counter for each exiled card, legendary blue and black Zombie', () => {
    const s = flip(board(['Test Hawk', 'Test Bear']), ['Test Hawk', 'Test Bear'], 'Test Hawk');
    const m = find(s, 'Test Mortician // Test Revenant', 'battlefield', 'p1');
    expect(s.objects[m]!.face).toBe(1);
    const c = getChars(s, m)!;
    expect(c.name).toBe('Test Revenant');
    expect(`${c.power}/${c.toughness}`).toBe('6/6');
    expect(JSON.stringify(c.keywords ?? c.abilities)).toContain('flying');
    expect(c.supertypes).toContain('Legendary');
    expect(c.subtypes).toContain('Zombie');
    expect(c.subtypes).toContain('Bird');
    expect(c.colors).toEqual(expect.arrayContaining(['U', 'B', 'W']));
    expect(s.objects[m]!.counters['+1/+1']).toBe(2);
  });
  it('NEGATIVE: picking the other card gives that card\'s subtypes and colors, not the first one\'s', () => {
    const s = flip(board(['Test Hawk', 'Test Bear']), ['Test Hawk', 'Test Bear'], 'Test Bear');
    const c = getChars(s, find(s, 'Test Mortician // Test Revenant', 'battlefield', 'p1'))!;
    expect(c.subtypes).toContain('Bear');
    expect(c.subtypes).not.toContain('Bird');
    expect(c.colors).toContain('G');
    expect(c.colors).not.toContain('W');
  });
  it('NEGATIVE: a creature card that stayed in the graveyard is not among the cards exiled with it', () => {
    const s0 = board(['Test Hawk', 'Test Bear', 'Test Ogre']);
    const s = flip(s0, ['Test Hawk', 'Test Bear'], 'Test Hawk');
    const c = getChars(s, find(s, 'Test Mortician // Test Revenant', 'battlefield', 'p1'))!;
    expect(c.subtypes).not.toContain('Ogre');
    expect(s.objects[find(s, 'Test Mortician // Test Revenant', 'battlefield', 'p1')]!.counters['+1/+1']).toBe(2);
  });
});
