/**
 * edh-j-322 (Commander replacement worker 6, round 1): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * the cards' wordings, design 6.10), in four-player games. CR cites are from memory, unverified.
 *
 *   CR 701.23a, 201.2a, 608.2c, 608.2d   "Choose five permanents you control. For each of those permanents, you may search your library for a card with the same name as that permanent. Put
 *                                        those cards onto the battlefield tapped, then shuffle." (Clarion Ultimatum)
 *   CR 701.23a, 201.2a, 608.2c, 110.2a   "For each tapped nonland permanent target opponent controls, search that player's library for a card with the same name as that permanent. Put those
 *                                        cards onto the battlefield under your control, then that player shuffles." (Dichotomancy)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const ELK = card('Test Elk', 'Creature — Elk', '', { pt: ['3', '3'] });
const WOLF = card('Test Wolf', 'Creature — Wolf', '', { pt: ['2', '2'] });
const FOREST = card('Forest', 'Basic Land — Forest', '');
const RELIC = card('Test Relic', 'Artifact', '');
const SPY = card('Test Spy', 'Enchantment', 'Whenever an opponent searches their library, you gain 1 life.');

interface Run { s: GameState; offers: string[][]; asked: number; choices: string[][] }
/** Cast `name`; the script answers: a target question with `target`, the first question of options of `chooseFrom` with those names, a search with `take`. */
function play(s0: GameState, name: string, o: { target?: PlayerId; chooseFrom?: string[]; yes?: boolean; take: (options: string[]) => boolean }): Run {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  const offers: string[][] = [];
  const choices: string[][] = [];
  let asked = 0;
  let chose = o.chooseFrom === undefined;
  for (let g = 0; g < 120 && s.pending && !(s.pending.kind === 'priority' && s.zones.stack.length === 0); g++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'priority') s = pass(s);
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: o.target ?? 'p2' }] } as unknown as DecisionAnswer);
    else if (p.kind === 'yesNo') { asked++; s = answer(s, { kind: 'yesNo', yes: o.yes ?? true }); }
    else if (p.kind === 'chooseObjects' && !chose) {
      chose = true;
      choices.push(p.options.map((id) => s.objects[id]!.defId));
      const want = [...o.chooseFrom!];
      const ids: ObjectId[] = [];
      for (const id of p.options) {
        const i = want.indexOf(s.objects[id]!.defId);
        if (i >= 0) { want.splice(i, 1); ids.push(id); }
      }
      s = answer(s, { kind: 'chooseObjects', ids });
    } else if (p.kind === 'chooseObjects') {
      const names = p.options.map((id) => s.objects[id]!.defId);
      offers.push(names);
      s = answer(s, { kind: 'chooseObjects', ids: o.take(names) ? p.options.slice(0, 1) : [] });
    } else throw new Error(`unexpected ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return { s, offers, asked, choices };
}
const names = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.objects[id]!.defId).sort();
const tappedOf = (s: GameState, p: PlayerId, n: string): boolean[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.objects[id]!.defId === n).map((id) => s.objects[id]!.tapped);
const searches = (s: GameState): number => s.log.filter((l) => /^\w+ searches their library and finds/.test(l.text) || /^\w+ searches \w+'s library and finds/.test(l.text)).length;

const ULTIMATUM = card('Test Ultimatum', 'Sorcery', 'Choose five permanents you control. For each of those permanents, you may search your library for a card with the same name as that permanent. Put those cards onto the battlefield tapped, then shuffle.');

describe('CR 701.23a, 201.2a (Clarion Ultimatum): five permanents chosen, then one optional search finding one card of the same name for each, all put onto the battlefield tapped', () => {
  it('is automated', () => expect(full(ULTIMATUM)).toBe(true));
  const setup = (battlefield: string[], library: string[]): GameState => mpScenario({ players: 4, defs: [ULTIMATUM, BEAR, ELK, WOLF, FOREST, RELIC, SPY], zones: { p1: { hand: ['Test Ultimatum'], battlefield, library }, p2: { battlefield: ['Test Spy', 'Test Wolf'] } } });
  const SIX = ['Test Bear', 'Test Bear', 'Test Elk', 'Forest', 'Test Relic', 'Test Wolf'];
  it('six permanents: five are chosen (the sixth is not); ONE search offers cards named like the chosen ones only, the one Bear card once per chosen Bear at most; the cards enter tapped', () => {
    const s0 = setup(SIX, ['Forest', 'Test Bear', 'Test Elk', 'Test Wolf', 'Test Relic', 'Forest']); // (the top card is drawn before the spell)
    const { s, offers, asked, choices } = play(s0, 'Test Ultimatum', { chooseFrom: ['Test Bear', 'Test Bear', 'Test Elk', 'Forest', 'Test Relic'], take: () => true });
    expect(choices[0]!.length).toBe(6);
    expect(asked).toBe(1);
    expect(offers.flat().includes('Test Wolf')).toBe(false); // the Wolf was not among the five
    expect(offers[0]!.slice().sort()).toEqual(['Forest', 'Test Bear', 'Test Elk', 'Test Relic']);
    expect(searches(s)).toBe(1);
    expect(names(s, 'p1')).toEqual(['Forest', 'Forest', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Elk', 'Test Elk', 'Test Relic', 'Test Relic', 'Test Wolf']); // (the library held one of each of four names plus the Wolf)
    expect(tappedOf(s, 'p1', 'Test Elk').filter(Boolean).length).toBe(1); // the found Elk entered tapped, the Elk already there is untapped
    expect(tappedOf(s, 'p1', 'Test Bear').filter(Boolean).length).toBe(1);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(21); // "whenever an opponent searches their library" saw one search
  });
  it('the Wolf chosen instead of the Elk: a Wolf card is offered and the Elk card is not', () => {
    const s0 = setup(SIX, ['Forest', 'Test Elk', 'Test Wolf', 'Forest']);
    const { offers } = play(s0, 'Test Ultimatum', { chooseFrom: ['Test Bear', 'Test Bear', 'Forest', 'Test Relic', 'Test Wolf'], take: () => true });
    expect(offers.flat().includes('Test Wolf')).toBe(true);
    expect(offers.flat().includes('Test Elk')).toBe(false);
  });
  it('"may": declining is no search (nothing triggers on a search) and the library is still shuffled', () => {
    const s0 = setup(SIX, ['Forest', 'Test Bear', 'Forest']);
    const { s, offers } = play(s0, 'Test Ultimatum', { chooseFrom: ['Test Bear', 'Test Bear', 'Test Elk', 'Forest', 'Test Relic'], yes: false, take: () => true });
    expect(offers).toEqual([]);
    expect(searches(s)).toBe(0);
    expect(names(s, 'p1').length).toBe(6);
    expect(s.log.some((l) => /shuffles/.test(l.text))).toBe(true);
  });
  it('searching and taking nothing: one search, nothing enters', () => {
    const s0 = setup(SIX, ['Forest', 'Test Bear', 'Forest']);
    const { s, offers } = play(s0, 'Test Ultimatum', { chooseFrom: ['Test Bear', 'Test Bear', 'Test Elk', 'Forest', 'Test Relic'], take: () => false });
    expect(offers.length).toBe(1);
    expect(searches(s)).toBe(1);
    expect(names(s, 'p1').length).toBe(6);
  });
  it('fewer than five permanents: all of them are chosen', () => {
    const s0 = setup(['Test Bear', 'Test Elk'], ['Forest', 'Test Bear', 'Test Elk', 'Forest']);
    const { s, offers } = play(s0, 'Test Ultimatum', { take: () => true }); // (no question: all of them are chosen)
    expect(offers[0]!.slice().sort()).toEqual(['Test Bear', 'Test Elk']);
    expect(names(s, 'p1')).toEqual(['Test Bear', 'Test Bear', 'Test Elk', 'Test Elk']);
  });
});

const DICHO = card('Test Dichotomancy', 'Sorcery', "For each tapped nonland permanent target opponent controls, search that player's library for a card with the same name as that permanent. Put those cards onto the battlefield under your control, then that player shuffles.");

describe("CR 701.23a, 201.2a, 110.2a (Dichotomancy): one search of the target opponent's library, a card for each tapped nonland permanent they control, put onto the battlefield under your control; they shuffle", () => {
  it('is automated', () => expect(full(DICHO)).toBe(true));
  const setup = (p2: Parameters<typeof mpScenario>[0] extends infer T ? T : never): GameState => mpScenario(p2);
  const base = (p2bf: (string | { name: string; tapped: boolean })[], p2lib: string[]): GameState => setup({ players: 4, defs: [DICHO, BEAR, ELK, WOLF, FOREST, RELIC, SPY], zones: { p1: { hand: ['Test Dichotomancy'], battlefield: ['Test Spy'] }, p2: { battlefield: p2bf as never, library: p2lib }, p3: { battlefield: [{ name: 'Test Wolf', tapped: true }] as never, library: ['Test Wolf'] } } });
  it("p2's tapped Bear and tapped Forest, untapped Elk: only the Bear's name is searched for (the tapped land and the untapped Elk are not); the Bear enters under your control; p2 shuffles", () => {
    const s0 = base([{ name: 'Test Bear', tapped: true }, { name: 'Forest', tapped: true }, 'Test Elk'], ['Test Bear', 'Test Elk', 'Forest', 'Test Wolf']);
    const { s, offers } = play(s0, 'Test Dichotomancy', { take: () => true });
    expect(offers).toEqual([['Test Bear']]);
    expect(names(s, 'p1')).toEqual(['Test Bear', 'Test Spy']);
    expect(names(s, 'p2')).toEqual(['Forest', 'Test Bear', 'Test Elk']);
    expect(s.objects[s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Bear' && s.objects[id]!.controller === 'p1')!]!.owner).toBe('p2');
    expect(s.log.some((l) => /p2 shuffles|shuffles/.test(l.text))).toBe(true);
    expect(searches(s)).toBe(1);
  });
  it("the searcher is you: p2's library is searched, not yours, and a tapped permanent of another opponent (p3's Wolf) is not counted", () => {
    const s0 = base([{ name: 'Test Bear', tapped: true }], ['Test Bear', 'Test Wolf']);
    const { s, offers } = play(s0, 'Test Dichotomancy', { take: () => true });
    expect(offers.flat().includes('Test Wolf')).toBe(false);
    expect(names(s, 'p3')).toEqual(['Test Wolf']);
    expect(s.log.some((l) => /^Alice searches Bob's library and finds/.test(l.text))).toBe(true); // (Alice is p1, Bob p2)
  });
  it('two tapped Bears and two Bear cards: both may be found; with one Bear card only one', () => {
    const two = play(base([{ name: 'Test Bear', tapped: true }, { name: 'Test Bear', tapped: true }], ['Test Bear', 'Test Bear', 'Test Bear']), 'Test Dichotomancy', { take: () => true });
    expect(two.offers.length).toBe(2);
    expect(names(two.s, 'p1').filter((n) => n === 'Test Bear').length).toBe(2);
    const one = play(base([{ name: 'Test Bear', tapped: true }, { name: 'Test Bear', tapped: true }], ['Test Bear']), 'Test Dichotomancy', { take: () => true });
    expect(names(one.s, 'p1').filter((n) => n === 'Test Bear').length).toBe(1);
  });
  it('no tapped nonland permanent: still a search of that library (nothing can be found) and p2 shuffles', () => {
    const { s, offers } = play(base(['Test Elk', { name: 'Forest', tapped: true }], ['Test Elk', 'Forest']), 'Test Dichotomancy', { take: () => true });
    expect(offers).toEqual([]);
    expect(names(s, 'p1')).toEqual(['Test Spy']);
    expect(searches(s)).toBe(1);
  });
});
