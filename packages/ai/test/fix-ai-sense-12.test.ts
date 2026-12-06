/**
 * The bot's targets and divisions:
 *  - damage "divided as you choose" goes where it kills (CR 601.2d; Forked Bolt, Arc Lightning, Fury);
 *  - an alternative cost that costs a card (evoke, CR 702.74a) is used only when the spell can't be cast for its mana cost and the target is worth two
 *    cards;
 *  - a helpful "target player" effect is aimed at the bot (Healing Salve, Time Warp);
 *  - an opponent's edict takes the bot's least valuable creature (CR 608.2d; Imperial Edict);
 *  - delve keeps the cards the bot's own escape needs (CR 702.66a, 702.138a).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { battlefieldNames, castAuto, scenario, zoneNames } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { applyAction, compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Zones = Parameters<typeof scenario>[1];
function sc(names: string[], opts: Zones = {}): GameState {
  const fixture = names.filter((n) => FIXTURE.has(n));
  const index = [...new Set(names.filter((n) => !FIXTURE.has(n)))].map(indexCard);
  return scenario(fixture, { ...opts, defs: [...index, ...(opts?.defs ?? [])] });
}

/** p1 = the bot; p2 only passes (and never attacks); every other decision of p2 is the bot's. Until turn `upTo` begins. */
function play(s: GameState, upTo = 2): GameState {
  for (let n = 0; n < 600 && !s.result && s.pending && s.turn.number < upTo; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const a = d.player === 'p1' ? chooseAction(v, v.pending!, 'k' + n)
      : d.kind === 'declareAttackers' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } }
      : d.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}
const logHas = (s: GameState, re: RegExp): boolean => s.log.some((l) => re.test(l.text));
const count = (xs: readonly string[], n: string): number => xs.filter((x) => x === n).length;

describe('divided damage kills (CR 601.2d)', () => {
  it('Forked Bolt with a Grizzly Bears: both damage on the Bears', () => {
    let s = sc(['Mountain', 'Forked Bolt', 'Grizzly Bears'], { p1: { hand: ['Forked Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p2')).not.toContain('Grizzly Bears');
  }, 60000);
  it('Arc Lightning with two Grizzly Bears and a Llanowar Elves: two die', () => {
    let s = sc(['Mountain', 'Arc Lightning', 'Grizzly Bears', 'Llanowar Elves'], { p1: { hand: ['Arc Lightning'], battlefield: ['Mountain', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Llanowar Elves'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p2').filter((n) => n !== 'Forest')).toHaveLength(1);
  }, 60000);
  it('Arc Lightning with a Centaur Courser and two Grizzly Bears: one dies', () => {
    let s = sc(['Mountain', 'Arc Lightning', 'Grizzly Bears', 'Centaur Courser'], { p1: { hand: ['Arc Lightning'], battlefield: ['Mountain', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Centaur Courser', 'Grizzly Bears', 'Grizzly Bears'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p2').length).toBeLessThan(3);
  }, 60000);
  it('Fury hard-cast against three Serra Angels: all 4 on one Angel', () => {
    let s = sc(['Mountain', 'Fury', 'Serra Angel'], { p1: { hand: ['Fury'], battlefield: Array(5).fill('Mountain') as string[] }, p2: { battlefield: ['Serra Angel', 'Serra Angel', 'Serra Angel'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p1')).toContain('Fury');
    expect(count(battlefieldNames(s, 'p2'), 'Serra Angel')).toBe(2);
  }, 60000);
});

describe('five burn spells against 4/4s (CR 601.2d)', () => {
  it('eight Mountains, Fury, Fury, Arc Lightning, Forked Bolt and Lightning Bolt against three Ravenous Baloths: Fury hard-cast, each Fury kills one, no 1-each spread', () => {
    let s = sc(['Mountain', 'Fury', 'Arc Lightning', 'Forked Bolt', 'Lightning Bolt', 'Ravenous Baloth'], { p1: { hand: ['Fury', 'Fury', 'Arc Lightning', 'Forked Bolt', 'Lightning Bolt'], battlefield: Array(8).fill('Mountain') as string[] }, p2: { battlefield: ['Ravenous Baloth', 'Ravenous Baloth', 'Ravenous Baloth'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p1')).toContain('Fury');
    expect(logHas(s, /^Alice casts Fury\.$/)).toBe(true);
    expect(count(battlefieldNames(s, 'p2'), 'Ravenous Baloth')).toBe(1);
    expect(logHas(s, /: 1 to Ravenous Baloth/)).toBe(false);
  }, 60000);
  it('Forked Bolt finishes a Ravenous Baloth with 2 damage already marked (CR 120.6)', () => {
    let s = sc(['Mountain', 'Forked Bolt', 'Ravenous Baloth'], { p1: { hand: ['Forked Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Ravenous Baloth', 'Ravenous Baloth'] } });
    const hurt = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Ravenous Baloth')!;
    s = { ...s, objects: { ...s.objects, [hurt]: { ...s.objects[hurt]!, damage: 2 } } } as GameState;
    s = play(s);
    expect(count(battlefieldNames(s, 'p2'), 'Ravenous Baloth')).toBe(1);
  }, 60000);
});

describe('evoke (CR 702.74a)', () => {
  it('Fury with five Mountains and a second Fury in hand against a Serra Angel: hard-cast, the second Fury kept', () => {
    let s = sc(['Mountain', 'Fury', 'Serra Angel'], { p1: { hand: ['Fury', 'Fury'], battlefield: Array(5).fill('Mountain') as string[] }, p2: { battlefield: ['Serra Angel'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p1')).toContain('Fury');
    expect(zoneNames(s, 'hand', 'p1')).toContain('Fury');
    expect(battlefieldNames(s, 'p2')).not.toContain('Serra Angel');
  }, 60000);
  it('Fury with one Mountain against a lone Savannah Lions: not evoked (two cards for a one-drop)', () => {
    let s = sc(['Mountain', 'Fury', 'Savannah Lions'], { p1: { hand: ['Fury', 'Fury'], battlefield: ['Mountain'] }, p2: { battlefield: ['Savannah Lions'] } });
    s = play(s);
    expect(logHas(s, /casts Fury/)).toBe(false);
    expect(count(zoneNames(s, 'hand', 'p1'), 'Fury')).toBe(2);
  }, 60000);
  it('the opposite case still holds: Fury with one Mountain against two Serra Angels is evoked', () => {
    let s = sc(['Mountain', 'Fury', 'Serra Angel'], { p1: { hand: ['Fury', 'Fury'], battlefield: ['Mountain'] }, p2: { battlefield: ['Serra Angel', 'Serra Angel'] } });
    s = play(s);
    expect(count(battlefieldNames(s, 'p2'), 'Serra Angel')).toBe(1);
  }, 60000);
});

describe('helpful "target player" effects are aimed at the bot', () => {
  it('Healing Salve is never aimed at the opponent', () => {
    let s = sc(['Plains', 'Healing Salve'], { p1: { hand: ['Healing Salve'], battlefield: ['Plains'] } });
    s = play(s);
    expect(logHas(s, /casts Healing Salve(?: \(mode: [^)]*\))? targeting/)).toBe(true);
    expect(logHas(s, /casts Healing Salve(?: \(mode: [^)]*\))? targeting Bob/)).toBe(false);
  }, 60000);
  it('Time Warp gives the bot the extra turn', () => {
    let s = sc(['Island', 'Time Warp'], { p1: { hand: ['Time Warp'], battlefield: Array(5).fill('Island') as string[] } });
    s = play(s);
    expect(logHas(s, /casts Time Warp targeting Alice/)).toBe(true);
  }, 60000);
});

describe("an opponent's edict takes the bot's least valuable creature (CR 608.2d)", () => {
  it('Imperial Edict with Serra Angel and Grizzly Bears: the Bears', () => {
    let s = sc(['Swamp', 'Plains', 'Imperial Edict', 'Serra Angel', 'Grizzly Bears'], { p1: { hand: ['Imperial Edict'], battlefield: ['Swamp', 'Swamp'] }, p2: { battlefield: ['Serra Angel', 'Grizzly Bears', 'Plains'] } });
    s = castAuto(s, 'Imperial Edict');
    for (let n = 0; n < 30 && s.zones.stack.length > 0; n++) {
      const d = s.pending!; const v = viewFor(s, d.player);
      s = applyAction(s, d.kind === 'priority' ? { type: 'pass', player: d.player } : chooseAction(v, v.pending!, 'k' + n)).state;
    }
    expect(battlefieldNames(s, 'p2')).toContain('Serra Angel');
    expect(battlefieldNames(s, 'p2')).not.toContain('Grizzly Bears');
  }, 60000);
});

describe('delve keeps what escape needs (CR 702.66a, 702.138a)', () => {
  it('Treasure Cruise with three Uros and five lands in the graveyard: the Uros stay', () => {
    let s = sc(['Island', 'Forest', 'Treasure Cruise', 'Uro, Titan of Nature\'s Wrath'], {
      p1: { hand: ['Treasure Cruise'], battlefield: ['Island', 'Island', 'Island'], graveyard: ['Uro, Titan of Nature\'s Wrath', 'Uro, Titan of Nature\'s Wrath', 'Uro, Titan of Nature\'s Wrath', 'Forest', 'Forest', 'Island', 'Island', 'Forest'] },
    });
    s = play(s);
    expect(logHas(s, /casts Treasure Cruise/)).toBe(true);
    expect(count(zoneNames(s, 'graveyard', 'p1'), 'Uro, Titan of Nature\'s Wrath')).toBe(3);
  }, 60000);
  it('Treasure Cruise with three Islands and ten lands in the graveyard: only the five cards the mana cannot pay are exiled', () => {
    let s = sc(['Island', 'Forest', 'Treasure Cruise'], { p1: { hand: ['Treasure Cruise'], battlefield: ['Island', 'Island', 'Island'], graveyard: Array(10).fill('Forest') as string[] } });
    s = play(s);
    expect(logHas(s, /casts Treasure Cruise/)).toBe(true);
    expect(zoneNames(s, 'graveyard', 'p1').filter((n) => n === 'Forest')).toHaveLength(5);
  }, 60000);
  it("Treasure Cruise under the opponent's Thalia, Guardian of Thraben: delve pays the higher total cost (CR 601.2f)", () => {
    let s = sc(['Island', 'Forest', 'Treasure Cruise', 'Thalia, Guardian of Thraben'], { p1: { hand: ['Treasure Cruise'], battlefield: ['Island', 'Island', 'Island'], graveyard: Array(8).fill('Forest') as string[] }, p2: { battlefield: ['Thalia, Guardian of Thraben'] } });
    s = play(s);
    expect(logHas(s, /casts Treasure Cruise/)).toBe(true);
  }, 60000);
});

describe('"prevent all damage dealt to and dealt by" an opponent\'s permanent is harm', () => {
  it("Dovin, Hand of Control's -1 is aimed at the opponent's Serra Angel", () => {
    let s = sc(['Plains', 'Dovin, Hand of Control', 'Serra Angel', 'Grizzly Bears'], { p1: { battlefield: [{ name: 'Dovin, Hand of Control', counters: { loyalty: 5 } }, 'Plains'] }, p2: { battlefield: ['Serra Angel', 'Grizzly Bears'] } });
    s = play(s);
    expect(logHas(s, /Dovin, Hand of Control.*targeting Serra Angel/)).toBe(true);
  }, 60000);
});

describe('more helpful effects aimed at the bot', () => {
  it("Healing Salve with no creature of its own is never aimed at the opponent's Grizzly Bears", () => {
    let s = sc(['Plains', 'Healing Salve', 'Grizzly Bears'], { p1: { hand: ['Healing Salve'], battlefield: ['Plains'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = play(s);
    expect(logHas(s, /casts Healing Salve targeting (Bob|Grizzly Bears)/)).toBe(false);
  }, 60000);
  it('Prosperity with one Island (X = 0): not cast (CR 107.3)', () => {
    let s = sc(['Island', 'Prosperity'], { p1: { hand: ['Prosperity'], battlefield: ['Island'] } });
    s = play(s);
    expect(logHas(s, /casts Prosperity/)).toBe(false);
  }, 60000);
});
