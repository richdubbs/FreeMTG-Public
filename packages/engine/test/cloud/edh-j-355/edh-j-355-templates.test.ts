/**
 * edh-j-355: the readings of the round (the stickerCount quantity, three templates) and their near misses (fail closed), parse and render. Each is played in edh-j-355-scenarios.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { card, full } from '../cmd3/helpers';

const creature = (text: string): ReturnType<typeof card> => card('Test Sticker Probe', 'Creature — Test', text, ['1', '1']);
const artifact = (text: string): ReturnType<typeof card> => card('Test Sticker Probe', 'Artifact', text);

describe('the stickerCount quantity (CR 123.1)', () => {
  it('"for each name sticker on it" is read on the creature itself; "for each sticker on it" and the other kinds say the kind', () => {
    for (const k of ['name', 'art', 'ability', 'power and toughness']) {
      expect(full(creature(`{T}: This creature gets +1/+1 until end of turn for each ${k} sticker on it.`)), k).toBe(true);
    }
    expect(JSON.stringify(creature('{T}: This creature gets +1/+1 until end of turn for each art sticker on it.').faces[0]!.abilities)).toContain('"q":"stickerCount"');
  });
  it('near miss: stickers on another object, or a word that is not a sticker kind, stay manual', () => {
    for (const t of ['{T}: This creature gets +1/+1 until end of turn for each name sticker on target creature.', '{T}: This creature gets +1/+1 until end of turn for each hat sticker on it.', '{T}: This creature gets +1/+1 until end of turn for each name sticker.', '{T}: Target creature gets +1/+0 until end of turn for each name sticker on it.', '{1}: Another target creature gets +1/+0 until end of turn for each ability sticker on it.', '{T}: Put a +1/+1 counter on target creature for each name sticker on it.']) {
      expect(full(creature(t)), t).toBe(false);
    }
  });
});

describe('until a duration, a target becomes a creature in addition (eff.edhj355.dur.becomes.pt.creature.inAddition, CR 205.1b, 613.4b)', () => {
  it('read with the duration first; the duration last, no "in addition", or another type word stay as written', () => {
    expect(full(artifact('{T}: Until your next turn, target artifact you control becomes a 5/5 creature in addition to its other types.'))).toBe(true);
    expect(full(artifact('{T}: Until end of turn, target artifact you control becomes a 4/4 creature in addition to its other types.'))).toBe(true);
    expect(JSON.stringify(artifact('{T}: Until your next turn, target artifact you control becomes a 5/5 creature.').faces[0]!.abilities)).not.toContain('"add":["Creature"]'); // the older reading replaces the types: not this template
    expect(full(artifact('{T}: Until your next turn, target artifact you control becomes a 5/5 creature in addition to its other colors.'))).toBe(false);
  });
});

describe('any number of cards put onto the battlefield face down, with the set characteristics (CR 708.2a, 708.4, 613.2b)', () => {
  it('read with the rider "They\'re 5/5 artifact creatures."; another size or type, or no face down, stays manual', () => {
    expect(full(artifact('{T}: Put any number of cards from your hand onto the battlefield face down. They\'re 5/5 artifact creatures.'))).toBe(true);
    expect(full(artifact('{T}: Put any number of cards from your hand onto the battlefield face down.'))).toBe(true);
    expect(full(artifact('{T}: Put any number of cards from your hand onto the battlefield face down. They\'re 4/4 artifact creatures.'))).toBe(false);
    expect(full(artifact('{T}: Put any number of cards from your hand onto the battlefield. They\'re 5/5 artifact creatures.'))).toBe(false);
    expect(full(artifact('{T}: Put any number of cards from your graveyard onto the battlefield face down tapped.'))).toBe(false);
  });
});
