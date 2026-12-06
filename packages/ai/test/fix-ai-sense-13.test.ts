/**
 * The computer's casts that throw a card away:
 *  - a 0/0 creature sized by X ("enters with X +1/+1 counters") cast with no mana for X (CR 107.3, 704.5f);
 *  - an enter trigger "each player sacrifices a creature" that can only take the permanent itself (CR 603.6a, 701.21a);
 *  - creatures sacrificed to a mana ability (Ashnod's Altar) to pay for a cast that is worth less than they are (CR 605.1a, 601.2g);
 *  - a flash creature whose enter trigger counters a spell, cast with no spell to counter (CR 702.8a, 603.3d).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type OracleCard, type GameState, type PlayerId } from '@openmtg/engine';
import { act, castAuto, scenario } from '../../engine/test/m3/scenario';
import { chooseAction, explainPriority } from '../src/index';

const card = (o: Partial<OracleCard> & { name: string; oracle_text: string; type_line: string }): ReturnType<typeof compileCard> =>
  compileCard({ layout: 'normal', mana_cost: '', colors: [], ...o } as OracleCard);
const BALLISTA = card({ name: 'Walking Ballista', mana_cost: '{X}{X}', cmc: 0, type_line: 'Artifact Creature — Construct', power: '0', toughness: '0',
  oracle_text: 'This creature enters with X +1/+1 counters on it.\n{4}: Put a +1/+1 counter on this creature.\nRemove a +1/+1 counter from this creature: It deals 1 damage to any target.' } as never);
const SERPENT = card({ name: 'Stonecoil Serpent', mana_cost: '{X}', cmc: 0, type_line: 'Artifact Creature — Snake', power: '0', toughness: '0',
  oracle_text: 'Reach, trample, protection from multicolored\nThis creature enters with X +1/+1 counters on it.' } as never);
const FLESHBAG = card({ name: 'Fleshbag Marauder', mana_cost: '{2}{B}', cmc: 3, type_line: 'Creature — Zombie Warrior', colors: ['B'], power: '3', toughness: '1',
  oracle_text: 'When this creature enters, each player sacrifices a creature of their choice.' } as never);
const ALTAR = card({ name: "Ashnod's Altar", mana_cost: '{3}', cmc: 3, type_line: 'Artifact', oracle_text: 'Sacrifice a creature: Add {C}{C}.' } as never);
const SEER = card({ name: 'Viscera Seer', mana_cost: '{B}', cmc: 1, type_line: 'Creature — Vampire Wizard', colors: ['B'], power: '1', toughness: '1',
  oracle_text: 'Sacrifice a creature: Scry 1. (Look at the top card of your library. You may put that card on the bottom.)' } as never);
const ALARM = card({ name: 'Raise the Alarm', mana_cost: '{1}{W}', cmc: 2, type_line: 'Instant', colors: ['W'], oracle_text: 'Create two 1/1 white Soldier creature tokens.' } as never);
const SIGNET = card({ name: 'Azorius Signet', mana_cost: '{2}', cmc: 2, type_line: 'Artifact', oracle_text: '{1}, {T}: Add {W}{U}.' } as never);
const FROGMITE = card({ name: 'Frogmite', mana_cost: '{4}', cmc: 4, type_line: 'Artifact Creature — Frog', power: '2', toughness: '2', oracle_text: 'Affinity for artifacts (This spell costs {1} less to cast for each artifact you control.)' } as never);
const ORNITHOPTER = card({ name: 'Ornithopter', mana_cost: '{0}', cmc: 0, type_line: 'Artifact Creature — Thopter', power: '0', toughness: '2', oracle_text: 'Flying' } as never);
const INSPIRATION = card({ name: 'Inspiration', mana_cost: '{3}{U}', cmc: 4, type_line: 'Instant', colors: ['U'], oracle_text: 'Target player draws two cards.' } as never);
const SNAPCASTER = card({ name: 'Snapcaster Mage', mana_cost: '{1}{U}', cmc: 2, type_line: 'Creature — Human Wizard', colors: ['U'], power: '2', toughness: '1',
  oracle_text: 'Flash\nWhen this creature enters, target instant or sorcery card in your graveyard gains flashback until end of turn. The flashback cost is equal to its mana cost. (You may cast that card from your graveyard for its flashback cost. Then exile it.)' } as never);
const RESTO = card({ name: 'Restoration Angel', mana_cost: '{3}{W}', cmc: 4, type_line: 'Creature — Angel', colors: ['W'], power: '3', toughness: '4',
  oracle_text: 'Flash\nFlying\nWhen this creature enters, you may exile target non-Angel creature you control, then return that card to the battlefield under your control.' } as never);
const DEFS = [SNAPCASTER, RESTO, BALLISTA, SERPENT, FLESHBAG, ALTAR, SEER, ALARM, SIGNET, FROGMITE, ORNITHOPTER, INSPIRATION];

const plays = (s: GameState, p: PlayerId = 'p1') => explainPriority(viewFor(s, p), 'x');
const choice = (s: GameState, p: PlayerId = 'p1') => { const v = viewFor(s, p); return chooseAction(v, v.pending!, 'x'); };

/** Player `p` (the computer) plays until it passes with an empty stack; the other player only passes. */
const playOut = (s: GameState, p: PlayerId): GameState => {
  for (let n = 0; n < 40 && s.pending && !s.result; n++) {
    const d = s.pending;
    if (d.player !== p) { if (d.kind !== 'priority') break; s = act(s, { type: 'pass', player: d.player }); continue; }
    const a = choice(s, p);
    if (a.type === 'pass' && s.zones.stack.length === 0) break;
    s = applyAction(s, a).state;
  }
  return s;
};
const onField = (s: GameState, name: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name).length;
const cast = (s: GameState, name: string, p: PlayerId = 'p1'): number => plays(s, p).filter((x) => x.label === `Cast ${name}` && x.score > 0).length;

describe('X = 0 creatures (CI01-7)', () => {
  it('no mana: Walking Ballista and Stonecoil Serpent stay in the hand', () => {
    const s = scenario(['Plains', 'Mountain'], { defs: DEFS, p1: { hand: ['Walking Ballista', 'Stonecoil Serpent'], battlefield: [] } });
    expect(cast(s, 'Walking Ballista')).toBe(0);
    expect(cast(s, 'Stonecoil Serpent')).toBe(0);
    expect(choice(s).type).toBe('pass');
  });
  it('one Mountain: {X}{X} still leaves Ballista at X = 0; Serpent is cast at X = 1', () => {
    const s = scenario(['Plains', 'Mountain'], { defs: DEFS, p1: { hand: ['Walking Ballista', 'Stonecoil Serpent'], battlefield: ['Mountain'] } });
    expect(cast(s, 'Walking Ballista')).toBe(0);
    expect(cast(s, 'Stonecoil Serpent')).toBe(1);
  });
  it('two Mountains: Ballista is cast at X = 1', () => {
    const s = scenario(['Plains', 'Mountain'], { defs: DEFS, p1: { hand: ['Walking Ballista'], battlefield: ['Mountain', 'Mountain'] } });
    expect(cast(s, 'Walking Ballista')).toBe(1);
  });
});

describe('Fleshbag Marauder with nothing else to sacrifice (CI30-3)', () => {
  it('no creature on either side: not cast', () => {
    const s = scenario(['Plains', 'Swamp'], { defs: DEFS, p1: { hand: ['Fleshbag Marauder'], battlefield: ['Swamp', 'Swamp', 'Swamp'] } });
    expect(cast(s, 'Fleshbag Marauder')).toBe(0);
  });
  it('the opponent has Grizzly Bears: cast', () => {
    const s = scenario(['Plains', 'Swamp', 'Grizzly Bears'], { defs: DEFS, p1: { hand: ['Fleshbag Marauder'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Grizzly Bears'] } });
    expect(cast(s, 'Fleshbag Marauder')).toBe(1);
  });
});

describe("creatures sacrificed to Ashnod's Altar for mana (CI30-4)", () => {
  it('a second Altar is not paid for with two creatures', () => {
    const s = playOut(scenario(['Plains', 'Grizzly Bears'], { defs: DEFS, p1: { hand: ["Ashnod's Altar"], battlefield: ["Ashnod's Altar", 'Viscera Seer', 'Grizzly Bears'] } }), 'p1');
    expect(onField(s, "Ashnod's Altar")).toBe(1);
    expect(onField(s, 'Grizzly Bears') + onField(s, 'Viscera Seer')).toBe(2);
  });
  it('with three lands the second Altar is cast from the lands', () => {
    const s = playOut(scenario(['Plains', 'Grizzly Bears'], { defs: DEFS, p1: { hand: ["Ashnod's Altar"], battlefield: ["Ashnod's Altar", 'Grizzly Bears', 'Plains', 'Plains', 'Plains'] } }), 'p1');
    expect(onField(s, "Ashnod's Altar")).toBe(2);
    expect(onField(s, 'Grizzly Bears')).toBe(1);
  });
  it('a Signet counts: Plains, Plains and Azorius Signet pay for the second Altar, no creature sacrificed', () => {
    const s = playOut(scenario(['Plains', 'Grizzly Bears'], { defs: DEFS, p1: { hand: ["Ashnod's Altar"], battlefield: ["Ashnod's Altar", 'Azorius Signet', 'Grizzly Bears', 'Plains', 'Plains'] } }), 'p1');
    expect(onField(s, "Ashnod's Altar")).toBe(2);
    expect(onField(s, 'Grizzly Bears')).toBe(1);
  });
  it('a cost reduction counts: Frogmite for {0} beside an Altar is cast', () => {
    let s = scenario(['Plains', 'Grizzly Bears'], { defs: DEFS, p1: { hand: ['Frogmite'], battlefield: ["Ashnod's Altar", 'Azorius Signet', 'Ornithopter', 'Ornithopter', 'Grizzly Bears'] } });
    for (let n = 0; n < 30 && s.turn.step !== 'main2'; n++) s = s.pending!.kind === 'priority' ? act(s, { type: 'pass', player: s.pending!.player }) : applyAction(s, choice(s, s.pending!.player as PlayerId)).state;
    s = playOut(s, 'p1');
    expect(onField(s, 'Frogmite')).toBe(1);
    expect(onField(s, 'Grizzly Bears')).toBe(1);
  });
  it('Walking Ballista with Plains and Azorius Signet: cast at X = 1', () => {
    const s = scenario(['Plains'], { defs: DEFS, p1: { hand: ['Walking Ballista'], battlefield: ['Azorius Signet', 'Plains'] } });
    expect(cast(s, 'Walking Ballista')).toBe(1);
  });
  const atAliceEnd = (s: GameState): GameState => {
    for (let n = 0; n < 40 && !(s.turn.step === 'end' && s.pending?.player === 'p2'); n++) s = act(s, { type: 'pass', player: s.pending!.player });
    return s;
  };
  it("Raise the Alarm with one Plains at the opponent's end step is not paid for with a Grizzly Bears", () => {
    const s = atAliceEnd(scenario(['Plains', 'Grizzly Bears'], { defs: DEFS, p2: { hand: ['Raise the Alarm'], battlefield: ["Ashnod's Altar", 'Grizzly Bears', 'Plains'] } }));
    expect(s.turn.step).toBe('end');
    const t = playOut(s, 'p2');
    expect(onField(t, 'Grizzly Bears')).toBe(1);
    expect(t.zones.hand.p2!.some((id) => t.objects[id]!.defId === 'Raise the Alarm')).toBe(true);
  });
  it("Raise the Alarm with two Plains at the opponent's end step: cast", () => {
    const s = atAliceEnd(scenario(['Plains', 'Grizzly Bears'], { defs: DEFS, p2: { hand: ['Raise the Alarm'], battlefield: ["Ashnod's Altar", 'Grizzly Bears', 'Plains', 'Plains'] } }));
    expect(cast(s, 'Raise the Alarm', 'p2')).toBe(1);
  });
  it('Walking Ballista with two Mountains: X = 1, no creature sacrificed to the Altar for a larger X', () => {
    let s = scenario(['Plains', 'Grizzly Bears', 'Mountain'], { defs: DEFS, p1: { hand: ['Walking Ballista'], battlefield: ["Ashnod's Altar", 'Grizzly Bears', 'Mountain', 'Mountain'] } });
    for (let n = 0; n < 30 && s.turn.step !== 'main2'; n++) s = s.pending!.kind === 'priority' ? act(s, { type: 'pass', player: s.pending!.player }) : applyAction(s, choice(s, s.pending!.player as PlayerId)).state;
    for (let n = 0; n < 12 && s.pending?.player === 'p1' && (s.zones.stack.length === 0 || s.pending.kind !== 'priority'); n++) {
      const a = choice(s);
      if (a.type === 'pass') break;
      s = applyAction(s, a).state;
    }
    expect(s.log.map((l) => l.text)).toContain('Alice casts Walking Ballista with X = 1.');
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Grizzly Bears')).toBe(true);
  });
});

describe('Spellstutter Sprite (CI21-7)', () => {
  it('own main phase, nothing to counter: held', () => {
    const s = scenario(['Plains', 'Spellstutter Sprite', 'Island'], { p1: { hand: ['Spellstutter Sprite'], battlefield: ['Island', 'Island', 'Island'] } });
    expect(cast(s, 'Spellstutter Sprite')).toBe(0);
  });
  it('in response to Lightning Bolt: cast', () => {
    let s = scenario(['Plains', 'Spellstutter Sprite', 'Island', 'Lightning Bolt', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { hand: ['Spellstutter Sprite'], battlefield: ['Island', 'Island', 'Island'] } });
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never] });
    s = act(s, { type: 'pass', player: 'p1' });
    expect(cast(s, 'Spellstutter Sprite', 'p2')).toBe(1);
  });
  it('in response to Inspiration (mana value 4) with no other Faerie: not cast, it could not counter it', () => {
    let s = scenario(['Plains', 'Spellstutter Sprite', 'Island'], { defs: DEFS, p1: { hand: ['Inspiration'], battlefield: ['Island', 'Island', 'Island', 'Island'] }, p2: { hand: ['Spellstutter Sprite'], battlefield: ['Island', 'Island', 'Island'] } });
    s = castAuto(s, 'Inspiration', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] } as never] });
    s = act(s, { type: 'pass', player: 'p1' });
    expect(cast(s, 'Spellstutter Sprite', 'p2')).toBe(0);
  });
});

describe('Disrupt Decorum with nothing to goad (CI08-11)', () => {
  const L = ['Mountain', 'Mountain', 'Mountain', 'Mountain'];
  it('no creature of the opponent: not cast', () => {
    const s = scenario(['Plains', 'Mountain', 'Disrupt Decorum'], { p1: { hand: ['Disrupt Decorum'], battlefield: L } });
    expect(cast(s, 'Disrupt Decorum')).toBe(0);
  });
  it('two players, the opponent has Grizzly Bears and the computer no creature: not cast, the Bears could only attack the computer (CR 701.15b)', () => {
    const s = scenario(['Plains', 'Mountain', 'Disrupt Decorum', 'Grizzly Bears'], { p1: { hand: ['Disrupt Decorum'], battlefield: L }, p2: { battlefield: ['Grizzly Bears'] } });
    expect(cast(s, 'Disrupt Decorum')).toBe(0);
  });
  it('two players, the computer has a Hill Giant that wins the block: in its precombat main phase it waits (the Giant may attack first)', () => {
    const s = scenario(['Plains', 'Mountain', 'Disrupt Decorum', 'Grizzly Bears', 'Hill Giant'], { p1: { hand: ['Disrupt Decorum'], battlefield: [...L, 'Hill Giant'] }, p2: { battlefield: ['Grizzly Bears'] } });
    expect(cast(s, 'Disrupt Decorum')).toBe(0);
  });
  it('the Grizzly Bears it already goaded: not cast again (CR 701.15)', () => {
    const s = scenario(['Plains', 'Mountain', 'Disrupt Decorum', 'Grizzly Bears'], { p1: { hand: ['Disrupt Decorum'], battlefield: L }, p2: { battlefield: ['Grizzly Bears'] } });
    const bears = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Grizzly Bears')!;
    const t = { ...s, objects: { ...s.objects, [bears]: { ...s.objects[bears]!, goaded: [{ by: 'p1' }] } } } as GameState;
    expect(cast(t, 'Disrupt Decorum')).toBe(0);
  });
});

describe('flash creatures whose enter trigger has nothing to target (CI20-6)', () => {
  const L = ['Island', 'Island', 'Mountain', 'Mountain', 'Plains', 'Plains'];
  it('own main phase: Restoration Angel with no other creature and Snapcaster Mage with an empty graveyard are held', () => {
    const s = scenario(['Plains', 'Mountain', 'Island'], { defs: DEFS, p1: { hand: ['Snapcaster Mage', 'Restoration Angel'], battlefield: L } });
    expect(cast(s, 'Restoration Angel')).toBe(0);
    expect(cast(s, 'Snapcaster Mage')).toBe(0);
  });
  it("at the opponent's end step Restoration Angel is cast as a creature", () => {
    let s = scenario(['Plains', 'Mountain', 'Island'], { defs: DEFS, p2: { hand: ['Restoration Angel'], battlefield: L } });
    for (let n = 0; n < 40 && !(s.turn.step === 'end' && s.pending?.player === 'p2'); n++) s = act(s, { type: 'pass', player: s.pending!.player });
    expect(cast(s, 'Restoration Angel', 'p2')).toBe(1);
  });
});

describe('Snapcaster Mage: the flashback it gives is used (CI20-5)', () => {
  it('Lightning Bolt in the graveyard, Grizzly Bears across: Snapcaster, then the Bolt with flashback the same turn', () => {
    let s = scenario(['Plains', 'Mountain', 'Lightning Bolt', 'Island', 'Grizzly Bears'], { defs: DEFS, p1: { hand: ['Snapcaster Mage'], graveyard: ['Lightning Bolt'], battlefield: ['Island', 'Island', 'Mountain', 'Mountain', 'Plains', 'Plains'] }, p2: { battlefield: ['Grizzly Bears'] } } as never);
    for (let n = 0; n < 30 && s.turn.step !== 'main2'; n++) s = s.pending!.kind === 'priority' ? act(s, { type: 'pass', player: s.pending!.player }) : applyAction(s, choice(s, s.pending!.player as PlayerId)).state;
    s = playOut(s, 'p1');
    const log = s.log.map((l) => l.text);
    expect(log).toContain('Alice casts Snapcaster Mage.');
    expect(log).toContain('Alice casts Lightning Bolt from their graveyard with flashback targeting Grizzly Bears.');
    expect(onField(s, 'Grizzly Bears')).toBe(0);
  });
});

describe('a flashback granted this turn keeps its real window', () => {
  const FLASH_ANGEL = card({ name: 'Flash Angel', mana_cost: '{3}{W}{W}', cmc: 5, type_line: 'Creature — Angel', colors: ['W'], power: '4', toughness: '4', oracle_text: 'Flash\nFlying, vigilance' } as never);
  it('Snapcaster in its own main phase: Counterspell given flashback is held, then cast in response to a flash creature', () => {
    let s = scenario(['Plains', 'Island', 'Counterspell'], { defs: [...DEFS, FLASH_ANGEL], p1: { hand: ['Snapcaster Mage'], graveyard: ['Counterspell'], battlefield: ['Island', 'Island', 'Island', 'Island'] }, p2: { hand: ['Flash Angel'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'] } } as never);
    for (let n = 0; n < 30 && s.turn.step !== 'main2'; n++) s = s.pending!.kind === 'priority' ? act(s, { type: 'pass', player: s.pending!.player }) : applyAction(s, choice(s, s.pending!.player as PlayerId)).state;
    s = playOut(s, 'p1');
    expect(s.log.map((l) => l.text)).toContain('Alice casts Snapcaster Mage.');
    expect(s.pending?.player).toBe('p1');
    expect(cast(s, 'Counterspell')).toBe(0); // nothing to counter yet
    s = act(s, { type: 'pass', player: 'p1' });
    s = castAuto(s, 'Flash Angel', { player: 'p2' });
    s = act(s, { type: 'pass', player: 'p2' });
    expect(plays(s).some((p) => /Counterspell/.test(p.label) && p.score > 0)).toBe(true);
  });
});
