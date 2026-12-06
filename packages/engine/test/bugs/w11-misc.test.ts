/**
 * Small fixes: a draw by an effect is logged once (CR 121.1, 121.2); a target's text has no run of spaces where the card's own name was (Mirko, Obsessive
 * Theorist); the choice between two instructions says what each one does (Jinnie Fay, Jetmir's Second; CR 608.2d, 614.1a); and the payment planner counts
 * mana a replacement multiplies (Mana Reflection; CR 106.12, 614.1a, 605.1a).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard } from '../../src/index';
import { compiledDefs } from '../fixtures';
import { act, answer, find, labels, pool, scenario, zoneNames } from '../m3/scenario';

const oc = (name: string, mana_cost: string, type_line: string, oracle_text: string) =>
  compileCard({ name, layout: 'normal', mana_cost, type_line, oracle_text, colors: [], keywords: [] } as unknown as OracleCard);
const PREORDAIN = oc('Preordain', '{U}', 'Sorcery', 'Scry 2, then draw a card. (To scry 2, look at the top two cards of your library, then put any number of them on the bottom and the rest on top in any order.)');
const DIVINATION = oc('Divination', '{2}{U}', 'Sorcery', 'Draw two cards.');
const DUAL = oc('Test Dual', '', 'Land', '{T}: Add {G} or {W}.');

const text = (l: GameState['log'][number]): string => (l as { privateText?: { text: string } }).privateText?.text ?? l.text;

/** Pays and passes until the stack is empty (scry: every card stays on top). */
function resolveAll(s: GameState): GameState {
  for (let i = 0; i < 30 && s.pending; i++) {
    const d = s.pending as { kind: string; player: 'p1' | 'p2' };
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [] });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as never);
    else if (d.kind === 'priority' && s.zones.stack.length > 0) s = act(s, { type: 'pass', player: d.player });
    else break;
  }
  return s;
}

describe('a draw by an effect is logged once (CR 121.1, 121.2)', () => {
  it('Preordain draws one card: one log line', () => {
    let s = scenario(['Island'], { defs: [PREORDAIN], p1: { hand: ['Preordain'], battlefield: ['Island'] } });
    const mark = s.log.length;
    const hand = s.zones.hand.p1!.length;
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Preordain', 'hand', 'p1') }));
    expect(s.zones.stack).toEqual([]);
    expect(s.zones.hand.p1!.length).toBe(hand); // Preordain left, one card came
    const draws = s.log.slice(mark).filter((l) => / draws /.test(text(l)));
    expect(draws.map(text)).toEqual([`Alice draws ${zoneNames(s, 'hand', 'p1').at(-1)}.`]);
  });
  it('Divination draws two cards: one log line for both cards, naming them to the drawer only', () => {
    let s = scenario(['Island'], { defs: [DIVINATION], p1: { hand: ['Divination'], battlefield: ['Island', 'Island', 'Island'] } });
    const mark = s.log.length;
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Divination', 'hand', 'p1') }));
    expect(s.zones.stack).toEqual([]);
    const draws = s.log.slice(mark).filter((l) => / draws /.test(text(l)));
    expect(draws).toHaveLength(1);
    expect(draws[0]!.text).toBe('Divination resolves: Alice draws two cards.'); // the public line hides the cards (CR 400.2)
    const drawn = zoneNames(s, 'hand', 'p1').slice(-2);
    expect(draws.map((l) => (l as { privateText?: { players: string[]; text: string } }).privateText)).toEqual([{ players: ['p1'], text: `Divination resolves: Alice draws ${drawn.join(', ')}.` }]);
  });
});

describe("a target's text keeps one space where the card's name was", () => {
  it("Mirko, Obsessive Theorist: \"target creature card with power less than ~'s from your graveyard\"", () => {
    const def = compiledDefs(['Mirko, Obsessive Theorist'])[0]!;
    const specs = JSON.stringify(def).match(/"text":"target creature card[^"]*"/g) ?? [];
    expect(specs).toEqual([`"text":"target creature card with power less than ~'s from your graveyard"`]);
  });
});

describe("a target's text keeps one space before the card's own name (Adarkar Valkyrie)", () => {
  it('"target creature other than ~": no run of spaces', () => {
    const def = compileCard({ name: 'Adarkar Valkyrie', layout: 'normal', mana_cost: '{4}{W}{W}', type_line: 'Creature — Angel', power: '5', toughness: '5', colors: ['W'], keywords: ['Flying', 'Vigilance'],
      oracle_text: 'Flying, vigilance\n{T}: When target creature other than Adarkar Valkyrie dies this turn, return that card to the battlefield under your control.' } as unknown as OracleCard);
    const specs = JSON.stringify(def).match(/"text":"target creature other than[^"]*"/g) ?? [];
    expect(specs.length).toBeGreaterThan(0);
    expect(specs.every((t) => t === '"text":"target creature other than ~"')).toBe(true);
  });
});

describe("a choice between two instructions says what each does (CR 608.2d, 614.1a)", () => {
  it("Jinnie Fay, Jetmir's Second: the options name the Cats and the Dogs, and the chosen one is made", () => {
    let s = scenario(["Jinnie Fay, Jetmir's Second", 'Raise the Alarm', 'Plains'], { p1: { hand: ['Raise the Alarm'], battlefield: ["Jinnie Fay, Jetmir's Second", 'Plains', 'Plains'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Raise the Alarm', 'hand', 'p1') });
    s = answer(s, { kind: 'payCost', auto: true } as never);
    for (let i = 0; i < 6 && (s.pending as { kind: string }).kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    expect((s.pending as { kind: string }).kind).toBe('yesNo');
    s = answer(s, { kind: 'yesNo', yes: true } as never);
    const d = s.pending as { kind: string; options: { id: string; label: string }[] };
    expect(d.kind).toBe('chooseOption');
    expect(d.options.map((o) => o.label)).toEqual(['Create two 2/2 green Cat creature tokens with haste', 'Create two 3/1 green Dog creature tokens with vigilance']);
    s = answer(s, { kind: 'chooseOption', ids: [d.options[1]!.id] } as never);
    const dogs = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && (s.defs[s.objects[id]!.defId]?.faces[0]?.subtypes ?? []).includes('Dog'));
    expect(dogs).toHaveLength(2);
  });
});

describe('a choice between two instructions that read a target', () => {
  it('"Tap all untapped Elves target player controls, or untap all tapped Elves that player controls": the labels read the target, never a renderer marker', () => {
    const TURN = oc('Test Turnabout', '{U}', 'Instant', 'Tap all untapped Elves target player controls, or untap all tapped Elves that player controls.');
    let s = scenario(['Island', 'Llanowar Elves'], { defs: [TURN], p1: { hand: ['Test Turnabout'], battlefield: ['Island'] }, p2: { battlefield: ['Llanowar Elves'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Turnabout', 'hand', 'p1') });
    for (let i = 0; i < 10 && s.pending && (s.pending as { kind: string }).kind !== 'chooseOption'; i++) {
      const d = s.pending as { kind: string; player: 'p1' | 'p2'; players?: string[] };
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
      else s = act(s, { type: 'pass', player: d.player });
    }
    const d = s.pending as { kind: string; options: { label: string }[] };
    expect(d.kind).toBe('chooseOption');
    expect(d.options.some((o) => o.label.includes('[cannot'))).toBe(false);
    expect(d.options.map((o) => o.label)).toEqual([expect.stringMatching(/^Tap all untapped Elves/), expect.stringMatching(/^Untap all tapped Elves/)]);
  });
});

describe('the payment planner counts mana a replacement multiplies (CR 106.12, 614.1a)', () => {
  it('Mana Reflection and one Forest: Grizzly Bears ({1}{G}) is offered and cast', () => {
    let s = scenario(['Mana Reflection', 'Forest', 'Grizzly Bears'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Mana Reflection', 'Forest'] } });
    expect(labels(s, 'p1')).toContain('Cast Grizzly Bears');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand', 'p1') });
    if ((s.pending as { kind: string }).kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
    expect(s.zones.stack.map((id) => s.objects[id]!.defId)).toContain('Grizzly Bears');
    expect(pool(s, 'p1')).toBe('');
  });
  it('without Mana Reflection one Forest still does not pay for Grizzly Bears', () => {
    const s = scenario(['Forest', 'Grizzly Bears'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest'] } });
    expect(labels(s, 'p1')).not.toContain('Cast Grizzly Bears');
  });
  it('Mana Reflection and a land of two colors: its two mana are one type, so {G}{W} is not offered from it alone', () => {
    const s = scenario(['Mana Reflection', 'Voice of Resurgence', 'Grizzly Bears'], { defs: [DUAL], p1: { hand: ['Voice of Resurgence', 'Grizzly Bears'], battlefield: ['Mana Reflection', 'Test Dual'] } });
    const l = labels(s, 'p1');
    expect(l).toContain('Cast Grizzly Bears');
    expect(l).not.toContain('Cast Voice of Resurgence');
  });
});
