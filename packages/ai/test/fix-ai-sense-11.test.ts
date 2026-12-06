/**
 * The computer's rescue spells at instant speed:
 *  - "you can't lose the game / your life total can't change" (Angel's Grace, Teferi's Protection): held while nothing threatens, cast in response to
 *    a spell that would take its life to 0 (CR 104.3b, 119.7, 119.8, 704.5a);
 *  - "target creature you control gains protection from the color of your choice" (Gods Willing, Mother of Runes): used in response to a spell that
 *    would kill that creature, naming the spell's color, so the spell has no legal target left (CR 702.16b, 608.2b);
 *  - at 0 or less life (Phyrexian Unlife) no payment is refused for the life the computer has, and a "pay X life" spell is not cast (CR 119.4).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type GameState, type OracleCard } from '@openmtg/engine';
import { advanceTo, castAuto, pass, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard>) => compileCard({ layout: 'normal', colors: [], ...o } as OracleCard);
const GODS_WILLING = card({ name: 'Gods Willing', mana_cost: '{W}', type_line: 'Instant', colors: ['W'], oracle_text: "Target creature you control gains protection from the color of your choice until end of turn. (It can't be blocked, targeted, dealt damage, enchanted, or equipped by anything of that color.)\nScry 1." });
const MOTHER = card({ name: 'Mother of Runes', mana_cost: '{W}', type_line: 'Creature — Human Cleric', colors: ['W'], power: '1', toughness: '1', oracle_text: '{T}: Target creature you control gains protection from the color of your choice until end of turn.' });
const NECRO = card({ name: 'Necropotence', mana_cost: '{B}{B}{B}', type_line: 'Enchantment', colors: ['B'], oracle_text: 'Skip your draw step.\nWhenever you discard a card, exile that card from your graveyard.\nPay 1 life: Exile the top card of your library face down. Put that card into your hand at the beginning of your next end step.' });
const DELUGE = card({ name: 'Toxic Deluge', mana_cost: '{2}{B}', type_line: 'Sorcery', colors: ['B'], oracle_text: 'As an additional cost to cast this spell, pay X life.\nAll creatures get -X/-X until end of turn.' });

const ELF = card({ name: 'Glistener Elf', mana_cost: '{G}', type_line: 'Creature — Phyrexian Elf Warrior', colors: ['G'], power: '1', toughness: '1', oracle_text: 'Infect (This creature deals damage to creatures in the form of -1/-1 counters and to players in the form of poison counters.)' });

const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const inHand = (s: GameState, p: string, name: string): boolean => s.zones.hand[p]!.some((id) => s.objects[id]!.defId === name);
const onField = (s: GameState, name: string): string => s.zones.battlefield.find((id) => s.objects[id]!.defId === name)!;

/** p2 = the computer (every decision of p2, and every non-priority decision of p1); p1 passes priority. Runs while `go` holds. */
function drive(s: GameState, go: (s: GameState) => boolean, actions: Action[] = []): GameState {
  for (let n = 0; n < 400 && !s.result && go(s); n++) {
    const d = s.pending!; const v = viewFor(s, d.player);
    const a: Action = d.player === 'p2' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player };
    if (d.player === 'p2') actions.push(a);
    const r = applyAction(s, a);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

/** p1 casts a burn spell at `target` (p1's turn 1 main phase), and the stack is played out with the computer answering. */
function burn(s: GameState, spell: string, target: { kind: 'player'; id: string } | { kind: 'object'; id: string }, actions: Action[] = []): GameState {
  s = castAuto(s, spell, { answers: [{ kind: 'chooseTargets', targets: [target] } as never] });
  s = pass(s);
  return drive(s, (x) => x.zones.stack.length > 0, actions);
}

describe("Angel's Grace and Teferi's Protection", () => {
  for (const name of ["Angel's Grace", "Teferi's Protection"]) {
    it(`${name}: cast in response to a lethal Lightning Bolt, and the computer lives`, () => {
      let s = scenario(['Plains', 'Mountain', 'Lightning Bolt', name], { p2: { hand: [name], battlefield: ['Plains', 'Plains', 'Plains'] }, p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
      s.players.find((p) => p.id === 'p2')!.life = 2;
      s = burn(s, 'Lightning Bolt', { kind: 'player', id: 'p2' });
      expect(s.result).toBeNull();
      expect(inHand(s, 'p2', name)).toBe(false);
      expect(lifeOf(s, 'p2')).toBeGreaterThanOrEqual(1);
    });
    it(`${name}: held against a Lightning Bolt that is not lethal`, () => {
      let s = scenario(['Plains', 'Mountain', 'Lightning Bolt', name], { p2: { hand: [name], battlefield: ['Plains', 'Plains', 'Plains'] }, p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
      s.players.find((p) => p.id === 'p2')!.life = 8;
      s = burn(s, 'Lightning Bolt', { kind: 'player', id: 'p2' });
      expect(lifeOf(s, 'p2')).toBe(5);
      expect(inHand(s, 'p2', name)).toBe(true);
    });
    it(`${name}: not cast in the opponent's turn with nothing on the stack`, () => {
      let s = scenario(['Plains', 'Mountain', name], { p2: { hand: [name], battlefield: ['Plains', 'Plains', 'Plains'] }, p1: { battlefield: ['Mountain'] } });
      s.players.find((p) => p.id === 'p2')!.life = 2;
      s = drive(s, (x) => x.turn.number === 1);
      expect(inHand(s, 'p2', name)).toBe(true);
    });
  }
  it("Angel's Grace: cast against a lethal attack, and held against one that is not", () => {
    for (const [start, used] of [[2, true], [9, false]] as const) {
      let s = scenario(['Plains', 'Grizzly Bears', "Angel's Grace"], { p2: { hand: ["Angel's Grace"], battlefield: ['Plains'] }, p1: { battlefield: ['Grizzly Bears'] } });
      s.players.find((p) => p.id === 'p2')!.life = start;
      s = drive(s, (x) => x.turn.number === 1);
      expect(s.result).toBeNull();
      expect(lifeOf(s, 'p2')).toBe(used ? 1 : start - 2);
      expect(inHand(s, 'p2', "Angel's Grace")).toBe(!used);
    }
  });
  it("Angel's Grace: one copy against one lethal Lightning Bolt, the second is kept", () => {
    let s = scenario(['Plains', 'Mountain', 'Lightning Bolt', "Angel's Grace"], { p2: { hand: ["Angel's Grace", "Angel's Grace"], battlefield: ['Plains', 'Plains', 'Plains'] }, p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
    s.players.find((p) => p.id === 'p2')!.life = 2;
    s = burn(s, 'Lightning Bolt', { kind: 'player', id: 'p2' });
    expect(s.result).toBeNull();
    expect(lifeOf(s, 'p2')).toBe(1);
    expect(s.zones.hand.p2!.filter((id) => s.objects[id]!.defId === "Angel's Grace")).toHaveLength(1);
  });
  it("Teferi's Protection: cast in response to a lethal Fireball", () => {
    let s = scenario(['Plains', 'Mountain', 'Fireball', "Teferi's Protection"], { p2: { hand: ["Teferi's Protection"], battlefield: ['Plains', 'Plains', 'Plains'] }, p1: { hand: ['Fireball'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] } });
    s.players.find((p) => p.id === 'p2')!.life = 3;
    s = castAuto(s, 'Fireball', { answers: [{ kind: 'chooseNumber', n: 3 } as never, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never] });
    s = pass(s);
    s = drive(s, (x) => x.zones.stack.length > 0);
    expect(s.result).toBeNull();
    expect(lifeOf(s, 'p2')).toBe(3);
  });
});

describe('Gods Willing and Mother of Runes', () => {
  it('Gods Willing: cast on the creature a Lightning Bolt aims at (not the other one), naming red over the green board; the creature lives', () => {
    let s = scenario(['Plains', 'Mountain', 'Forest', 'Lightning Bolt', 'Grizzly Bears', 'Serra Angel', 'Craw Wurm'], { defs: [GODS_WILLING], p2: { hand: ['Gods Willing'], battlefield: ['Plains', 'Serra Angel', 'Grizzly Bears'] }, p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Forest', 'Forest', 'Forest', 'Craw Wurm'] } });
    const bears = onField(s, 'Grizzly Bears');
    const actions: Action[] = [];
    s = burn(s, 'Lightning Bolt', { kind: 'object', id: bears }, actions);
    expect(s.objects[bears]?.zone).toBe('battlefield');
    expect(inHand(s, 'p2', 'Gods Willing')).toBe(false);
    expect(actions.some((a) => a.type === 'answer' && a.answer.kind === 'chooseColor' && a.answer.color === 'R')).toBe(true);
    expect(actions.some((a) => a.type === 'answer' && a.answer.kind === 'chooseTargets' && a.answer.targets.length === 1 && a.answer.targets[0]!.kind === 'object' && a.answer.targets[0]!.id === bears)).toBe(true);
  });
  it('Gods Willing: held while nothing threatens', () => {
    let s = scenario(['Plains', 'Mountain', 'Grizzly Bears'], { defs: [GODS_WILLING], p2: { hand: ['Gods Willing'], battlefield: ['Plains', 'Grizzly Bears'] }, p1: { battlefield: ['Mountain'] } });
    s = drive(s, (x) => x.turn.number === 1);
    expect(inHand(s, 'p2', 'Gods Willing')).toBe(true);
  });
  it('Mother of Runes: protects itself from the Lightning Bolt, and no Gods Willing is spent on it after that', () => {
    let s = scenario(['Plains', 'Mountain', 'Lightning Bolt'], { defs: [GODS_WILLING, MOTHER], p2: { hand: ['Gods Willing'], battlefield: ['Plains', 'Mother of Runes'] }, p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
    s = advanceTo(s, 3, 'main1'); // the computer has had a turn: Mother of Runes can tap (CR 302.6)
    const mother = onField(s, 'Mother of Runes');
    s = burn(s, 'Lightning Bolt', { kind: 'object', id: mother });
    expect(s.objects[mother]?.zone).toBe('battlefield');
    expect(s.objects[mother]?.tapped).toBe(true);
    expect(inHand(s, 'p2', 'Gods Willing')).toBe(true);
  });
});

describe('at 0 or less life with Phyrexian Unlife', () => {
  it('no play is cancelled; Necropotence (only "pay 1 life") and Toxic Deluge (only X = 0 payable) are not cast; a plain creature is', () => {
    let s = scenario(['Swamp', 'Forest', 'Phyrexian Unlife', 'Grizzly Bears'], { defs: [NECRO, DELUGE], p1: { hand: ['Necropotence', 'Toxic Deluge', 'Toxic Deluge', 'Grizzly Bears'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Forest', 'Phyrexian Unlife'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s.players.find((p) => p.id === 'p1')!.life = -1;
    let cancels = 0;
    for (let n = 0; n < 300 && !s.result && s.turn.number <= 1; n++) {
      const d = s.pending!; const v = viewFor(s, d.player);
      const a: Action = d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player };
      if (a.type === 'cancel') cancels++;
      const r = applyAction(s, a);
      if (r.error) throw new Error(r.error.message);
      s = r.state;
    }
    expect(cancels).toBe(0);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Necropotence')).toBe(false);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Grizzly Bears' && s.objects[id]!.controller === 'p1')).toHaveLength(1);
    expect(s.zones.hand.p1!.filter((id) => s.objects[id]!.defId === 'Toxic Deluge')).toHaveLength(2);
  });
  /** p1 = the computer at 0 life with Phyrexian Unlife, Glistener Elf, Lightning Bolt and Sol Ring; p2 has no creature. Plays p1's first turn. */
  function unlifeTurn(oppLife: number): { s: GameState; cancels: number } {
    let s = scenario(['Plains', 'Mountain', 'Phyrexian Unlife', 'Lightning Bolt', 'Sol Ring'], { defs: [ELF], p1: { hand: ['Lightning Bolt', 'Sol Ring'], battlefield: ['Plains', 'Mountain', 'Mountain', 'Phyrexian Unlife', 'Glistener Elf'] }, p2: { battlefield: ['Plains'] } });
    s.players.find((p) => p.id === 'p1')!.life = 0;
    s.players.find((p) => p.id === 'p2')!.life = oppLife;
    let cancels = 0;
    for (let n = 0; n < 300 && !s.result && s.turn.number <= 1; n++) {
      const d = s.pending!; const v = viewFor(s, d.player);
      const a: Action = d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player };
      if (a.type === 'cancel') cancels++;
      const r = applyAction(s, a);
      if (r.error) throw new Error(r.error.message);
      s = r.state;
    }
    return { s, cancels };
  }
  it('at 0 life: Sol Ring is cast without cancelling, and the infect Elf attacks into an empty board', () => {
    const { s, cancels } = unlifeTurn(20);
    expect(cancels).toBe(0);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Sol Ring')).toBe(true);
    expect(s.players.find((p) => p.id === 'p2')!.poison).toBe(1);
  });
  it('at 0 life: a lethal Lightning Bolt at the opponent at 3 is cast', () => {
    const { s } = unlifeTurn(3);
    expect(s.result?.winner).toBe('p1');
  });
});

describe('flash creatures and an opponent\'s tax', () => {
  it('Ambush Viper: flashed in when the opponent attacks, and it blocks and kills the attacker', () => {
    let s = scenario(['Forest', 'Ambush Viper', 'Grizzly Bears'], { p2: { hand: ['Ambush Viper'], battlefield: ['Forest', 'Forest'] }, p1: { battlefield: ['Grizzly Bears'] } });
    s = drive(s, (x) => x.turn.number === 1);
    expect(inHand(s, 'p2', 'Ambush Viper')).toBe(false);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Grizzly Bears')).toBe(false);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('Ambush Viper: held in the computer\'s own main phase', () => {
    let s = scenario(['Forest', 'Ambush Viper'], { p2: { hand: ['Ambush Viper'], battlefield: ['Forest', 'Forest'] } });
    s = advanceTo(s, 2, 'main1');
    s = drive(s, (x) => x.turn.number === 2 && x.turn.step !== 'end');
    expect(inHand(s, 'p2', 'Ambush Viper')).toBe(true);
  });
  for (const [lands, pays] of [[4, false], [6, true]] as const) {
    it(`Smothering Tithe: with ${lands} lands and Hill Giant in hand the computer ${pays ? 'pays {2}' : 'lets the Treasure be made and casts Hill Giant'}`, () => {
      let s = scenario(['Mountain', 'Plains', 'Smothering Tithe', 'Hill Giant'], { p1: { battlefield: ['Plains', 'Smothering Tithe'] }, p2: { hand: ['Hill Giant'], battlefield: Array(lands).fill('Mountain') } });
      s = advanceTo(s, 2, 'upkeep');
      s = drive(s, (x) => x.turn.number === 2);
      const treasures = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && /Treasure/.test(s.objects[id]!.defId)).length;
      expect(treasures).toBe(pays ? 0 : 1);
      expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Hill Giant')).toBe(true);
    });
  }
});

