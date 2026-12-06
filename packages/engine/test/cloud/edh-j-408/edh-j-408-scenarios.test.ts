/**
 * edh-j-408 (Commander replacement round of group B/D): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), in four-player games. CR cites are from memory: listed as unverified in the record.
 *
 *   CR 105.1, 105.2, 115.1   "Exile target nonland permanent an opponent controls that isn't exactly two colors."
 *   CR 701.20a, 400.7        "Look at the top six cards of your library. You may reveal a card that's exactly two colors from among them and put it into your hand. Put the rest ..."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

interface Script { targets?: ObjectId[][]; objects?: ObjectId[][]; yes?: boolean[] }
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (script.targets?.shift() ?? []).map((id) => ({ kind: 'object', id })) as never });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: script.objects?.shift() ?? [] });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const settle = (s0: GameState, script: Script = {}): GameState => { let s = drive(s0, script); for (let guard = 0; s.zones.stack.length > 0 && guard < 80; guard++) s = drive(pass(s), script); return s; };
const castFree = (s0: GameState, name: string, script: Script = {}, who: PlayerId = 'p1'): GameState => settle(act(s0, { type: 'cast', player: who, card: find(s0, name, 'hand', who) }), script);
const onBf = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);

// ---- "that isn't exactly two colors" -------------------------------------------------------------------------------------------------------------------------------
const BANISH = card('Test Banish', 'Sorcery', "Exile target nonland permanent an opponent controls that isn't exactly two colors.");
const SPY = card('Test Spy', 'Creature — Human', '', { pt: ['1', '1'], colors: ['W'] });
const GOLD = card('Test Gold', 'Creature — Human', '', { pt: ['2', '2'], colors: ['W', 'U'] });
const TRIO = card('Test Trio', 'Creature — Human', '', { pt: ['2', '2'], colors: ['W', 'U', 'B'] });
const GEM = card('Test Gem', 'Artifact', '');
const MESA = card('Test Mesa', 'Land', '');

describe('CR 105.1, 105.2, 115.1: "Exile target nonland permanent an opponent controls that isn\'t exactly two colors."', () => {
  const defs = [BANISH, SPY, GOLD, TRIO, GEM, MESA];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Banish'], battlefield: ['Test Spy'] }, p2: { battlefield: ['Test Spy', 'Test Gold', 'Test Gem', 'Test Mesa'] }, p3: { battlefield: ['Test Trio'] } } });
  const cast = (target: ObjectId, s0: GameState): GameState => castFree(s0, 'Test Banish', { targets: [[target]] });
  it('is automated', () => expect(full(BANISH)).toBe(true));
  it.each([['Test Spy', 'a one-color permanent'], ['Test Gem', 'a colorless permanent'], ['Test Trio', 'a three-color permanent']])('%s (%s) can be exiled', (name) => {
    const s0 = start();
    const t = s0.zones.battlefield.find((id) => s0.defs[s0.objects[id]!.defId]!.name === name && s0.objects[id]!.controller !== 'p1')!;
    const s = cast(t, s0);
    expect(onBf(s, t)).toBe(false);
    expect(s.zones.exile.map((id) => s.defs[s.objects[id]!.defId]!.name)).toEqual([name]); // a new object in exile (CR 400.7)
  });
  it('a two-color permanent is not a legal target: the spell cannot target it and it stays', () => {
    const s0 = start();
    const gold = find(s0, 'Test Gold', 'battlefield');
    const pending = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Banish', 'hand', 'p1') });
    expect(pending.pending?.kind).toBe('chooseTargets');
    const options = JSON.stringify(pending.pending);
    expect(options).not.toContain(gold);
  });
  it('a land (even colorless) and your own permanent are never offered; the opponent permanents that qualify are', () => {
    const s0 = start();
    const pending = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Banish', 'hand', 'p1') });
    const offered = JSON.stringify(pending.pending);
    expect(offered).not.toContain(find(s0, 'Test Mesa', 'battlefield'));
    const mine = s0.zones.battlefield.find((id) => s0.objects[id]!.controller === 'p1')!;
    expect(offered).not.toContain(mine);
    const gem = find(s0, 'Test Gem', 'battlefield');
    expect(offered).toContain(gem);
  });
});

// ---- the dig --------------------------------------------------------------------------------------------------------------------------------------------------------
const DIG = card('Test Dig', 'Sorcery', "Look at the top six cards of your library. You may reveal a card that's exactly two colors from among them and put it into your hand. Put the rest on the bottom of your library in a random order.");
const LIB = [
  card('Test Mono', 'Creature — Elf', '', { pt: ['1', '1'], colors: ['G'] }),
  card('Test Duo A', 'Creature — Elf', '', { pt: ['1', '1'], colors: ['G', 'W'] }),
  card('Test Duo B', 'Instant', '', { colors: ['U', 'R'] }),
  card('Test Tri', 'Creature — Elf', '', { pt: ['1', '1'], colors: ['G', 'W', 'B'] }),
  card('Test Rock', 'Artifact', ''),
  card('Test Duo C', 'Creature — Elf', '', { pt: ['1', '1'], colors: ['B', 'R'] }),
  card('Test Deep', 'Creature — Elf', '', { pt: ['1', '1'], colors: ['G', 'U'] }),
];
describe('CR 701.20a, 400.7: "You may reveal a card that\'s exactly two colors from among them and put it into your hand."', () => {
  const defs = [DIG, ...LIB];
  const names = ['Test Mono', 'Test Duo A', 'Test Duo B', 'Test Tri', 'Test Rock', 'Test Duo C', 'Test Deep'];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Dig'], library: ['Plains', ...names] } } });
  const nm = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
  it('is automated', () => expect(full(DIG)).toBe(true));
  it('only two-color cards among the six looked at are offered; the pick goes to hand, the other five to the bottom, the seventh card stays on top', () => {
    const s0 = start();
    const afterCast = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Dig', 'hand', 'p1') });
    let s = drive(afterCast, {});
    s = pass(s); // all pass: the spell resolves
    for (let g = 0; g < 10 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; g++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    const opts = (s.pending as { options: string[] }).options.map((id) => nm(s, id)).sort();
    expect(opts).toEqual(['Test Duo A', 'Test Duo B', 'Test Duo C']);
    const duoA = (s.pending as { options: string[] }).options.find((id) => nm(s, id) === 'Test Duo A')!;
    s = drive(s, { objects: [[duoA]] });
    expect(s.zones.hand['p1']!.map((id) => nm(s, id))).toEqual(['Plains', 'Test Duo A']);
    const lib = s.zones.library['p1']!;
    expect(nm(s, lib[0]!)).toBe('Test Deep'); // the seventh card was never looked at
    expect(lib.slice(-5).map((id) => nm(s, id)).sort()).toEqual(['Test Duo B', 'Test Duo C', 'Test Mono', 'Test Rock', 'Test Tri']);
  });
  it('choosing nothing keeps all six cards on the bottom', () => {
    const s0 = start();
    const s = castFree(s0, 'Test Dig', { objects: [[]] });
    expect(s.zones.hand['p1']!.map((id) => nm(s, id))).toEqual(['Plains']); // the draw of the turn
    expect(s.zones.library['p1']!.length).toBe(27);
  });
});
