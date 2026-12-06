/**
 * edh-n-14 (Commander worker n-14): the round's reading played through the engine with synthetic cards (invented names, design 6.10). CR cites are from memory (unverified).
 *
 *   CR 613.1c, 613.1f, 404.1, 611.3a   "As long as the top card of your graveyard is a creature card, ~ has the full text of that card and has the text "{2}: Discard a card."":
 *                                      the object's own text is replaced by the top card's text, and the quoted text is added; the effect goes on working when the ability that
 *                                      makes it is itself replaced; it follows the top card as it changes
 */
import { describe, expect, it } from 'vitest';
import { legal, put } from '../../m3/scenario';
import type { GameState } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, card, drive, find, full, resolveAll, scenario } from '../r3-cost/support';

const SHIFT = card('Test Text Shifter', 'Creature — Shapeshifter', 'As long as the top card of your graveyard is a creature card, ~ has the full text of that card and has the text "{2}: Discard a card."\n{2}: Discard a card.', '{2}', ['0', '1']);
const TINKER = card('Test Gy Tinker', 'Creature — Human', '{0}: You gain 1 life.', '{0}', ['2', '2']);
const FLIER = card('Test Gy Flier', 'Creature — Bird', 'Flying\nWhenever ~ attacks, you gain 3 life.', '{0}', ['2', '2']);
const LORD = card('Test Gy Lord', 'Creature — Elf', 'Other creatures you control get +1/+1.', '{0}', ['2', '2']);
const RELIC = card('Test Gy Relic', 'Artifact', '{0}: You gain 5 life.', '{0}', undefined);
const CDA = card('Test Gy Swarm', 'Creature — Insect', "~'s power and toughness are each equal to the number of creatures you control.", '{0}', ['*', '*']);
const MAGUS = card('Test Gy Magus', 'Creature — Wizard', 'Nonbasic lands are Mountains.', '{0}', ['2', '2']);
const SHAPE = card('Test Gy Changer', 'Creature — Shapeshifter', 'Changeling', '{0}', ['1', '1']);
const TWIN = card('Test Twin Shifter', 'Creature — Shapeshifter', 'As long as the top card of your graveyard is a creature card, ~ has the full text of that card and has the text "{2}: Discard a card."\n{2}: Discard a card.', '{2}', ['0', '1']);
const FLAG = card('Test Flag Enchantment', 'Enchantment', 'Creatures you control have flying.', '{0}', undefined);
const defs = [MAGUS, SHAPE, TWIN, FLAG, CDA, SHIFT, TINKER, FLIER, LORD, RELIC];
const lifeOf = (s: GameState, p: 'p1' | 'p2' = 'p1'): number => s.players.find((x) => x.id === p)!.life;
const clear = (s: GameState, p: 'p1' | 'p2'): void => { for (const id of s.zones.graveyard[p]!) delete s.objects[id]; s.zones.graveyard[p] = []; };
const setGy = (s: GameState, p: 'p1' | 'p2', names: string[]): void => { clear(s, p); for (const n of names) put(s, p, 'graveyard', n); };
const chars = (s: GameState) => getChars(s, find(s, 'Test Text Shifter', 'battlefield', 'p1'));
const activations = (s: GameState) => {
  const id = find(s, 'Test Text Shifter', 'battlefield', 'p1');
  return legal(s, 'p1', 'activate').filter((a) => a.action.type === 'activate' && a.action.source === id).map((a) => a.action);
};
const abilityKinds = (s: GameState): string[] => chars(s).abilities.map((a) => a.def.kind);

describe('the card is fully automated', () => {
  it('has no manual part', () => expect(full(SHIFT)).toBe(true));
});

describe('"~ has the full text of that card and has the text ..." (CR 613.1c, 613.1f)', () => {
  const start = (): GameState => scenario([], { p1: { battlefield: ['Test Text Shifter', 'Plains', 'Plains'], hand: ['Plains'] }, defs });
  it('with no creature card on top of the graveyard it has only its own text', () => {
    const s = start();
    expect(activations(s).length).toBe(1); // {2}: Discard a card.
    setGy(s, 'p1', ['Test Gy Relic']);
    expect(activations(s).length).toBe(1); // an artifact card on top: nothing is taken
    expect(abilityKinds(s)).toEqual(['static', 'activated']);
  });
  it('takes the text of a creature card on top: its ability is there, and the quoted text too', () => {
    const s = start();
    setGy(s, 'p1', ['Test Gy Relic', 'Test Gy Tinker']);
    const acts = activations(s);
    expect(acts.length).toBe(2); // {0}: gain 1 life and {2}: discard a card
    const gain = acts.find((a) => (a as { ability?: unknown }).ability !== undefined || true)!;
    expect(gain).toBeDefined();
    // the Shifter's own printed activated ability is replaced, not doubled: one discard ability only
    const defsOf = chars(s).abilities.filter((a) => a.def.kind === 'activated').map((a) => a.def.text ?? '');
    expect(defsOf.filter((t) => /discard/i.test(t)).length).toBe(1);
    expect(defsOf.filter((t) => /gain 1 life/i.test(t)).length).toBe(1);
  });
  it('plays the copied ability with the Shifter as its source', () => {
    const s0 = start();
    setGy(s0, 'p1', ['Test Gy Tinker']);
    const gainKey = chars(s0).abilities.find((a) => a.def.kind === 'activated' && /gain 1 life/i.test(a.def.text ?? ''))!.key;
    const action = activations(s0).find((a) => (a as { ability?: string }).ability === gainKey);
    expect(action).toBeDefined();
    const s1 = resolveAll(act(s0, action!));
    expect(lifeOf(s1)).toBe(lifeOf(s0) + 1);
  });
  it('follows the top card: a new top card changes the text, and a non-creature top card takes it away', () => {
    const s = start();
    setGy(s, 'p1', ['Test Gy Tinker']);
    expect(activations(s).length).toBe(2);
    setGy(s, 'p1', ['Test Gy Tinker', 'Test Gy Lord']); // the Lord on top: no activated ability of its own
    expect(activations(s).length).toBe(1);
    setGy(s, 'p1', ['Test Gy Lord', 'Test Gy Relic']); // an artifact on top: nothing is taken, the printed text is back
    expect(abilityKinds(s)).toEqual(['static', 'activated']);
    setGy(s, 'p1', ['Test Gy Relic', 'Test Gy Tinker']);
    expect(activations(s).length).toBe(2);
  });
  it('takes keywords and triggered abilities too', () => {
    const s = start();
    setGy(s, 'p1', ['Test Gy Flier']);
    const c = chars(s);
    expect(c.keywords.some((k) => k.keyword === 'flying')).toBe(true);
    expect(c.abilities.some((a) => a.def.kind === 'triggered')).toBe(true);
    setGy(s, 'p1', ['Test Gy Tinker']);
    expect(chars(s).keywords.some((k) => k.keyword === 'flying')).toBe(false);
  });
  it('takes a static ability: the copied anthem pumps the other creatures but not the Shifter itself (a 2/2, the Lord\'s own power and toughness, Volrath\'s Shapeshifter rulings 2004-10-04)', () => {
    const s = scenario([], { p1: { battlefield: ['Test Text Shifter', 'Test Gy Tinker'] }, defs });
    setGy(s, 'p1', ['Test Gy Lord']);
    const tinker = getChars(s, find(s, 'Test Gy Tinker', 'battlefield', 'p1'));
    expect(tinker.power).toBe('3');
    expect(chars(s).power).toBe('2'); // "other creatures": not pumped; "the full text" gives the card's listed power and toughness (rulings 2004-10-04)
    setGy(s, 'p1', ['Test Gy Tinker']);
    expect(getChars(s, find(s, 'Test Gy Tinker', 'battlefield', 'p1')).power).toBe('2');
  });
  it('reads only your own graveyard: a creature card on top of an opponent\'s graveyard gives nothing', () => {
    const s = start();
    setGy(s, 'p2', ['Test Gy Tinker']);
    setGy(s, 'p1', []);
    expect(activations(s).length).toBe(1);
    expect(abilityKinds(s)).toEqual(['static', 'activated']);
  });
  it('takes a characteristic-defining ability: it sets the Shifter\'s power and toughness (a base value it has no text for otherwise)', () => {
    const s = scenario([], { p1: { battlefield: ['Test Text Shifter', 'Test Gy Tinker'] }, defs });
    setGy(s, 'p1', ['Test Gy Swarm']);
    expect(chars(s).power).toBe('2'); // two creatures: the Shifter and the Tinker
    setGy(s, 'p1', ['Test Gy Relic']);
    expect(chars(s).power).toBe('0');
  });
  it('the quoted discard ability works: it costs {2} and discards a card from hand', () => {
    const s0 = start();
    setGy(s0, 'p1', ['Test Gy Tinker']);
    const key = chars(s0).abilities.find((a) => a.def.kind === 'activated' && /discard/i.test(a.def.text ?? ''))!.key;
    const action = activations(s0).find((a) => (a as { ability?: string }).ability === key);
    expect(action).toBeDefined();
    const s1 = drive(act(s0, action!));
    expect(resolveAll(s1).zones.hand.p1!.length).toBe(0);
  });
  it('CR 613.1c: the text is replaced in layer 3, so what other effects grant to the Shifter stays (an enchantment older than the Shifter gives flying)', () => {
    const s = scenario([], { p1: { battlefield: ['Test Flag Enchantment', 'Test Text Shifter'] }, defs });
    expect(chars(s).keywords.some((k) => k.keyword === 'flying')).toBe(true);
    setGy(s, 'p1', ['Test Gy Tinker']);
    expect(chars(s).keywords.some((k) => k.keyword === 'flying')).toBe(true);
  });
  it('CR 613.1c, 613.1d: a copied static ability that works in an earlier layer than 6 applies (a copied Changeling makes it every creature type)', () => {
    const s = start();
    setGy(s, 'p1', ['Test Gy Changer']);
    expect(chars(s).subtypes.length).toBeGreaterThan(5);
    setGy(s, 'p1', ['Test Gy Tinker']);
    expect(chars(s).subtypes).toEqual(['Human']); // the Tinker's listed types (rulings 2004-10-04)
    setGy(s, 'p1', ['Test Gy Relic']);
    expect(chars(s).subtypes).toEqual(['Shapeshifter']); // no creature card on top: its own
  });
  it('another card with the same text on top is finite: the Shifter has that card\'s text, and nothing loops', () => {
    const s = scenario([], { p1: { battlefield: ['Test Text Shifter', 'Plains', 'Plains'], hand: ['Plains'] }, defs });
    setGy(s, 'p1', ['Test Twin Shifter']);
    const c = chars(s);
    expect(c.abilities.length).toBeLessThan(10);
    expect(c.abilities.some((a) => a.def.kind === 'activated')).toBe(true);
  });
});
