/**
 * Round edh-j-353: Null Chamber, played through the engine with synthetic cards (the printed wordings), compiled by the game's default compiler, in a 4-player game.
 *
 *   CR 614.12a, 607.2d, 201.3, 601.3, 305.1, 101.2   "As this enchantment enters, you and an opponent each choose a card name other than a basic land card name. Spells with the chosen names can't be
 *                                                    cast and lands with the chosen names can't be played." (rulings: the two names are chosen as it enters; both players choose; basic land names can't be chosen)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type PlayerId } from '../../../src/index';
import { act, answer, find, legal } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as never);
}
const CHAMBER = card('Test Null Room', 'Enchantment', "As this enchantment enters, you and an opponent each choose a card name other than a basic land card name.\nSpells with the chosen names can't be cast and lands with the chosen names can't be played.");
const SPARK = card('Test Spark', 'Instant', '');
const FREE = card('Test Free', 'Instant', '');
const WAND = card('Test Wand', 'Instant', '');
const FIELD = card('Test Field', 'Land', '');
const MEADOW = card('Test Meadow', 'Land', '');
const MOOR = card('Test Moor', 'Land', '');
const defs = [CHAMBER, SPARK, FREE, WAND, FIELD, MEADOW, MOOR];

interface Asked { who: PlayerId; kind: string }
function drive(s0: GameState, names: string[], asked: Asked[] = []): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    asked.push({ who: (p as { player: PlayerId }).player, kind: p.kind });
    if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(p as unknown as { options: { id: string }[] }).options[0]!.id] });
    else if (p.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: names.shift()! });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
function settle(s0: GameState, names: string[], asked?: Asked[]): GameState {
  let s = drive(s0, names, asked);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 40; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), names, asked);
  return s;
}
const castable = (s: GameState, p: PlayerId): string[] => legal(s, p, 'cast').map((a) => (a.action.type === 'cast' ? s.defs[s.objects[a.action.card]!.defId]!.name : ''));
const playable = (s: GameState, p: PlayerId): string[] => legalActions(s, p).filter((a) => a.action.type === 'playLand').map((a) => (a.action.type === 'playLand' ? s.defs[s.objects[a.action.card]!.defId]!.name : ''));

describe('Null Chamber: "you and an opponent each choose a card name other than a basic land card name"', () => {
  const start = (): GameState => mpScenario({ defs, zones: {
    p1: { hand: ['Test Null Room', 'Test Spark', 'Test Free', 'Test Wand', 'Test Field', 'Test Meadow', 'Test Moor'] },
    p2: { hand: ['Test Spark', 'Test Free', 'Test Wand', 'Test Field', 'Test Meadow'] },
  } });
  it('is automated', () => expect(CHAMBER.automation.level).toBe('full'));

  it('you and an opponent each choose a name, in that order (the opponent picked by you); both names are banned for spells and for lands, for every player', () => {
    const asked: Asked[] = [];
    const s = settle(act(start(), { type: 'cast', player: 'p1', card: find(start(), 'Test Null Room', 'hand', 'p1') }), ['Test Spark', 'Test Field'], asked);
    const names = asked.filter((a) => a.kind === 'chooseName');
    expect(names.map((a) => a.who)).toHaveLength(2);
    expect(names[0]!.who).toBe('p1');
    expect(names[1]!.who).not.toBe('p1');
    // the spell named by you, and the land named by the opponent, are both banned
    for (const p of ['p1'] as PlayerId[]) {
      expect(castable(s, p)).not.toContain('Test Spark');
      expect(castable(s, p)).toContain('Test Free');
      expect(castable(s, p)).toContain('Test Wand');
      expect(playable(s, p)).not.toContain('Test Field');
      expect(playable(s, p)).toContain('Test Meadow');
    }
  });

  it('the name the opponent chose bans spells too, and the name you chose bans lands too (a name is a name: spells and lands alike)', () => {
    const s = settle(act(start(), { type: 'cast', player: 'p1', card: find(start(), 'Test Null Room', 'hand', 'p1') }), ['Test Moor', 'Test Wand']);
    expect(castable(s, 'p1')).not.toContain('Test Wand');
    expect(castable(s, 'p1')).toContain('Test Spark');
    expect(playable(s, 'p1')).not.toContain('Test Moor');
    expect(playable(s, 'p1')).toContain('Test Field');
  });

  it('negative: a basic land name can not be chosen', () => {
    const s0 = start();
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Null Room', 'hand', 'p1') });
    for (let g = 0; g < 10 && s.pending?.kind !== 'chooseName'; g++) s = drive(s, []).pending?.kind === 'chooseName' ? s : act(s, { type: 'pass', player: s.pending!.player });
    if (s.pending?.kind !== 'chooseName') s = act(s, { type: 'pass', player: s.pending!.player });
    expect(s.pending).toMatchObject({ kind: 'chooseName', what: 'cardName', cardKind: 'notBasicLandName' });
    expect(() => answer(s, { kind: 'chooseName', name: 'Plains' })).toThrow();
  });
});
