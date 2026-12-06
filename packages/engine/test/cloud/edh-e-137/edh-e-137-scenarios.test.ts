/**
 * edh-e-137 (Commander group E, round edh-e-137): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) casts, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (from memory: unverified).
 *
 *   CR 612.1, 612.2, 608.2d, 613.1c, 305.6   "Change the text of target permanent by replacing all instances of one color word with another or one basic land type with another [until end of turn]."
 *   CR 115.7b, 115.9c                        "When ~ enters, change the target of target spell that targets only a single creature to ~." (the render says "targets only")
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { answer, find, life, pass, scenario } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';
const pt = (s: GameState, id: string): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };
import { act } from '../../m3/scenario';

const colored = (name: string, type: string, text: string, colors: string[], ptv?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, ...(ptv ? { power: ptv[0], toughness: ptv[1] } : {}) } as OracleCard);

const FLAG = colored('Test Flag', 'Enchantment', 'Red creatures get +1/+1.', ['R']);
const WALKER = card('Test Walker', 'Creature — Scout', 'Forestwalk', ['1', '1']);
const IMP = colored('Test Imp', 'Creature — Imp', '', ['R'], ['1', '1']);
const ELF = colored('Test Elf', 'Creature — Elf', '', ['G'], ['1', '1']);
const BEND = card('Test Bend', 'Sorcery', 'Change the text of target enchantment by replacing all instances of one color word with another or one basic land type with another.');
const BEND_DUR = card('Test Bend Turn', 'Sorcery', 'Change the text of target creature by replacing all instances of one color word with another or one basic land type with another until end of turn.');

const texts = (s: GameState, id: string): string[] => getChars(s, id)!.abilities.map((a) => a.def.text);
const board = (defs: CardDef[], p1: object, p2: object = {}): GameState => scenario([], { defs, p1, p2 });
const K_COLOR = '0';
const K_LAND = '1';

/** Cast `spell` on `target`, then answer the kind of word and the two words (a color by its letter, a land type by its name) as they are asked. */
function bend(s0: GameState, spell: string, target: string, kind: string, ...words: string[]): GameState {
  let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, spell, 'hand', 'p1') }), { targets: [{ kind: 'object', id: target }] });
  const rest = [...words];
  for (let i = 0; i < 40 && s.zones.stack.length > 0; i++) {
    const d = s.pending;
    if (d?.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [kind] });
    else if (d?.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: rest.shift() as never });
    else if (d?.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: rest.shift()! });
    else s = pass(s);
  }
  return s;
}

describe('CR 612.1, 612.2, 305.6: "... one color word with another or one basic land type with another"', () => {
  it('is full', () => {
    expect(full(BEND)).toBe(true);
    expect(full(BEND_DUR)).toBe(true);
  });
  it('the first choice is the kind of word; the second word of a color is another color (CR 608.2d)', () => {
    const s0 = board([BEND, FLAG], { hand: ['Test Bend'], battlefield: ['Test Flag'] });
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bend', 'hand', 'p1') }), { targets: [{ kind: 'object', id: find(s0, 'Test Flag', 'battlefield', 'p1') }] });
    while (s.pending?.kind === 'priority') s = pass(s);
    expect(s.pending).toMatchObject({ kind: 'chooseOption', options: [{ label: 'color word' }, { label: 'basic land type' }] });
    s = answer(s, { kind: 'chooseOption', ids: [K_COLOR] });
    expect(s.pending).toMatchObject({ kind: 'chooseColor', options: ['W', 'U', 'B', 'R', 'G'] });
    s = answer(s, { kind: 'chooseColor', color: 'R' });
    expect(s.pending).toMatchObject({ kind: 'chooseColor', options: ['W', 'U', 'B', 'G'] });
  });
  it('color words: "Red creatures get +1/+1" becomes "Green creatures get +1/+1" for good (no duration); a red creature loses the bonus, a green one gets it', () => {
    const s0 = board([BEND, FLAG, IMP, ELF], { hand: ['Test Bend'], battlefield: ['Test Flag', 'Test Imp', 'Test Elf'] });
    const flag = find(s0, 'Test Flag', 'battlefield', 'p1');
    expect([pt(s0, find(s0, 'Test Imp', 'battlefield', 'p1')), pt(s0, find(s0, 'Test Elf', 'battlefield', 'p1'))]).toEqual(['2/2', '1/1']);
    const s = bend(s0, 'Test Bend', flag, K_COLOR, 'R', 'G');
    expect(texts(s, flag)).toEqual(['Green creatures get +1/+1.']);
    expect([pt(s, find(s, 'Test Imp', 'battlefield', 'p1')), pt(s, find(s, 'Test Elf', 'battlefield', 'p1'))]).toEqual(['1/1', '2/2']);
  });
  it('basic land types: "Forestwalk" becomes "Islandwalk"; choosing the color branch leaves a land-type word alone', () => {
    const s0 = board([BEND_DUR, WALKER], { hand: ['Test Bend Turn'], battlefield: ['Test Walker'] });
    const walker = find(s0, 'Test Walker', 'battlefield', 'p1');
    expect(texts(s0, walker)).toEqual(['Forestwalk']);
    expect(texts(bend(s0, 'Test Bend Turn', walker, K_LAND, 'Forest', 'Island'), walker)).toEqual(['Islandwalk']);
    expect(texts(bend(s0, 'Test Bend Turn', walker, K_COLOR, 'R', 'G'), walker)).toEqual(['Forestwalk']);
  });
  it('"until end of turn": the change ends with the turn', () => {
    const s0 = board([BEND_DUR, WALKER], { hand: ['Test Bend Turn'], battlefield: ['Test Walker'] });
    const walker = find(s0, 'Test Walker', 'battlefield', 'p1');
    let s = bend(s0, 'Test Bend Turn', walker, K_LAND, 'Forest', 'Island');
    expect(texts(s, walker)).toEqual(['Islandwalk']);
    for (let i = 0; i < 400 && !(s.turn.activePlayer === 'p2' && s.turn.step === 'upkeep'); i++) {
      s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : s.pending?.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : pass(s);
    }
    expect(texts(s, walker)).toEqual(['Forestwalk']);
  });
});

describe('CR 115.7b, 115.9c: "change the target of target spell that targets only a single creature to ~"', () => {
  const DRUBB = card('Test Redirector', 'Creature — Beast', 'Flash\nWhen ~ enters, change the target of target spell that targets only a single creature to ~.', ['1', '1']);
  const SLAY = card('Test Slay', 'Instant', 'Destroy target creature.');
  const SOAK = card('Test Soak', 'Instant', 'Test Soak deals 1 damage to target player.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const onBf = (s: GameState, name: string, p: string): boolean => s.zones.battlefield.some((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p);
  it('is full', () => expect(full(DRUBB)).toBe(true));
  it('a spell with one creature target now targets the creature that entered: it destroys that one and the first target lives', () => {
    const s0 = board([DRUBB, SLAY, BEAR], { hand: ['Test Slay'] }, { hand: ['Test Redirector'], battlefield: ['Test Bear'] });
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Slay', 'hand', 'p1') }), { targets: [{ kind: 'object', id: find(s0, 'Test Bear', 'battlefield', 'p2') }] });
    s = pass(s); // p1 passes; p2 casts the Redirector in response
    s = settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Redirector', 'hand', 'p2') }));
    for (let i = 0; i < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      s = s.pending?.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: s.zones.stack.find((id) => s.objects[id]!.defId === 'Test Slay')! }] }) : s.pending?.kind === 'priority' || s.pending === null ? pass(s) : settle(s);
    }
    expect(onBf(s, 'Test Redirector', 'p2')).toBe(false);
    expect(onBf(s, 'Test Bear', 'p2')).toBe(true);
  });
  it('a spell that targets a player is not a legal target of the trigger (the Redirector stays and the burn hits the player)', () => {
    const s0 = board([DRUBB, SOAK, BEAR], { hand: ['Test Soak'] }, { hand: ['Test Redirector'], battlefield: ['Test Bear'] });
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Soak', 'hand', 'p1') }), { targets: [{ kind: 'player', id: 'p2' }] });
    s = pass(s);
    s = settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Redirector', 'hand', 'p2') }));
    for (let i = 0; i < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) s = s.pending?.kind === 'priority' || s.pending === null ? pass(s) : settle(s);
    expect(onBf(s, 'Test Redirector', 'p2')).toBe(true);
    expect(life(s, 'p2')).toBe(19);
  });
  it('Muck Drubb ruling 2021-03-19: a spell aimed twice at the same creature changes both targets with no choice (the creature that entered is pumped twice, the first one not at all)', () => {
    const PUMP2 = card('Test Double Pump', 'Instant', 'Target creature gets +1/+1 until end of turn. Target creature gets +1/+1 until end of turn.');
    const s0 = board([DRUBB, PUMP2, BEAR], { hand: ['Test Double Pump'], battlefield: ['Test Bear'] }, { hand: ['Test Redirector'] });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Double Pump', 'hand', 'p1') }), { targets: [{ kind: 'object', id: bear }] });
    s = pass(s);
    s = settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Redirector', 'hand', 'p2') }));
    let asked = false;
    for (let i = 0; i < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      if (s.pending?.kind === 'chooseTargets' && s.zones.stack.some((id) => s.objects[id]!.defId === 'Test Double Pump')) {
        const stackTop = s.pending as unknown as { prompt: string };
        if (/to change to/.test(stackTop.prompt)) asked = true;
        s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: s.zones.stack.find((id) => s.objects[id]!.defId === 'Test Double Pump')! }] });
      } else s = s.pending?.kind === 'priority' || s.pending === null ? pass(s) : settle(s);
    }
    expect(asked).toBe(false);
    expect(pt(s, find(s, 'Test Bear', 'battlefield', 'p1'))).toBe('2/2');
    expect(pt(s, find(s, 'Test Redirector', 'battlefield', 'p2'))).toBe('3/3');
  });
});
