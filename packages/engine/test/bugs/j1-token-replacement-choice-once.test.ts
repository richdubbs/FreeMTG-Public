/**
 * CR 614.1a, 614.5, 616.1 (from memory, unverified): a replacement effect applies once to an event. When another effect has added tokens to the event first
 * ("those tokens plus that many 1/1 Squirrels"), the added tokens are part of the same event: a choice the replacement's own instructions make (Jinnie Fay's
 * Cats or Dogs, Esix's creature) is made once for all of them.
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../src/index';
import { getChars } from '../../src/rules/characteristics';
import { act, answer, find, pass, scenario } from '../m3/scenario';

type Pending = { kind: string; options?: { id: string; label: string }[] };

function play(cards: string[], firstName: RegExp, pick: (s: GameState, n: number) => unknown): { s: GameState; asked: number } {
  let s = scenario([...cards, 'Raise the Alarm', 'Plains'], { p1: { hand: ['Raise the Alarm'], battlefield: [...cards, 'Plains', 'Plains'] } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Raise the Alarm', 'hand', 'p1') });
  let asked = 0;
  for (let g = 0; g < 60 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); g++) {
    const d = s.pending as unknown as Pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseReplacement') s = answer(s, { kind: 'chooseReplacement', id: (d.options!.find((x) => firstName.test(x.label)) ?? d.options![0]!).id });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseOption' || d.kind === 'chooseObjects') s = answer(s, pick(s, asked++) as never);
    else if (d.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected ${d.kind}`);
  }
  return { s, asked };
}

const name = (s: GameState, id: ObjectId): string => getChars(s, id).name.replace(/ Token$/, '');
const tokens = (s: GameState, n: string): number =>
  s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.objects[id]!.kind === 'token' && name(s, id) === n).length;
const kinds = (s: GameState, sub: string): number =>
  s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && getChars(s, id).subtypes.includes(sub)).length;

describe('Jinnie Fay after Chatterfang: one Cat-or-Dog choice for the whole event', () => {
  const cards = ["Jinnie Fay, Jetmir's Second", 'Chatterfang, Squirrel General'];
  it.each([
    [['0', '1'], 'Cat', 'Dog'],
    [['1', '0'], 'Dog', 'Cat'],
  ])('answers %j: one question, four tokens of the kind chosen', (ids, kind, other) => {
    const { s, asked } = play(cards, /Chatterfang/, (_s, i) => ({ kind: 'chooseOption', ids: [ids[i] ?? '0'] }));
    expect(asked).toBe(1);
    expect(kinds(s, kind)).toBe(4);
    expect(kinds(s, other)).toBe(0);
  });
});

describe('Esix, Fractal Bloom after Peregrin Took: one creature chosen for the whole event', () => {
  it('makes three copies of the one creature chosen, with one question', () => {
    const { s, asked } = play(['Esix, Fractal Bloom', 'Peregrin Took', 'Hushbringer', 'Grizzly Bears'], /Peregrin/, (st, i) => {
      const options = (st.pending as unknown as { options: ObjectId[] }).options;
      const card = (n: string) => options.find((id) => name(st, id) === n && st.objects[id]!.kind !== 'token');
      return { kind: 'chooseObjects', ids: [i === 0 ? card('Grizzly Bears') : card('Hushbringer')] };
    });
    expect(asked).toBe(1);
    expect(tokens(s, 'Grizzly Bears')).toBe(3);
    expect(tokens(s, 'Hushbringer')).toBe(0);
  });
});

describe('the choice frames of a game seen through a wrapper', () => {
  it('an inner frame opened through a Proxy of the game keeps the outer frame collecting', async () => {
    const { inChoiceFrame } = await import('../../src/effects/nested');
    const { uncancellable } = await import('../../src/triggers/stack');
    const { Game } = await import('../../src/core/game');
    const s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } });
    const g = new Game(s, []) as unknown as Record<string, unknown>;
    const own = () => Object.prototype.hasOwnProperty.call(g, 'choose');
    inChoiceFrame(g as never, { record: [], replay: [], at: 0, player: 'p1', source: 'X' }, () => {
      expect(own()).toBe(true);
      inChoiceFrame(uncancellable(g as never), null, () => expect(own()).toBe(true));
      expect(own()).toBe(true);
    });
    expect(own()).toBe(false);
  });
});
