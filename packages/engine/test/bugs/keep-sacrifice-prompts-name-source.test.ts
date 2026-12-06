/**
 * CR 608.2d, 608.2e: a "choose ... to keep, sacrifice the rest" choice asked of each player while someone else's spell or ability resolves names that spell or
 * ability (Cataclysm, Cataclysmic Gearhulk, Balancing Act, Stick Together). CR 704.5j: the legend rule's choice says why it is asked, and the log says which copy
 * went to the graveyard (a Clone copying a legend reads as the Clone).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, type DecisionAnswer, type GameState } from '../../src/index';
import { act, answer, castAuto, scenario } from '../m3/scenario';

const lines = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n');
const indexCard = (n: string) => compileCard(JSON.parse(lines.find((l) => l.includes(`"name":"${n}"`))!));
const toChoice = (s: GameState): GameState => {
  while (s.pending?.kind === 'priority' && s.zones.stack.length) s = act(s, { type: 'pass', player: s.pending.player });
  return s;
};
const prompt = (s: GameState) => (s.pending as { prompt: string }).prompt;

describe('keep-and-sacrifice choices name their source', () => {
  it('Cataclysmic Gearhulk: the opponent is told which card asks', () => {
    let s = scenario(['Plains', 'Grizzly Bears'], { defs: [indexCard('Cataclysmic Gearhulk')], p1: { hand: ['Cataclysmic Gearhulk'], battlefield: Array(6).fill('Plains') }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } });
    s = toChoice(castAuto(s, 'Cataclysmic Gearhulk'));
    s = toChoice(s);
    expect(s.pending?.player).toBe('p2');
    expect(prompt(s)).toBe('Cataclysmic Gearhulk: choose a creature you control to keep (your other creatures are sacrificed).');
  });
  it('Balancing Act', () => {
    let s = scenario(['Plains'], { defs: [indexCard('Balancing Act')], p1: { hand: ['Balancing Act'], battlefield: Array(5).fill('Plains') }, p2: { battlefield: Array(7).fill('Plains') } });
    s = toChoice(castAuto(s, 'Balancing Act'));
    expect(prompt(s)).toBe('Balancing Act: choose 5 of your permanents to keep; the rest are sacrificed.');
  });
  it('Stick Together (a party)', () => {
    let s = scenario(['Plains'], { defs: [indexCard('Stick Together'), indexCard('Cleric of the Forward Order')], p1: { hand: ['Stick Together'], battlefield: Array(5).fill('Plains') }, p2: { battlefield: ['Cleric of the Forward Order', 'Cleric of the Forward Order'] } });
    s = toChoice(castAuto(s, 'Stick Together'));
    expect(prompt(s)).toBe('Stick Together: choose up to one Cleric you control for your party (the rest of your creatures are sacrificed).');
  });
});

describe('legend rule (CR 704.5j)', () => {
  it('Clone copying your legend: the prompt says why, the log names the Clone as the one put into the graveyard', () => {
    let s = scenario(['Island'], { defs: [indexCard('Clone'), indexCard('Isamaru, Hound of Konda')], p1: { hand: ['Clone'], battlefield: ['Isamaru, Hound of Konda', ...Array(4).fill('Island')] } });
    s = toChoice(castAuto(s, 'Clone'));
    const copy = s.pending as { kind: string; options: string[] };
    s = answer(s, { kind: 'chooseObjects', ids: [copy.options[0]!] } as DecisionAnswer);
    const d = s.pending as { kind: string; options: string[]; rules: string[] };
    expect(d.rules).toContain('CR 704.5j');
    expect(prompt(s)).toBe("Legend rule: you control more than one legendary permanent named Isamaru, Hound of Konda. Choose one to keep; the rest are put into their owners' graveyards.");
    const original = d.options.find((id) => s.objects[id]!.defId === 'Isamaru, Hound of Konda')!;
    s = answer(s, { kind: 'chooseObjects', ids: [original] } as DecisionAnswer);
    expect(s.log.some((l) => l.text === "Isamaru, Hound of Konda (card: Clone) is put into its owner's graveyard (legend rule).")).toBe(true);
  });
  it('world rule (CR 704.5k): the older world permanent goes, and the log says why', () => {
    let s = scenario(['Forest'], { defs: [indexCard('Concordant Crossroads'), indexCard('Living Plane')], p1: { hand: ['Living Plane'], battlefield: ['Concordant Crossroads', ...Array(4).fill('Forest')] } });
    s = toChoice(castAuto(s, 'Living Plane'));
    expect(s.log.some((l) => l.text === "Concordant Crossroads is put into its owner's graveyard (world rule).")).toBe(true);
  });
});
