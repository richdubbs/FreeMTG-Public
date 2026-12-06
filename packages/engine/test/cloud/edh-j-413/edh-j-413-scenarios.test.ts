/**
 * edh-j-413 (code edhj413): the play-or-cast-from-the-top reading played through the engine with synthetic cards (CR cites from memory, unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, findAll, life, pass, pool, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; keywords?: string[] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: o.keywords ?? [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const hand = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;
const library = (s: GameState, p: PlayerId): number => s.zones.library[p]!.length;
const power = (s: GameState, id: ObjectId): number => Number(getChars(s, id)?.power);
const full = (d: CardDef): boolean => d.automation.level === 'full';

/** The answers a test gives, in order, per decision; anything else gets the default (automatic payment, the first allowed choices, "yes"). */
interface Script {
  targets?: ({ kind: 'player'; id: PlayerId } | { kind: 'object'; id: ObjectId })[][];
  objects?: ((options: readonly ObjectId[], s: GameState) => ObjectId[])[];
  yes?: boolean[];
  /** Filled with every yes/no question asked: the player asked. */
  asked?: PlayerId[];
}
function drive(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    let a: DecisionAnswer;
    if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'chooseTargets') a = { kind: 'chooseTargets', targets: sc.targets?.shift() ?? [] };
    else if (p.kind === 'chooseOption') a = { kind: 'chooseOption', ids: p.options.some((x) => x.id === 'land') ? ['land'] : p.options.slice(0, p.min).map((x) => x.id) };
    else if (p.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: sc.objects?.shift()?.(p.options, s) ?? p.options.slice(0, p.min) };
    else if (p.kind === 'yesNo') { sc.asked?.push(p.player); a = { kind: 'yesNo', yes: sc.yes?.shift() ?? true }; }
    else if (p.kind === 'order') a = { kind: 'order', ids: p.items.map((x) => x.id) };
    else throw new Error(`unexpected decision ${p.kind}`);
    s = answer(s, a);
  }
  return s;
}
function resolveAll(s0: GameState, sc: Script = {}): GameState {
  let s = drive(s0, sc);
  for (let i = 0; i < 16 && s.zones.stack.length > 0; i++) s = drive(pass(pass(s)), sc);
  return s;
}
const cast = (s: GameState, name: string, sc: Script = {}): GameState => resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), sc);
const obj = (id: ObjectId) => ({ kind: 'object' as const, id });
const player = (id: PlayerId) => ({ kind: 'player' as const, id });

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const GOLEM = card('Test Tin Golem', 'Artifact Creature — Golem', '', { pt: ['1', '1'] });

describe('CR 305.1, 601.2, 118.9, 202.3: "You may play a land from the top of your library or cast a spell with mana value less than or equal to N from the top of your library without paying its mana cost. If you don\'t, put that card into your hand."', () => {
  const PEEK = card('Test Peek', 'Sorcery', "Look at the top card of your library. You may play a land from the top of your library or cast a spell with mana value less than or equal to the number of creatures you control from the top of your library without paying its mana cost. If you don't, put that card into your hand.");
  const CHEAP = card('Test Cheap Bear', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{1}{G}' });
  const DEAR = card('Test Dear Bear', 'Creature — Bear', '', { pt: ['3', '3'], cost: '{2}{G}' });
  const DEFS = [PEEK, CHEAP, DEAR, BEAR];
  const setup = (top: string, bears: number) => scenario([], { defs: DEFS, p1: { hand: ['Test Peek'], library: [top, 'Plains'], battlefield: Array(bears).fill('Test Bear') } });
  it('is automated', () => expect(full(PEEK)).toBe(true));
  it('a spell of mana value 2 with two creatures is cast for free', () => {
    const s = cast(setup('Test Cheap Bear', 2), 'Test Peek', { yes: [true] });
    expect(findAll(s, 'Test Cheap Bear', 'battlefield')).toHaveLength(1);
    expect(findAll(s, 'Test Cheap Bear', 'hand', 'p1')).toHaveLength(0);
  });
  it('a spell of mana value 3 with two creatures is not cast: it goes to your hand', () => {
    const s = cast(setup('Test Dear Bear', 2), 'Test Peek', { yes: [true] });
    expect(findAll(s, 'Test Dear Bear', 'battlefield')).toHaveLength(0);
    expect(findAll(s, 'Test Dear Bear', 'hand', 'p1')).toHaveLength(1);
  });
  it('declined, the spell goes to your hand', () => {
    const s = cast(setup('Test Cheap Bear', 2), 'Test Peek', { yes: [false] });
    expect(findAll(s, 'Test Cheap Bear', 'battlefield')).toHaveLength(0);
    expect(findAll(s, 'Test Cheap Bear', 'hand', 'p1')).toHaveLength(1);
  });
  it('a land is played from the top whatever the number', () => {
    const s = cast(setup('Plains', 0), 'Test Peek', { yes: [true] });
    expect(findAll(s, 'Plains', 'battlefield', 'p1')).toHaveLength(1);
    expect(findAll(s, 'Plains', 'hand', 'p1')).toHaveLength(0);
  });
});
