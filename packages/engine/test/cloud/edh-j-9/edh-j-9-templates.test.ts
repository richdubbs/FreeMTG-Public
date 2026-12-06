/**
 * edh-j-9: the hole readings of the round (no template): the `stickered` filter word, the sticker-put event ("you place a sticker", "you put a name sticker on a creature"), the
 * `eventSticker` condition and the `stickerVowels` quantity. Each is played in edh-j-9-scenarios.test.ts; here the parse, the near misses (fail closed) and the rendering.
 */
import { describe, expect, it } from 'vitest';
import { compileCard } from '../../../src/index';
import { card, full } from '../cmd3/helpers';

const typeOf = (text: string, type = 'Creature — Test'): ReturnType<typeof card> => card('Test Sticker Probe', type, text, ['1', '1']);

describe('the stickered filter (CR 123.1)', () => {
  it('"a stickered permanent" is read in a condition; "unstickered", "a stickered land you control" stay as written', () => {
    expect(full(typeOf('This creature has flying as long as you control a stickered permanent.'))).toBe(true);
    expect(full(typeOf('This creature has flying as long as you control a stickered creature.'))).toBe(true);
    expect(full(typeOf('This creature has flying as long as an opponent controls a stickered permanent.'))).toBe(true);
    expect(JSON.stringify(typeOf('This creature has flying as long as you control a stickered land.').faces[0]!.abilities)).toContain('"stickered":true');
  });
  it('near miss: a word that is not a stickered filter is still unknown (fails closed)', () => {
    expect(full(typeOf('This creature has flying as long as you control a stickerless permanent.'))).toBe(false);
    expect(full(typeOf('This creature has flying as long as you control a stickering permanent.'))).toBe(false);
  });
});

describe('the sticker-put event (CR 123.3)', () => {
  it('"you place a sticker", "you put a sticker on ~", "you put a name sticker on a creature" and an opponent\'s placing are read', () => {
    for (const t of ['Whenever you place a sticker, draw a card.', 'Whenever you put a sticker on a creature, draw a card.', 'Whenever you put a name sticker on a creature, draw a card.', 'Whenever an opponent places a sticker, you gain 1 life.', 'Whenever you put a sticker on Test Sticker Probe, you gain 1 life.']) {
      expect(full(typeOf(t)), t).toBe(true);
    }
    const j = JSON.stringify(typeOf('Whenever an opponent places a sticker, you gain 1 life.').faces[0]!.abilities);
    expect(j).toContain('"verb":"putSticker"');
    expect(j).toContain('"actor":"opponent"');
    expect(JSON.stringify(typeOf('Whenever you put a name sticker on a creature, draw a card.').faces[0]!.abilities)).toContain('"sticker":"name"');
  });
  it('near miss: kinds this build does not render or a batch stays manual', () => {
    for (const t of ['Whenever you put one or more stickers on creatures, draw a card.', 'Whenever you place a name sticker, draw a card.']) {
      expect(full(typeOf(t)), t).toBe(false);
    }
  });
});

describe('the art sticker condition (CR 123.1, 603.4)', () => {
  it('"if it\'s an art sticker" after a sticker trigger is read; outside one it cannot be rendered, so the sentence stays manual', () => {
    expect(full(typeOf("Whenever you place a sticker, draw a card. If it's an art sticker, instead draw two cards."))).toBe(true);
    expect(full(typeOf("Whenever you attack, draw a card. If it's an art sticker, instead draw two cards."))).toBe(false);
    expect(full(typeOf("Whenever you place a sticker, draw a card. If it's a hat sticker, instead draw two cards."))).toBe(false);
  });
});

describe('the unique vowels quantity (CR 123.6e)', () => {
  it('"the number of unique vowels on that sticker" and "for each unique vowel on that sticker" are read after a name sticker', () => {
    expect(full(typeOf('When this creature enters, you may put a name sticker on it. You gain X life, where X is the number of unique vowels on that sticker.'))).toBe(true);
    expect(full(typeOf('When this creature enters, you may put a name sticker on it. Put a +1/+1 counter on it for each unique vowel on that sticker.'))).toBe(true);
  });
  it('near miss: another noun after "unique" stays manual', () => {
    expect(full(typeOf('When this creature enters, you may put a name sticker on it. You gain X life, where X is the number of unique consonants on that sticker.'))).toBe(false);
  });
});

describe('name stickers: the letters quantity, the filter and the choose template (CR 123.3, 123.6)', () => {
  it('"the number of u\'s in name stickers on ~" is read only for the card itself and a single letter', () => {
    const ok = (t: string): boolean => full(typeOf(t, 'Enchantment'));
    expect(ok("Whenever you put a sticker on Test Sticker Probe, you gain life equal to the number of u's in name stickers on Test Sticker Probe.")).toBe(true);
    expect(ok("Whenever you put a sticker on Test Sticker Probe, you gain life equal to the number of u's in name stickers on target creature.")).toBe(false);
    expect(ok("Whenever you put a sticker on Test Sticker Probe, you gain life equal to the number of ab's in name stickers on Test Sticker Probe.")).toBe(false);
    expect(ok("Whenever you put a sticker on Test Sticker Probe, you gain life equal to the number of u's in art stickers on Test Sticker Probe.")).toBe(false);
  });
  it('"a creature with a name sticker on it" and the choose template read; art stickers stay manual', () => {
    expect(full(typeOf('{T}: Tap target creature with a name sticker on it.'))).toBe(true);
    expect(full(typeOf('{T}: Tap target creature with an art sticker on it.'))).toBe(true); // edh-j-302: every kind of sticker is modeled
    expect(full(typeOf('When this creature enters, you may put a name sticker on a creature you own.'))).toBe(true);
    expect(full(typeOf('When this creature enters, you may put a name sticker on a nonland permanent you own.'))).toBe(true);
    expect(full(typeOf('When this creature enters, you may put an art sticker on a creature you own.'))).toBe(false);
  });
});

describe('compileCard is the game\'s own compiler', () => { it('is available', () => { expect(typeof compileCard).toBe('function'); }); });

describe('stickerVowels is read only in the resolution that put the sticker (CR 123.6e)', () => {
  it('a trigger on the sticker being put or no sticker step before it stays manual; the reflexive trigger of the putting resolution is read', () => {
    expect(full(typeOf('When this creature enters, you may put a name sticker on it. When you do, you gain X life, where X is the number of unique vowels on that sticker.'))).toBe(true); // since edh-n-13 the reflexive trigger of the resolution that put the sticker reads it (Wolf in _____ Clothing)
    expect(full(typeOf('Whenever you put a name sticker on a creature, you gain X life, where X is the number of unique vowels on that sticker.'))).toBe(false);
    expect(full(typeOf('When this creature enters, you gain X life, where X is the number of unique vowels on that sticker.'))).toBe(false);
  });
});
