/**
 * The computer's sacrifice outlets and its Walking Ballista:
 *  - "Sacrifice a creature: ..." (Viscera Seer, Carrion Feeder, Ashnod's Altar) used on a creature about to be lost anyway: in response to removal that
 *    targets it, or in the declare blockers step when it dies in a fight without killing anything (CR 602.2, 701.21a, 702.79a);
 *  - counters of an attacking Walking Ballista are not shot at the defending player before combat damage, which deals the same damage (CR 510.1);
 *  - the cast of a spell with X at X = 0 says "with X = 0" in the log (CR 107.3, 601.2b).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard, type PlayerId } from '@openmtg/engine';
import { advanceTo, answer, castAuto, find, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard> & { name: string; oracle_text: string; type_line: string }): ReturnType<typeof compileCard> =>
  compileCard({ layout: 'normal', mana_cost: '', colors: [], ...o } as OracleCard);
const SEER = card({ name: 'Viscera Seer', mana_cost: '{B}', cmc: 1, type_line: 'Creature — Vampire Wizard', colors: ['B'], power: '1', toughness: '1',
  oracle_text: 'Sacrifice a creature: Scry 1. (Look at the top card of your library. You may put that card on the bottom.)' } as never);
const FEEDER = card({ name: 'Carrion Feeder', mana_cost: '{B}', cmc: 1, type_line: 'Creature — Zombie', colors: ['B'], power: '1', toughness: '1',
  oracle_text: "Carrion Feeder can't block.\nSacrifice a creature: Put a +1/+1 counter on Carrion Feeder." } as never);
const ALTAR = card({ name: "Ashnod's Altar", mana_cost: '{3}', cmc: 3, type_line: 'Artifact', oracle_text: 'Sacrifice a creature: Add {C}{C}.' } as never);
const BALLISTA = card({ name: 'Walking Ballista', mana_cost: '{X}{X}', cmc: 0, type_line: 'Artifact Creature — Construct', power: '0', toughness: '0',
  oracle_text: 'This creature enters with X +1/+1 counters on it.\n{4}: Put a +1/+1 counter on this creature.\nRemove a +1/+1 counter from this creature: It deals 1 damage to any target.' } as never);
const SERPENT = card({ name: 'Stonecoil Serpent', mana_cost: '{X}', cmc: 0, type_line: 'Artifact Creature — Snake', power: '0', toughness: '0',
  oracle_text: 'Reach, trample, protection from multicolored\nThis creature enters with X +1/+1 counters on it.' } as never);
const DEFS = [SEER, FEEDER, ALTAR, BALLISTA, SERPENT];

const named = (s: GameState, id: string): string => s.objects[id]?.defId ?? '';
const yard = (s: GameState, p: PlayerId): string[] => (s.zones.graveyard[p] ?? []).map((id) => named(s, id));
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const activations = (s: GameState, who: string): string[] => s.log.filter((l) => l.text.startsWith(`${who} activates`)).map((l) => l.text);

/** The stack resolves: the computer (`bot`) decides for itself, the other player only passes. */
const resolveAll = (s: GameState, bot: PlayerId): GameState => {
  for (let n = 0; n < 60 && !s.result && s.zones.stack.length > 0; n++) {
    const d = s.pending!;
    if (d.player !== bot) { s = applyAction(s, { type: 'pass', player: d.player }).state; continue; }
    const v = viewFor(s, bot);
    s = applyAction(s, chooseAction(v, v.pending!, 'k')).state;
  }
  return s;
};
const target = (s: GameState, name: string, owner: PlayerId) => [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, name, 'battlefield', owner) }] } as never];

describe('sacrifice outlets in response to removal (CI08-12)', () => {
  it('Lightning Bolt on Grizzly Bears: the computer sacrifices the Bears to Viscera Seer', () => {
    let s = scenario(['Mountain', 'Lightning Bolt', 'Grizzly Bears'], { defs: DEFS, p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Viscera Seer', 'Grizzly Bears'] } });
    s = castAuto(s, 'Lightning Bolt', { answers: target(s, 'Grizzly Bears', 'p2') });
    s = resolveAll(s, 'p2');
    expect(activations(s, 'Bob').some((t) => /Viscera Seer/.test(t))).toBe(true);
    expect(s.log.some((l) => /Bob sacrifices Grizzly Bears/.test(l.text))).toBe(true);
    expect(yard(s, 'p2')).toContain('Grizzly Bears');
    expect(s.zones.battlefield.map((id) => named(s, id))).toContain('Viscera Seer');
  });
  it('Lightning Bolt on Grizzly Bears: Carrion Feeder eats the Bears and grows', () => {
    let s = scenario(['Mountain', 'Lightning Bolt', 'Grizzly Bears'], { defs: DEFS, p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Carrion Feeder', 'Grizzly Bears'] } });
    s = castAuto(s, 'Lightning Bolt', { answers: target(s, 'Grizzly Bears', 'p2') });
    s = resolveAll(s, 'p2');
    expect(s.objects[find(s, 'Carrion Feeder', 'battlefield', 'p2')]!.counters['+1/+1'] ?? 0).toBe(1);
  });
  it('Lightning Bolt on Carrion Feeder alone: it does not sacrifice itself to itself (its counter would go on nothing)', () => {
    let s = scenario(['Mountain', 'Lightning Bolt'], { defs: DEFS, p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Carrion Feeder'] } });
    s = castAuto(s, 'Lightning Bolt', { answers: target(s, 'Carrion Feeder', 'p2') });
    s = resolveAll(s, 'p2');
    expect(activations(s, 'Bob')).toEqual([]);
  });
  it('Swords to Plowshares on Kitchen Finks: sacrificed first, it persists back (Ashnod\'s Altar, a mana ability, too)', () => {
    for (const outlet of ['Viscera Seer', "Ashnod's Altar"]) {
      let s = scenario(['Plains', 'Swords to Plowshares', 'Kitchen Finks'], { defs: DEFS, p1: { hand: ['Swords to Plowshares'], battlefield: ['Plains'] }, p2: { battlefield: [outlet, 'Kitchen Finks'] } });
      s = castAuto(s, 'Swords to Plowshares', { answers: target(s, 'Kitchen Finks', 'p2') });
      s = resolveAll(s, 'p2');
      expect(s.log.some((l) => /Bob sacrifices Kitchen Finks/.test(l.text))).toBe(true);
      expect(s.zones.battlefield.map((id) => named(s, id))).toContain('Kitchen Finks'); // returned by persist with a -1/-1 counter
      expect(s.zones.exile.length).toBe(0);
    }
  });
  it('Swords to Plowshares on Grizzly Bears: the Bears are not sacrificed (the life Swords gives would be lost)', () => {
    let s = scenario(['Plains', 'Swords to Plowshares', 'Grizzly Bears'], { defs: DEFS, p1: { hand: ['Swords to Plowshares'], battlefield: ['Plains'] }, p2: { battlefield: ['Viscera Seer', 'Grizzly Bears'] } });
    s = castAuto(s, 'Swords to Plowshares', { answers: target(s, 'Grizzly Bears', 'p2') });
    s = resolveAll(s, 'p2');
    expect(activations(s, 'Bob')).toEqual([]);
    expect(lifeOf(s, 'p2')).toBe(22);
  });
  it('no removal: the outlets stay unused', () => {
    const s = scenario(['Grizzly Bears'], { defs: DEFS, p2: { battlefield: ['Viscera Seer', 'Carrion Feeder', "Ashnod's Altar", 'Grizzly Bears'] } });
    let t = applyAction(s, { type: 'pass', player: 'p1' }).state;
    for (let n = 0; n < 5 && t.pending?.player === 'p2' && t.pending.kind === 'priority'; n++) {
      const v = viewFor(t, 'p2');
      const a = chooseAction(v, v.pending!, 'k');
      expect(a.type).toBe('pass');
      break;
    }
  });
});

describe('sacrifice outlets in combat (CI08-12)', () => {
  it('Grizzly Bears chump-blocks Hill Giant: sacrificed to Viscera Seer before damage', () => {
    let s = scenario(['Grizzly Bears', 'Hill Giant'], { defs: DEFS, p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Viscera Seer', 'Grizzly Bears'] } });
    s = advanceTo(s, 1, 'declareAttackers');
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Hill Giant', 'battlefield', 'p1'), defender: 'p2' }] } as never);
    for (let n = 0; n < 20 && s.pending?.kind !== 'declareBlockers'; n++) s = applyAction(s, { type: 'pass', player: s.pending!.player }).state;
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: find(s, 'Grizzly Bears', 'battlefield', 'p2'), attacker: find(s, 'Hill Giant', 'battlefield', 'p1') }] } as never);
    for (let n = 0; n < 30 && !s.result && s.turn.step === 'declareBlockers'; n++) {
      const d = s.pending!;
      if (d.player !== 'p2') { s = applyAction(s, { type: 'pass', player: d.player }).state; continue; }
      const v = viewFor(s, 'p2');
      s = applyAction(s, chooseAction(v, v.pending!, 'k')).state;
    }
    expect(s.log.some((l) => /Bob sacrifices Grizzly Bears/.test(l.text))).toBe(true);
    expect(lifeOf(s, 'p2')).toBe(20); // still blocked: no damage to Bob (CR 509.1h, 506.4)
  });
  it('Grizzly Bears blocks another Grizzly Bears (a trade): not sacrificed', () => {
    let s = scenario(['Grizzly Bears'], { defs: DEFS, p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Viscera Seer', 'Grizzly Bears'] } });
    s = advanceTo(s, 1, 'declareAttackers');
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Grizzly Bears', 'battlefield', 'p1'), defender: 'p2' }] } as never);
    for (let n = 0; n < 20 && s.pending?.kind !== 'declareBlockers'; n++) s = applyAction(s, { type: 'pass', player: s.pending!.player }).state;
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: find(s, 'Grizzly Bears', 'battlefield', 'p2'), attacker: find(s, 'Grizzly Bears', 'battlefield', 'p1') }] } as never);
    for (let n = 0; n < 30 && !s.result && s.turn.step === 'declareBlockers'; n++) {
      const d = s.pending!;
      if (d.player !== 'p2') { s = applyAction(s, { type: 'pass', player: d.player }).state; continue; }
      const v = viewFor(s, 'p2');
      s = applyAction(s, chooseAction(v, v.pending!, 'k')).state;
    }
    expect(activations(s, 'Bob')).toEqual([]);
  });
});

describe('sacrifice outlets: creatures that would live are kept (CI08-12)', () => {
  it('a 3/5 blocked by two Grizzly Bears kills only one: at most one is sacrificed', () => {
    const WALL = card({ name: 'Test Brute', mana_cost: '{4}', cmc: 4, type_line: 'Creature — Beast', power: '3', toughness: '5', oracle_text: '' } as never);
    let s = scenario(['Grizzly Bears'], { defs: [...DEFS, WALL], p1: { battlefield: ['Test Brute'] }, p2: { battlefield: ['Viscera Seer', 'Grizzly Bears', 'Grizzly Bears'] } });
    s = advanceTo(s, 1, 'declareAttackers');
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Test Brute', 'battlefield', 'p1'), defender: 'p2' }] } as never);
    for (let n = 0; n < 20 && s.pending?.kind !== 'declareBlockers'; n++) s = applyAction(s, { type: 'pass', player: s.pending!.player }).state;
    const brute = find(s, 'Test Brute', 'battlefield', 'p1');
    const bears = s.zones.battlefield.filter((id) => named(s, id) === 'Grizzly Bears');
    s = answer(s, { kind: 'declareBlockers', blocks: bears.map((b) => ({ blocker: b, attacker: brute })) } as never);
    for (let n = 0; n < 30 && !s.result && s.turn.step === 'declareBlockers'; n++) {
      const d = s.pending!;
      if (d.player !== 'p2') { s = applyAction(s, { type: 'pass', player: d.player }).state; continue; }
      const v = viewFor(s, 'p2');
      s = applyAction(s, chooseAction(v, v.pending!, 'k')).state;
    }
    expect(s.log.filter((l) => /Bob sacrifices Grizzly Bears/.test(l.text)).length).toBeLessThanOrEqual(1);
  });
  it('Bolt on Grizzly Bears that gained protection from red since: not sacrificed', () => {
    const WARD = card({ name: 'Test Ward', mana_cost: '{W}', cmc: 1, type_line: 'Instant', colors: ['W'], oracle_text: 'Target creature gains protection from red until end of turn.' } as never);
    let s = scenario(['Mountain', 'Plains', 'Lightning Bolt', 'Grizzly Bears'], { defs: [...DEFS, WARD], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { hand: ['Test Ward'], battlefield: ['Viscera Seer', 'Grizzly Bears', 'Plains'] } });
    s = castAuto(s, 'Lightning Bolt', { answers: target(s, 'Grizzly Bears', 'p2') });
    s = applyAction(s, { type: 'pass', player: 'p1' }).state;
    s = castAuto(s, 'Test Ward', { player: 'p2', answers: target(s, 'Grizzly Bears', 'p2') });
    s = applyAction(s, { type: 'pass', player: 'p2' }).state;
    s = applyAction(s, { type: 'pass', player: 'p1' }).state; // the Ward resolves; Bob has priority with the Bolt on the stack
    s = resolveAll(s, 'p2');
    expect(s.zones.battlefield.map((id) => named(s, id))).toContain('Grizzly Bears');
    expect(activations(s, 'Bob')).toEqual([]);
  });
});

describe('Walking Ballista attacking (CI24-10)', () => {
  it('two unblocked Ballistas with three counters each against 7 life: no counter is shot at the player before damage', () => {
    let s = scenario(['Grizzly Bears'], { defs: DEFS, p1: { battlefield: [{ name: 'Walking Ballista', counters: { '+1/+1': 3 } }, { name: 'Walking Ballista', counters: { '+1/+1': 3 } }] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } });
    s.players.find((p) => p.id === 'p2')!.life = 7;
    s = advanceTo(s, 1, 'declareAttackers');
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: s.zones.battlefield.filter((id) => named(s, id) === 'Walking Ballista').map((id) => ({ attacker: id, defender: 'p2' })) } as never);
    for (let n = 0; n < 80 && !s.result && s.turn.step !== 'main2' && s.turn.number === 1; n++) {
      const d = s.pending!;
      if (d.player === 'p2') { s = d.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] } as never) : applyAction(s, { type: 'pass', player: 'p2' }).state; continue; }
      const v = viewFor(s, 'p1');
      s = applyAction(s, chooseAction(v, v.pending!, 'k')).state;
    }
    const texts = s.log.map((l) => l.text);
    const damageStep = texts.indexOf('The combat damage step.');
    expect(damageStep).toBeGreaterThan(-1);
    expect(texts.slice(0, damageStep).some((t) => /activates Walking Ballista/.test(t))).toBe(false);
    expect(lifeOf(s, 'p2')).toBeLessThanOrEqual(1); // 6 combat damage; then 1 more finishes Bob
  });
  it('the same Ballistas against 6 life: lethal either way, the game is won', () => {
    let s = scenario(['Grizzly Bears'], { defs: DEFS, p1: { battlefield: [{ name: 'Walking Ballista', counters: { '+1/+1': 3 } }, { name: 'Walking Ballista', counters: { '+1/+1': 3 } }] }, p2: { battlefield: ['Grizzly Bears'] } });
    s.players.find((p) => p.id === 'p2')!.life = 6;
    s = advanceTo(s, 1, 'declareAttackers');
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: s.zones.battlefield.filter((id) => named(s, id) === 'Walking Ballista').map((id) => ({ attacker: id, defender: 'p2' })) } as never);
    for (let n = 0; n < 80 && !s.result && s.turn.number === 1; n++) {
      const d = s.pending!;
      if (d.player === 'p2') { s = d.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] } as never) : applyAction(s, { type: 'pass', player: 'p2' }).state; continue; }
      const v = viewFor(s, 'p1');
      s = applyAction(s, chooseAction(v, v.pending!, 'k')).state;
    }
    expect(lifeOf(s, 'p2')).toBeLessThanOrEqual(0);
  });
  it('a Ballista at home still shoots the 1 damage that finishes the opponent', () => {
    let s = scenario(['Grizzly Bears'], { defs: DEFS, p1: { battlefield: [{ name: 'Walking Ballista', counters: { '+1/+1': 1 } }] } });
    s.players.find((p) => p.id === 'p2')!.life = 1;
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, 'k');
    expect(a.type).toBe('activate');
  });
});

describe('the cast log at X = 0 (CI24-11)', () => {
  it('"with X = 0" for an X spell cast with no mana for X, "with X = 1" otherwise', () => {
    let s = scenario(['Mountain'], { defs: DEFS, p1: { hand: ['Stonecoil Serpent', 'Stonecoil Serpent'], battlefield: ['Mountain'] } });
    s = castAuto(s, 'Stonecoil Serpent', { answers: [{ kind: 'chooseNumber', n: 1 } as never] });
    expect(s.log.some((l) => l.text === 'Alice casts Stonecoil Serpent with X = 1.')).toBe(true);
    s = applyAction(s, { type: 'pass', player: 'p1' }).state;
    s = applyAction(s, { type: 'pass', player: 'p2' }).state;
    s = castAuto(s, 'Stonecoil Serpent');
    expect(s.log.some((l) => l.text === 'Alice casts Stonecoil Serpent with X = 0.')).toBe(true);
  });
  it('a spell without X has no X in its log line', () => {
    let s = scenario(['Mountain', 'Lightning Bolt'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never] });
    expect(s.log.some((l) => /casts Lightning Bolt targeting/.test(l.text) && !/X =/.test(l.text))).toBe(true);
  });
});
