/**
 * edh-j-381 (Commander group B/D, replacement worker): Drought's two cost statics played through the engine with synthetic cards compiled by the game's default compiler (invented names, the
 * cards' wordings, design 6.10), in four-player games. CR cites are from memory unless marked: listed as unverified in the record.
 * Rulings (Drought, Scryfall 2008-04-01 as recalled): "The cost of the spell is the number of black mana symbols in its mana cost, whatever mana is spent"; "If a spell has no black mana symbol, no Swamp is sacrificed."
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type CardDef, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

let yesAnswer = false;
function drive(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: yesAnswer });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const settle = (s0: GameState): GameState => { let s = drive(s0); for (let guard = 0; s.zones.stack.length > 0 && guard < 80; guard++) s = drive(pass(s)); return s; };
const cast = (s0: GameState, name: string, who: PlayerId = 'p1'): GameState => settle(act(s0, { type: 'cast', player: who, card: find(s0, name, 'hand', who) }));
const swamps = (s: GameState, who: PlayerId): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === who && s.objects[id]!.kind === 'card' && s.objects[id]!.defId === 'Swamp').length;
const inGy = (s: GameState, who: PlayerId, name: string): number => (s.zones.graveyard[who] ?? []).filter((id) => s.objects[id]!.defId === name).length;
const onBf = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;

const DROUGHT = card('Test Drought', 'Enchantment', 'Spells cost an additional "Sacrifice a Swamp" to cast for each black mana symbol in their mana costs.\nActivated abilities cost an additional "Sacrifice a Swamp" to activate for each black mana symbol in their activation costs.', { cost: '{2}{W}{W}', colors: ['W'] });
const SHADE = card('Test Shade', 'Creature — Shade', '', { cost: '{B}', pt: ['1', '1'], colors: ['B'] });
const GHOUL = card('Test Ghoul', 'Creature — Zombie', '', { cost: '{B}{B}', pt: ['2', '2'], colors: ['B'] });
const ELF = card('Test Elf', 'Creature — Elf', '', { cost: '{G}', pt: ['1', '1'], colors: ['G'] });
const HYBRID = card('Test Hybrid', 'Creature — Elf', '', { cost: '{B/G}{B/G}', pt: ['2', '2'], colors: ['B', 'G'] });
const ROCK = card('Test Rock', 'Artifact', '{T}: Add {B}.', { cost: '{0}' });
const PRIEST = card('Test Priest', 'Artifact', '{B}, {T}: You gain 3 life.', { cost: '{0}' });
const ALTAR = card('Test Altar', 'Artifact', '{T}: You gain 2 life.', { cost: '{0}' });
const SWAMP = card('Swamp', 'Basic Land — Swamp', '');
const FOREST = card('Forest', 'Basic Land — Forest', '');
const KICKED = card('Test Kicked', 'Creature — Elf', 'Kicker {B}', { cost: '{G}', pt: ['1', '1'], colors: ['G'] });
const defs = [KICKED, SWAMP, FOREST, DROUGHT, SHADE, GHOUL, ELF, HYBRID, ROCK, PRIEST, ALTAR];

describe('CR 601.2f, 118.8, 107.4: "Spells cost an additional "Sacrifice a Swamp" to cast for each black mana symbol in their mana costs."', () => {
  it('is automated', () => expect(full(DROUGHT)).toBe(true));
  const start = (bf: string[], hand: string[]): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand, battlefield: bf }, p2: { battlefield: ['Test Drought'] } } });
  it('one black symbol: the spell is cast for {B} and one Swamp is sacrificed', () => {
    const s = cast(start(['Swamp', 'Swamp'], ['Test Shade']), 'Test Shade');
    expect(find(s, 'Test Shade', 'battlefield')).toBeTruthy();
    expect(swamps(s, 'p1')).toBe(1);
    expect(inGy(s, 'p1', 'Swamp')).toBe(1);
  });
  it('two black symbols: two Swamps are sacrificed', () => {
    const s = cast(start(['Swamp', 'Swamp', 'Swamp'], ['Test Ghoul']), 'Test Ghoul');
    expect(find(s, 'Test Ghoul', 'battlefield')).toBeTruthy();
    expect(swamps(s, 'p1')).toBe(1);
    expect(inGy(s, 'p1', 'Swamp')).toBe(2);
  });
  it('a spell with no black mana symbol costs nothing extra (no Swamp is sacrificed)', () => {
    const s = cast(start(['Forest', 'Swamp'], ['Test Elf']), 'Test Elf');
    expect(find(s, 'Test Elf', 'battlefield')).toBeTruthy();
    expect(swamps(s, 'p1')).toBe(1);
    expect(inGy(s, 'p1', 'Swamp')).toBe(0);
  });
  it('a hybrid symbol that can be paid with black counts as one black symbol each: {B/G}{B/G} sacrifices two Swamps', () => {
    const s = cast(start(['Forest', 'Forest', 'Swamp', 'Swamp'], ['Test Hybrid']), 'Test Hybrid');
    expect(find(s, 'Test Hybrid', 'battlefield')).toBeTruthy();
    expect(inGy(s, 'p1', 'Swamp')).toBe(2);
  });
  it('without a Swamp to sacrifice the black spell cannot be cast, though the mana can be paid (the Swamp is not what pays for it)', () => {
    const s0 = start(['Test Rock'], ['Test Shade']);
    const r = applyAction(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shade', 'hand', 'p1') });
    expect(r.error).toBeTruthy();
  });
  it('with fewer Swamps than black symbols the spell cannot be cast', () => {
    const s0 = start(['Test Rock', 'Test Rock', 'Swamp'], ['Test Ghoul']);
    const r = applyAction(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Ghoul', 'hand', 'p1') });
    expect(r.error).toBeTruthy();
  });
  it('the opponent of its controller pays too: the spell of any player costs the extra (here p1 is not the controller of Drought)', () => {
    const s = cast(start(['Swamp', 'Swamp'], ['Test Shade']), 'Test Shade');
    expect(onBf(s, find(s, 'Test Drought', 'battlefield'))).toBe(true);
    expect(inGy(s, 'p1', 'Swamp')).toBe(1);
  });
  it('only the printed mana cost counts: a green spell kicked with {B} sacrifices no Swamp (ruling: the black symbol of the kicker is not in its mana cost)', () => {
    yesAnswer = true;
    try {
      const s = cast(start(['Forest', 'Swamp'], ['Test Kicked']), 'Test Kicked');
      expect(find(s, 'Test Kicked', 'battlefield')).toBeTruthy();
      expect(inGy(s, 'p1', 'Swamp')).toBe(0);
    } finally { yesAnswer = false; }
  });
  it('without Drought on the battlefield nothing is sacrificed', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Shade'], battlefield: ['Swamp', 'Swamp'] } } });
    const s = cast(s0, 'Test Shade');
    expect(find(s, 'Test Shade', 'battlefield')).toBeTruthy();
    expect(swamps(s, 'p1')).toBe(2);
  });
});

describe('CR 602.2b, 601.2f, 118.8, 107.4: "Activated abilities cost an additional "Sacrifice a Swamp" to activate for each black mana symbol in their activation costs."', () => {
  const start = (bf: string[]): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: bf }, p2: { battlefield: ['Test Drought'] } } });
  const activate = (s0: GameState, name: string): GameState => settle(act(s0, { type: 'activate', player: 'p1', source: find(s0, name, 'battlefield', 'p1'), ability: 'p:0:0' } as never));
  it('an ability with one black symbol in its cost sacrifices one Swamp as well', () => {
    const s = activate(start(['Test Priest', 'Swamp', 'Swamp']), 'Test Priest');
    expect(life(s, 'p1')).toBe(23);
    expect(inGy(s, 'p1', 'Swamp')).toBe(1);
    expect(swamps(s, 'p1')).toBe(1);
  });
  it('an ability with no black symbol in its cost sacrifices nothing', () => {
    const s = activate(start(['Test Altar', 'Swamp']), 'Test Altar');
    expect(life(s, 'p1')).toBe(22);
    expect(swamps(s, 'p1')).toBe(1);
  });
  it('without a second Swamp to sacrifice the ability cannot be activated (the black mana comes from a Rock, and there is no Swamp to sacrifice)', () => {
    const s0 = start(['Test Priest', 'Test Rock']);
    const r = applyAction(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Priest', 'battlefield', 'p1'), ability: 'p:0:0' } as never);
    expect(r.error).toBeTruthy();
  });
});
