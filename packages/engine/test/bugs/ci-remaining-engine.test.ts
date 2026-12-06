/**
 * Engine rules regressions:
 *   CR 702.99a, 603.3b   two cards encoded on one creature: each granted trigger names the card it copies, in the order question and on the stack
 *   CR 603.3b, 603.3c    two modal "whenever you attack" triggers: the controller orders them, and the log line says which mode each one has
 *   CR 731.2a, 707.2     a mutating creature put on top of a Clone: the component under it gives the abilities it has as that copy
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, ptNumbers, type CardDef, type Color, type GameState, type OracleCard, type PlayerId } from '../../src/index';
import { copiableValuesOf } from '../../src/statics/copy';
import { advanceTo, answer, castAuto, find, pass, scenario } from '../m3/scenario';
import { ELVES, GEMRAZER, OVER, act, drive, mutate, resolveTop, table } from '../m6/mutate/support';
import { pick } from '../m6/dfc/support';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string; colors?: Color[] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [],
    ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}),
  } as OracleCard);
}

type Pending = NonNullable<GameState['pending']>;
const stackTexts = (s: GameState): string[] => s.zones.stack.map((id) => s.objects[id]?.stack?.inline?.text ?? '');

describe('CI60-1 (CR 702.99a, 603.3b): two cipher cards encoded on one creature', () => {
  const CIPHER = 'Cipher (Then you may exile this spell card encoded on a creature you control. Whenever that creature deals combat damage to a player, its controller may cast a copy of the encoded card without paying its mana cost.)';
  const RITE = card('Test Cipher Rite', 'Sorcery', `You gain 1 life.\n${CIPHER}`, { colors: ['W'] });
  const HEX = card('Test Cipher Hex', 'Sorcery', `Each opponent loses 1 life.\n${CIPHER}`, { colors: ['B'] });
  const LION = card('Test Cipher Lion', 'Creature — Cat', '', { pt: ['2', '1'], colors: ['W'] });
  const DEFS = [RITE, HEX, LION];

  const encode = (s: GameState, name: string): GameState => {
    let t = castAuto(s, name);
    while (t.pending?.kind === 'priority' && t.zones.stack.length > 0) t = pass(t);
    expect(t.pending?.kind).toBe('chooseObjects');
    t = answer(t, { kind: 'chooseObjects', ids: [find(t, 'Test Cipher Lion', 'battlefield', 'p1')] });
    while (t.pending?.kind === 'priority' && t.zones.stack.length > 0) t = pass(t);
    return t;
  };

  const toOrder = (): GameState => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Cipher Rite', 'Test Cipher Hex'], battlefield: ['Test Cipher Lion'] } });
    s = encode(s, 'Test Cipher Rite');
    s = encode(s, 'Test Cipher Hex');
    let t = advanceTo(s, 1, 'declareAttackers');
    t = answer(t, { kind: 'declareAttackers', attacks: [{ attacker: find(t, 'Test Cipher Lion', 'battlefield', 'p1'), defender: 'p2' as PlayerId }] });
    for (let i = 0; i < 40 && t.pending?.kind !== 'order'; i++) {
      if (t.pending?.kind === 'declareBlockers') t = answer(t, { kind: 'declareBlockers', blocks: [] });
      else if (t.pending?.kind === 'priority') t = pass(t);
      else break;
    }
    return t;
  };

  it('the creature has one ability per encoded card, each naming its card', () => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Cipher Rite', 'Test Cipher Hex'], battlefield: ['Test Cipher Lion'] } });
    s = encode(s, 'Test Cipher Rite');
    s = encode(s, 'Test Cipher Hex');
    const texts = getChars(s, find(s, 'Test Cipher Lion', 'battlefield', 'p1')).abilities.map((a) => a.def.text).filter((x) => /encoded card/.test(x));
    expect(texts).toHaveLength(2);
    expect(texts.some((x) => x.includes('the encoded card (Test Cipher Rite)'))).toBe(true);
    expect(texts.some((x) => x.includes('the encoded card (Test Cipher Hex)'))).toBe(true);
  });

  it('the order question names each encoded card, and so do the stack entries', () => {
    const t = toOrder();
    expect(t.pending?.kind).toBe('order');
    const d = t.pending as Extract<Pending, { kind: 'order' }>;
    const labels = d.items.map((i) => i.label);
    expect(labels).toHaveLength(2);
    expect(labels.some((l) => l.includes('Test Cipher Rite'))).toBe(true);
    expect(labels.some((l) => l.includes('Test Cipher Hex'))).toBe(true);
    expect(labels.some((l) => /\(\d of 2\)/.test(l))).toBe(false);
    const hexFirst = d.items.find((i) => i.label.includes('Test Cipher Hex'))!.id;
    const riteSecond = d.items.find((i) => i.label.includes('Test Cipher Rite'))!.id;
    const u = answer(t, { kind: 'order', ids: [hexFirst, riteSecond] });
    const texts = stackTexts(u);
    expect(texts).toHaveLength(2);
    // the first one in the answer goes on the stack first (bottom)
    expect(texts[0]).toContain('the encoded card (Test Cipher Hex)');
    expect(texts[1]).toContain('the encoded card (Test Cipher Rite)');
  });
});

describe('CI56-1 (CR 603.3b, 603.3c): two modal "whenever you attack" triggers', () => {
  const WARLEADER = card('Test Warleader', 'Creature — Rabbit Warrior', 'Whenever you attack, choose one —\n• You gain 1 life.\n• Each opponent loses 1 life.', { pt: ['4', '4'], colors: ['W'] });

  it('asks the controller to order them and logs the mode each one has', () => {
    const s = scenario([], { defs: [WARLEADER], p1: { battlefield: ['Test Warleader', 'Test Warleader'] } });
    let t = advanceTo(s, 1, 'declareAttackers');
    const attacker = t.zones.battlefield.find((id) => t.defs[t.objects[id]!.defId]!.name === 'Test Warleader')!;
    t = answer(t, { kind: 'declareAttackers', attacks: [{ attacker, defender: 'p2' as PlayerId }] });
    expect(t.pending?.kind).toBe('order');
    expect(t.pending?.prompt).toMatch(/^Order your triggered abilities/);
    const d = t.pending as Extract<Pending, { kind: 'order' }>;
    expect(d.items).toHaveLength(2);
    t = answer(t, { kind: 'order', ids: d.items.map((i) => i.id) });
    // the first one in the order goes on the stack first: its mode is chosen first (CR 603.3c)
    expect(t.pending?.kind).toBe('chooseOption');
    t = answer(t, { kind: 'chooseOption', ids: ['0'] });
    expect(t.pending?.kind).toBe('chooseOption');
    t = answer(t, { kind: 'chooseOption', ids: ['1'] });
    const lines = t.log.map((l) => l.text).filter((x) => /puts Test Warleader \(#\d\)'s triggered ability on the stack/.test(x));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('(mode: You gain 1 life)');
    expect(lines[1]).toContain('(mode: Each opponent loses 1 life)');
    expect(t.zones.stack.map((id) => t.objects[id]!.stack?.modes)).toEqual([[0], [1]]);
  });
});

describe('CI29-7 (CR 731.2a, 707.2, 702.140e): mutating on top of a Clone', () => {
  it('Gemrazer over a Clone of Llanowar Elves: Gemrazer 4/4 with reach, trample and the Elves\' mana ability, no by-hand notice', () => {
    let s = table([ELVES, 'Island', 'Island', 'Island', 'Island', 'Forest', 'Forest', 'Forest'], { hand: ['Clone'] });
    const elves = find(s, ELVES, 'battlefield');
    s = resolveTop(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Clone', 'hand') }), []), [pick(elves)]);
    const clone = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Clone')!;
    expect(getChars(s, clone).name).toBe(ELVES);
    s = resolveTop(mutate(s, clone), [OVER]);
    const c = getChars(s, clone);
    expect(c.name).toBe(GEMRAZER);
    const n = ptNumbers(c);
    expect([n.power, n.toughness]).toEqual([4, 4]);
    expect(c.keywords.map((k) => k.keyword)).toEqual(expect.arrayContaining(['reach', 'trample']));
    expect(c.abilities.some((a) => a.def.kind === 'activated' && a.def.isMana === true)).toBe(true); // the Elves' {T}: Add {G}, as the Clone had it
    expect(c.abilities.some((a) => /enter as a copy/i.test(a.def.text))).toBe(false); // not the Clone card's printed ability
    expect(s.log.some((l) => l.level === 'manual' && l.rules?.includes('CR 707.2'))).toBe(false);
    // its copiable values agree: a copy of it would have the Elves' ability too
    expect(copiableValuesOf(s, clone).alsoAbilitiesOf?.some((x) => x.defId === s.objects[elves]!.defId)).toBe(true);
  });
});
