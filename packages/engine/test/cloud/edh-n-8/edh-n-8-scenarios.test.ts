/**
 * edh-n-8 (group E): the draft-matters cards in a game that is not a draft (the cards are never drafted here). Their draft sentences do nothing (CR 113.6n, 905.1: the abilities work while
 * a draft is played), and what they would have noted reads as nothing (Scryfall rulings 2014-05-29 and 2016-08-23 of Lurking Automaton, Garbage Fire, Noble Banneret, Cogwork Grinder: "if you didn't
 * draft one, the highest noted number is considered to be 0", "there will be no applicable noted names", "this will be 0"). Played with synthetic cards (invented names, design 6.10).
 * CR cites are from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { find, legal, scenario } from '../../m3/scenario';
import { card, counters, full, pt, resolveAll, cast } from '../cmd3/helpers';

const NOTE = "Reveal this card as you draft it and note how many cards you've drafted this draft round, including this card.";
const AUTOMATON = card('Test Automaton', 'Artifact Creature — Construct', `${NOTE}\nThis creature enters with X +1/+1 counters on it, where X is the highest number you noted for cards named Test Automaton.`, ['2', '2']);
const FIRE = card('Test Fire', 'Instant', `${NOTE}\nTest Fire deals damage to target creature equal to the highest number you noted for cards named Test Fire.`);
const GRINDER = card('Test Grinder', 'Artifact Creature — Construct', 'Draft this card face up.\nAs you draft a card, you may remove it from the draft face down.\nThis creature enters with X +1/+1 counters on it, where X is the number of cards you removed from the draft with cards named Test Grinder.', ['3', '3']);
const BANNERET = card('Test Banneret', 'Creature — Human Knight', 'Draft this card face up.\nAs you draft a creature card, you may reveal it, note its name, then turn this card face down.\nAs long as you control one or more creatures with a name you noted for cards named Test Banneret, this creature and those creatures get +1/+1 and have lifelink.', ['2', '2']);
const VANGUARD = card('Test Vanguard', 'Creature — Human Soldier', 'Draft this card face up.\nAs you draft a creature card, you may reveal it, note its creature types, then turn this card face down.\nOther creatures you control of a type you noted for cards named Test Vanguard get +1/+1.', ['2', '2']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DEFS = [AUTOMATON, FIRE, GRINDER, BANNERET, VANGUARD, BEAR];
const board = (hand: string[], field: string[] = []): GameState => scenario(['Forest'], { defs: DEFS, p1: { hand, battlefield: field }, p2: { battlefield: ['Test Bear'] } });
const mine = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.controller === 'p1' && s.defs[s.objects[id]!.defId]!.name === name)!;

describe('draft-matters cards are automated', () => {
  it.each([AUTOMATON, FIRE, GRINDER, BANNERET, VANGUARD])('$name is fully automated', (d) => expect(full(d), JSON.stringify(d.automation)).toBe(true));
});

describe('the highest number noted / the cards removed from the draft read 0 when nothing was drafted (CR 113.6n)', () => {
  it('a creature that enters with X counters, X the highest number noted, enters with none', () => {
    const s = resolveAll(cast(board(['Test Automaton']), 'Test Automaton'));
    const id = mine(s, 'Test Automaton');
    expect(counters(s, id, '+1/+1')).toBe(0);
    expect(pt(s, id)).toBe('2/2');
  });
  it('a creature that enters with a counter for each card removed from the draft enters with none', () => {
    const s = resolveAll(cast(board(['Test Grinder']), 'Test Grinder'));
    const id = mine(s, 'Test Grinder');
    expect(counters(s, id, '+1/+1')).toBe(0);
    expect(pt(s, id)).toBe('3/3');
  });
  it('damage equal to the highest number noted is 0: the targeted creature is not harmed', () => {
    const s0 = board(['Test Fire']);
    const bear = s0.zones.battlefield.find((id) => s0.defs[s0.objects[id]!.defId]!.name === 'Test Bear')!;
    const s = resolveAll(cast(s0, 'Test Fire', { targets: [{ kind: 'object', id: bear } as never] }));
    expect(s.objects[bear]!.damage).toBe(0);
    expect(s.zones.battlefield).toContain(bear);
  });
});

describe('statics that read a noted name or type apply to nothing (no applicable noted names)', () => {
  it('a creature of the card\'s own name and a bear get no +1/+1 and no lifelink from the noted-name static', () => {
    const s = board([], ['Test Banneret', 'Test Bear']);
    expect(pt(s, mine(s, 'Test Banneret'))).toBe('2/2');
    expect(pt(s, mine(s, 'Test Bear'))).toBe('2/2');
  });
  it('the other creatures you control of a noted type get nothing', () => {
    const s = board([], ['Test Vanguard', 'Test Bear']);
    expect(pt(s, mine(s, 'Test Bear'))).toBe('2/2');
    expect(pt(s, mine(s, 'Test Vanguard'))).toBe('2/2');
  });
});

describe('draft sentences are not abilities of the game', () => {
  it('a draft-matters creature offers no activated ability and puts nothing on the stack when it enters', () => {
    const s = resolveAll(cast(board(['Test Vanguard']), 'Test Vanguard'));
    expect(s.zones.stack.length).toBe(0);
    expect(legal(s, 'p1').filter((a) => a.kind === 'activate')).toEqual([]);
    expect(find(s, 'Test Vanguard', 'battlefield', 'p1')).toBeDefined();
  });
  it('negative: a quantity naming another card is not read (it stays manual, never a silent 0)', () => {
    const other = card('Test Other', 'Artifact Creature — Construct', `${NOTE}\nThis creature enters with X +1/+1 counters on it, where X is the highest number you noted for cards named Test Automaton.`, ['2', '2']);
    expect(full(other)).toBe(false);
  });
});
