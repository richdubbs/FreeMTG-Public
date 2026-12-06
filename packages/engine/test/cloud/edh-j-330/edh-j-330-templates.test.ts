/**
 * edh-j-330: the readings of the round: the plural "become <P/T> <color> <subtypes> creatures with <abilities>" lead (also for "they"), and "when ~ is put into exile" inside a granted quote.
 * Each is played in edh-j-330-scenarios.test.ts; here the parse, the near misses (fail closed) and the rendering.
 */
import { describe, expect, it } from 'vitest';
import { card, full } from '../cmd3/helpers';

const creature = (text: string): ReturnType<typeof card> => card('Test Probe Creature', 'Creature — Test', text, ['1', '1']);

describe('plural becomes with a color (CR 205.1b, 613.1d, 613.4b)', () => {
  it('"any number of target X become P/T <color> <type> creatures with ..." and "they become ..." are read', () => {
    for (const t of [
      'At the beginning of combat on your turn, until end of turn, any number of target lands you control become 2/2 green Elemental creatures with haste and vigilance.',
      'At the beginning of combat on your turn, choose any number of target lands you control. Until end of turn, they become 2/2 green Elemental creatures with haste.',
      'At the beginning of combat on your turn, until end of turn, up to two target artifacts you control become 3/3 white Golem creatures with trample.',
    ]) expect(full(creature(t)), t).toBe(true);
    const j = JSON.stringify(creature('At the beginning of combat on your turn, until end of turn, up to two target artifacts you control become 3/3 white Golem creatures with trample.').faces[0]!.abilities);
    expect(j).toContain('"colors":{"set":["W"]}');
    expect(j).toContain('"set":["Golem"]');
  });
  it('near miss: two colors, an artifact type, an exception or no duration stay manual (fail closed)', () => {
    for (const t of [
      'At the beginning of combat on your turn, until end of turn, any number of target lands you control become 2/2 green and white Elemental creatures with haste.',
      'At the beginning of combat on your turn, until end of turn, any number of target lands you control become 2/2 green Elemental artifact creatures with haste.',
      'At the beginning of combat on your turn, until end of turn, any number of target lands you control become 2/2 green Elemental creatures with haste unless they are tapped.',
    ]) expect(full(creature(t)), t).toBe(false);
  });
});

describe('"when ~ is put into exile" in a granted ability (CR 603.6c, 603.10a)', () => {
  it('is read when granted to a permanent until end of turn; the render gate keeps the printed wording', () => {
    const c = creature('Whenever you cast a spell, target creature you control gains "When this creature is put into exile, draw a card." until end of turn.');
    expect(full(c)).toBe(true);
    expect(JSON.stringify(c.faces[0]!.abilities)).toContain('"to":"exile"');
  });
  it('near miss: a grant to a card in a graveyard or exile ("this card") stays out of full (the look-back is from the battlefield only)', () => {
    for (const t of ['Whenever you cast a spell, target creature card in your graveyard gains "When this card is put into exile, draw a card." until end of turn.', 'Whenever you cast a spell, target card in exile gains "When this card is put into exile, draw a card." until end of turn.']) {
      expect(full(creature(t)), t).toBe(false);
    }
  });
  it('near miss: printed on a card (it would work from the zone it is put into), or naming another origin or object, stays manual', () => {
    for (const t of ['When this creature is put into exile, draw a card.', 'Whenever you cast a spell, target creature you control gains "When this creature is put into exile from the battlefield, draw a card." until end of turn.', 'Whenever you cast a spell, target creature you control gains "When another creature is put into exile, draw a card." until end of turn.']) {
      expect(JSON.stringify(creature(t).faces[0]!.abilities), t).not.toContain('"to":"exile","from"');
    }
    expect(full(creature('When this creature is put into exile, draw a card.'))).toBe(false);
  });
});
