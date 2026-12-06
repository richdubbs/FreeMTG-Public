/**
 * The bot weighs what its own play costs it, not only what it does to the opponent:
 *  - a sweep counts what its filter really hits, lands, artifacts, enchantments and "all permanents" included (CR 701.8a; Armageddon, Seeds of
 *    Innocence, Apocalypse), and a choice of what to destroy takes the best one (Catastrophe);
 *  - "each player sacrifices / discards" is a loss for the bot too (CR 701.21a, 701.9a; Deadly Brew, Liliana of the Veil);
 *  - an "any player may" punishment is not taken when it kills the bot, or costs it more than it saves (CR 104.3b, 118.12; Browbeat, Vexing Devil,
 *    Dash Hopes, Desecration Demon);
 *  - a permanent whose own drawback eats the bot's board is not cast (Phyrexian Dreadnought, Demonic Taskmaster, Eater of Days), nor one whose upkeep
 *    life loss kills it (Phyrexian Arena at 1 life);
 *  - "choose a land" for its own destructive effect picks the opponent's (CR 608.2d; Sundering Titan);
 *  - an additional sacrifice cost is part of the price (CR 601.2b, 601.2h; Village Rites, Lethal Throwdown, Gaea's Balance), and among several additional
 *    costs the cheapest is chosen (Dusk Mangler).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { act, battlefieldNames, castAuto, scenario, zoneNames } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { applyAction, compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Zones = Parameters<typeof scenario>[1];
/** A scenario whose cards come from the fixture when it has them, from the card index otherwise. */
function sc(names: string[], opts: Zones = {}): GameState {
  const fixture = names.filter((n) => FIXTURE.has(n));
  const index = [...new Set(names.filter((n) => !FIXTURE.has(n)))].map(indexCard);
  return scenario(fixture, { ...opts, defs: [...index, ...(opts?.defs ?? [])] });
}

/** p1 = the bot; p2 only passes (and never attacks) unless `both`; every other decision of p2 is the bot's. Until turn `upTo` begins. */
function play(s: GameState, upTo = 2, both = false): GameState {
  for (let n = 0; n < 600 && !s.result && s.pending && s.turn.number < upTo; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const a = d.player === 'p1' || both ? chooseAction(v, v.pending!, 'k' + n)
      : d.kind === 'declareAttackers' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } }
      : d.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const logHas = (s: GameState, re: RegExp): boolean => s.log.some((l) => re.test(l.text));

describe('sweeps count what their filter hits (CR 701.8a)', () => {
  it('Armageddon with no creature against a Craw Wurm: not cast', () => {
    const p = Array(6).fill('Plains') as string[];
    let s = sc(['Plains', 'Armageddon', 'Craw Wurm'], { p1: { hand: ['Armageddon'], battlefield: p }, p2: { battlefield: ['Craw Wurm', 'Plains', 'Plains'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p1')).toHaveLength(6);
  }, 60000);
  it('Seeds of Innocence on its own Sol Ring and Mind Stone: not cast', () => {
    let s = sc(['Forest', 'Seeds of Innocence', 'Sol Ring', 'Mind Stone', 'Craw Wurm'], { p1: { hand: ['Seeds of Innocence'], battlefield: ['Forest', 'Forest', 'Forest', 'Sol Ring', 'Mind Stone'] }, p2: { battlefield: ['Craw Wurm'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p1')).toContain('Sol Ring');
  }, 60000);
  it('Cleansing Meditation on its own two Glorious Anthems: not cast', () => {
    let s = sc(['Plains', 'Cleansing Meditation', 'Glorious Anthem', 'Craw Wurm'], { p1: { hand: ['Cleansing Meditation'], battlefield: ['Plains', 'Plains', 'Plains', 'Glorious Anthem', 'Glorious Anthem'] }, p2: { battlefield: ['Craw Wurm'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p1').filter((n) => n === 'Glorious Anthem')).toHaveLength(2);
  }, 60000);
  it('Apocalypse on its own eight Mountains with two cards in hand: not cast', () => {
    let s = sc(['Mountain', 'Apocalypse', 'Grizzly Bears', 'Craw Wurm'], { p1: { hand: ['Apocalypse', 'Grizzly Bears', 'Grizzly Bears'], battlefield: Array(8).fill('Mountain') as string[] }, p2: { battlefield: ['Craw Wurm'] } });
    s = play(s);
    expect(logHas(s, /casts Apocalypse/)).toBe(false);
  }, 60000);
  it('Catastrophe: the mode that destroys only the opponent\'s creatures', () => {
    let s = sc(['Plains', 'Catastrophe', 'Craw Wurm'], { p1: { hand: ['Catastrophe'], battlefield: Array(6).fill('Plains') as string[] }, p2: { battlefield: ['Craw Wurm'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p1')).toHaveLength(6);
    expect(battlefieldNames(s, 'p2')).not.toContain('Craw Wurm');
  }, 60000);
  it('the opposite case still holds: Wrath of God against two Craw Wurms with no creature of its own', () => {
    let s = sc(['Plains', 'Wrath of God', 'Craw Wurm'], { p1: { hand: ['Wrath of God'], battlefield: Array(4).fill('Plains') as string[] }, p2: { battlefield: ['Craw Wurm', 'Craw Wurm'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p2')).toHaveLength(0);
  }, 60000);
  it('a sweep with an exception the bot can\'t read is still counted on the rest (Duneblast against three Craw Wurms)', () => {
    let s = sc(['Plains', 'Swamp', 'Forest', 'Duneblast', 'Craw Wurm'], { p1: { hand: ['Duneblast'], battlefield: ['Plains', 'Plains', 'Swamp', 'Swamp', 'Forest', 'Forest', 'Forest'] }, p2: { battlefield: ['Craw Wurm', 'Craw Wurm', 'Craw Wurm'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p2').filter((n) => n === 'Craw Wurm').length).toBeLessThanOrEqual(1);
  }, 60000);
  it('a "-N/-N" sweep kills indestructible creatures too (CR 704.5f): Languish against three Darksteel Myr', () => {
    let s = sc(['Swamp', 'Languish', 'Darksteel Myr'], { p1: { hand: ['Languish'], battlefield: Array(4).fill('Swamp') as string[] }, p2: { battlefield: ['Darksteel Myr', 'Darksteel Myr', 'Darksteel Myr'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p2')).toHaveLength(0);
  }, 60000);
});

describe('"each player sacrifices / discards" is weighed as the bot\'s loss too (CR 701.21a, 701.9a)', () => {
  it('Deadly Brew against an empty board: Serra Angel stays', () => {
    let s = sc(['Swamp', 'Forest', 'Deadly Brew', 'Serra Angel'], { p1: { hand: ['Deadly Brew'], battlefield: ['Swamp', 'Forest', 'Serra Angel'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  }, 60000);
  it('Rise of the Witch-king for a Llanowar Elves: Serra Angel stays', () => {
    let s = sc(['Swamp', 'Forest', 'Rise of the Witch-king', 'Serra Angel', 'Llanowar Elves'], { p1: { hand: ['Rise of the Witch-king'], battlefield: ['Swamp', 'Swamp', 'Forest', 'Forest', 'Serra Angel'] }, p2: { battlefield: ['Llanowar Elves'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  }, 60000);
  it('Liliana of the Veil +1 with the opponent on no cards: its Serra Angel stays in hand', () => {
    let s = sc(['Swamp', 'Liliana of the Veil', 'Serra Angel'], { p1: { hand: ['Liliana of the Veil', 'Serra Angel'], battlefield: ['Swamp', 'Swamp', 'Swamp'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p1')).toContain('Liliana of the Veil');
    expect(zoneNames(s, 'hand', 'p1')).toContain('Serra Angel');
  }, 60000);
  it('the opposite case still holds: Deadly Brew when the opponent loses a Serra Angel and the bot a Llanowar Elves', () => {
    let s = sc(['Swamp', 'Forest', 'Deadly Brew', 'Serra Angel', 'Llanowar Elves'], { p1: { hand: ['Deadly Brew'], battlefield: ['Swamp', 'Forest', 'Llanowar Elves'] }, p2: { battlefield: ['Serra Angel'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p2')).not.toContain('Serra Angel');
  }, 60000);
});

describe('"any player may" punishments (CR 104.3b, 118.12)', () => {
  /** Alice (p1) declines and passes; Bob (p2) = the bot. */
  function resolve(s: GameState): GameState {
    for (let n = 0; n < 40 && !s.result && s.zones.stack.length > 0; n++) {
      const d = s.pending!;
      if (d.player === 'p2') { const v = viewFor(s, 'p2'); s = applyAction(s, chooseAction(v, v.pending!, 'k')).state; continue; }
      s = act(s, d.kind === 'yesNo' ? { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'yesNo', yes: false } } : { type: 'pass', player: 'p1' });
    }
    return s;
  }
  it('Browbeat at 5 life: the bot does not take the 5 damage', () => {
    let s = sc(['Mountain', 'Browbeat'], { p1: { hand: ['Browbeat'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    s.players[1]!.life = 5;
    s = resolve(castAuto(s, 'Browbeat', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] }] }));
    expect(s.result).toBeNull();
    expect(lifeOf(s, 'p2')).toBe(5);
  }, 60000);
  it('Browbeat at 20 life: the bot still takes 5 to stop three cards', () => {
    let s = sc(['Mountain', 'Browbeat'], { p1: { hand: ['Browbeat'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    s = resolve(castAuto(s, 'Browbeat', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] }] }));
    expect(lifeOf(s, 'p2')).toBe(15);
  }, 60000);
  it('Book Burning at 6 life: not taken', () => {
    let s = sc(['Mountain', 'Book Burning'], { p1: { hand: ['Book Burning'], battlefield: ['Mountain', 'Mountain'] } });
    s.players[1]!.life = 6;
    s = resolve(castAuto(s, 'Book Burning', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] }));
    expect(s.result).toBeNull();
  }, 60000);
  it('Vexing Devil at 3 life: not taken', () => {
    let s = sc(['Mountain', 'Vexing Devil'], { p1: { hand: ['Vexing Devil'], battlefield: ['Mountain'] } });
    s.players[1]!.life = 3;
    s = castAuto(s, 'Vexing Devil');
    s = resolve(act(act(s, { type: 'pass', player: 'p1' }), { type: 'pass', player: 'p2' }));
    expect(s.result).toBeNull();
  }, 60000);
  it("the bot's own Browbeat aimed at itself: it does not take the damage itself", () => {
    let s = sc(['Mountain', 'Browbeat', 'Grizzly Bears'], { p1: { hand: ['Browbeat'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    s = play(s, 2, true);
    expect(logHas(s, /Alice loses 5 life/)).toBe(false);
  }, 60000);
  it('Browbeat aimed at the bot: it lets itself draw three rather than take 5', () => {
    let s = sc(['Mountain', 'Browbeat'], { p1: { hand: ['Browbeat'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    s = resolve(castAuto(s, 'Browbeat', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] }));
    expect(lifeOf(s, 'p2')).toBe(20);
  }, 60000);
  it('Dash Hopes at 5 life: the bot does not pay its last 5 life', () => {
    let s = sc(['Plains', 'Serra Angel', 'Swamp', 'Dash Hopes'], { p1: { hand: ['Serra Angel'], battlefield: Array(5).fill('Plains') as string[] }, p2: { hand: ['Dash Hopes'], battlefield: ['Swamp', 'Swamp'] } });
    s.players[0]!.life = 5;
    s = act(s, { type: 'cast', player: 'p1', card: s.zones.hand['p1']!.find((id) => s.objects[id]!.defId === 'Serra Angel')! });
    for (let n = 0; n < 10 && s.pending?.kind === 'payCost'; n++) s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } });
    s = act(s, { type: 'pass', player: 'p1' });
    s = castAuto(s, 'Dash Hopes', { player: 'p2', answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: s.zones.stack[0]! }] }] });
    for (let n = 0; n < 40 && !s.result && s.zones.stack.length > 0; n++) {
      const d = s.pending!;
      if (d.player === 'p1') { const v = viewFor(s, 'p1'); s = applyAction(s, chooseAction(v, v.pending!, 'k')).state; continue; }
      s = act(s, d.kind === 'yesNo' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'yesNo', yes: false } } : { type: 'pass', player: 'p2' });
    }
    expect(s.result).toBeNull();
    expect(lifeOf(s, 'p1')).toBe(5);
  }, 60000);
  it('Desecration Demon: the bot does not sacrifice Serra Angel to tap it at 20 life', () => {
    let s = sc(['Swamp', 'Desecration Demon', 'Serra Angel'], { p1: { battlefield: ['Desecration Demon'] }, p2: { battlefield: ['Serra Angel'] } });
    for (let n = 0; n < 40 && s.turn.step !== 'endCombat' && s.turn.number === 1; n++) {
      const d = s.pending!;
      if (d.player === 'p2') { const v = viewFor(s, 'p2'); s = applyAction(s, chooseAction(v, v.pending!, 'k')).state; continue; }
      s = act(s, d.kind === 'declareAttackers' ? { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } } : { type: 'pass', player: 'p1' });
    }
    expect(logHas(s, /Desecration Demon/)).toBe(true); // its trigger resolved and asked the bot
    expect(battlefieldNames(s, 'p2')).toContain('Serra Angel');
  }, 60000);
});

describe("a permanent's own drawback", () => {
  it('Phyrexian Dreadnought: not cast to sacrifice Serra Angel and itself', () => {
    let s = sc(['Plains', 'Phyrexian Dreadnought', 'Serra Angel', 'Hill Giant'], { p1: { hand: ['Phyrexian Dreadnought'], battlefield: ['Plains', 'Serra Angel'] }, p2: { battlefield: ['Hill Giant'] } });
    s = play(s, 2);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  }, 60000);
  it('Phyrexian Dreadnought on the battlefield: the payment never sacrifices the Dreadnought itself', () => {
    let s = sc(['Plains', 'Phyrexian Dreadnought', 'Serra Angel', 'Craw Wurm', 'Hill Giant'], { p1: { hand: ['Phyrexian Dreadnought'], battlefield: ['Plains', 'Serra Angel'] }, p2: { battlefield: ['Hill Giant'] } });
    s = castAuto(s, 'Phyrexian Dreadnought');
    s = play(s, 2);
    expect(logHas(s, /sacrifices Phyrexian Dreadnought \(cost/)).toBe(false);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  }, 60000);
  it("Demonic Taskmaster: not cast when it would eat the bot's Serra Angel", () => {
    let s = sc(['Swamp', 'Demonic Taskmaster', 'Serra Angel', 'Hill Giant'], { p1: { hand: ['Demonic Taskmaster'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Serra Angel'] }, p2: { battlefield: ['Hill Giant'] } });
    s = play(s, 4);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  }, 60000);
  it('Eater of Days: not cast (two turns skipped)', () => {
    let s = sc(['Plains', 'Eater of Days', 'Hill Giant'], { p1: { hand: ['Eater of Days'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Hill Giant'] } });
    s = play(s, 2);
    expect(logHas(s, /casts Eater of Days/)).toBe(false);
  }, 60000);
  it('Phyrexian Arena at 1 life: not cast (its upkeep life loss kills the bot, CR 104.3b, 704.5a)', () => {
    let s = sc(['Swamp', 'Phyrexian Arena'], { p1: { hand: ['Phyrexian Arena'], battlefield: ['Swamp', 'Swamp', 'Swamp'] } });
    s.players[0]!.life = 1;
    s = play(s, 4, true);
    expect(s.result).toBeNull();
    expect(logHas(s, /casts Phyrexian Arena/)).toBe(false);
  }, 60000);
  it('Immortal Coil with an empty graveyard: not cast (its state trigger would make the bot lose at once, CR 603.8, 104.3)', () => {
    let s = sc(['Swamp', 'Immortal Coil', 'Grizzly Bears'], { p1: { hand: ['Immortal Coil'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = play(s, 2);
    expect(s.result).toBeFalsy();
    expect(logHas(s, /casts Immortal Coil/)).toBe(false);
  }, 60000);
  it('Immortal Coil with cards in the graveyard: still cast', () => {
    let s = sc(['Swamp', 'Immortal Coil', 'Grizzly Bears'], { p1: { hand: ['Immortal Coil'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp'], graveyard: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = play(s, 2);
    expect(logHas(s, /casts Immortal Coil/)).toBe(true);
  }, 60000);
  it('Phyrexian Arena at 20 life: still cast', () => {
    let s = sc(['Swamp', 'Phyrexian Arena'], { p1: { hand: ['Phyrexian Arena'], battlefield: ['Swamp', 'Swamp', 'Swamp'] } });
    s = play(s, 2);
    expect(logHas(s, /casts Phyrexian Arena/)).toBe(true);
  }, 60000);
});

describe('"choose" for the bot\'s own destructive effect (CR 608.2d)', () => {
  it("Sundering Titan destroys the opponent's five basic lands, not the bot's", () => {
    let s = sc(['Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Sundering Titan'], { p1: { hand: ['Sundering Titan'], battlefield: ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Plains', 'Island', 'Swamp'] }, p2: { battlefield: ['Forest', 'Plains', 'Island', 'Swamp', 'Mountain'] } });
    s = play(s, 2);
    expect(battlefieldNames(s, 'p2')).toHaveLength(0);
  }, 60000);
  it('God-Eternal Bontu: "sacrifice any number of other permanents" takes none of Serra Angel and its lands', () => {
    let s = sc(['Swamp', 'God-Eternal Bontu', 'Serra Angel', 'Hill Giant'], { p1: { hand: ['God-Eternal Bontu'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Serra Angel'], library: Array(10).fill('Swamp') as string[] }, p2: { battlefield: ['Hill Giant'] } });
    s = play(s, 2);
    expect(logHas(s, /casts God-Eternal Bontu/)).toBe(true);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
    expect(battlefieldNames(s, 'p1').filter((n) => n === 'Swamp')).toHaveLength(5);
  }, 60000);
  it('Abdel Adrian: "exile any number of other nonland permanents" exiles neither Serra Angel nor Grizzly Bears', () => {
    let s = sc(['Plains', "Abdel Adrian, Gorion's Ward", 'Serra Angel', 'Grizzly Bears', 'Hill Giant'], { p1: { hand: ["Abdel Adrian, Gorion's Ward"], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Serra Angel', 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] } });
    s = play(s, 2);
    expect(logHas(s, /casts Abdel Adrian/)).toBe(true);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
    expect(battlefieldNames(s, 'p1')).toContain('Grizzly Bears');
  }, 60000);
});

describe('an additional sacrifice cost is part of the price (CR 601.2b, 601.2h)', () => {
  it('Village Rites: Serra Angel is not given up to draw two', () => {
    let s = sc(['Swamp', 'Village Rites', 'Serra Angel', 'Grizzly Bears'], { p1: { hand: ['Village Rites'], battlefield: ['Swamp', 'Serra Angel'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = play(s, 3);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  }, 60000);
  it('Lethal Throwdown: Serra Angel is not given up for a Grizzly Bears', () => {
    let s = sc(['Swamp', 'Lethal Throwdown', 'Serra Angel', 'Grizzly Bears'], { p1: { hand: ['Lethal Throwdown'], battlefield: ['Swamp', 'Serra Angel'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = play(s, 3);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  }, 60000);
  it('The Needs of the Many with nothing to protect: not cast', () => {
    let s = sc(['Plains', 'The Needs of the Many', 'Serra Angel', 'Grizzly Bears'], { p1: { hand: ['The Needs of the Many'], battlefield: ['Plains', 'Plains', 'Serra Angel'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = play(s, 3);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  }, 60000);
  it("Gaea's Balance: five Forests are not given up for one land", () => {
    let s = sc(['Forest', "Gaea's Balance", 'Grizzly Bears'], { p1: { hand: ["Gaea's Balance"], battlefield: Array(6).fill('Forest') as string[] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = play(s, 2);
    expect(battlefieldNames(s, 'p1').length).toBeGreaterThanOrEqual(6);
  }, 60000);
  it('the opposite case still holds: Village Rites on a token-sized creature when the draws are worth more', () => {
    let s = sc(['Swamp', 'Village Rites', 'Llanowar Elves', 'Grizzly Bears'], { p1: { hand: ['Village Rites'], battlefield: ['Swamp', 'Llanowar Elves'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = play(s, 3);
    expect(logHas(s, /casts Village Rites/)).toBe(true);
  }, 60000);
  it('an optional additional cost the bot can\'t pay does not stop the cast (Voltage Surge with no artifact)', () => {
    let s = sc(['Mountain', 'Voltage Surge', 'Grizzly Bears'], { p1: { hand: ['Voltage Surge'], battlefield: ['Mountain'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = play(s, 3);
    expect(battlefieldNames(s, 'p2')).not.toContain('Grizzly Bears');
  }, 60000);
  it('a modal spell with an additional cost is weighed by its modes (Desperate Plea: Llanowar Elves for a Serra Angel)', () => {
    let s = sc(['Swamp', 'Desperate Plea', 'Llanowar Elves', 'Serra Angel'], { p1: { hand: ['Desperate Plea'], battlefield: ['Swamp', 'Swamp', 'Llanowar Elves'] }, p2: { battlefield: ['Serra Angel'] } });
    s = play(s, 3);
    expect(battlefieldNames(s, 'p2')).not.toContain('Serra Angel');
  }, 60000);
  it('Dusk Mangler at 20 life with Serra Angel: pays 4 life, not the creature', () => {
    let s = sc(['Swamp', 'Dusk Mangler', 'Serra Angel', 'Grizzly Bears'], { p1: { hand: ['Dusk Mangler'], battlefield: [...Array(7).fill('Swamp') as string[], 'Serra Angel'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = play(s, 2);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  }, 60000);
});
