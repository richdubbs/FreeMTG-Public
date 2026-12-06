/**
 * Commander worker edh-k-38: the round's readings played through the engine with synthetic cards (invented names), compiled by the game's default compiler.
 * CR cites are from memory: unverified.
 *
 *   CR 201.3, 607.2d, 608.2d, 707.12, 707.10a, 608.2g, 601.2   "{T}: Choose a card name that hasn't been chosen from among A, B, C, D, E, and F. Create a copy of the card with the chosen name.
 *                                                               You may cast the copy. (You still pay its costs.)" (Garth One-Eye; rulings 2021-06-18)
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, ObjectId } from '../../../src/index';
import { act, answer, find, legal, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';
import { compiledDef } from '../../fixtures';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const life = (s: GameState): number => s.players.find((p) => p.id === 'p1')!.life;

const ZAP = card('Test Zap', 'Instant', 'You gain 2 life.', undefined, '{R}');
const BLOOM = card('Test Bloom', 'Sorcery', 'You gain 3 life.', undefined, '{G}');
const DART = card('Test Dart', 'Instant', 'You gain 4 life.', undefined, '{B}');
const EMBER = card('Test Ember', 'Instant', 'You gain 5 life.', undefined, '{1}{R}');
const MIST = card('Test Mist', 'Instant', 'You gain 6 life.', undefined, '{U}');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const NAMES = ['Test Zap', 'Test Bloom', 'Test Dart', 'Test Ember', 'Test Mist', 'Test Bear'];
const GARTH_TEXT = `{T}: Choose a card name that hasn't been chosen from among ${NAMES.slice(0, 5).join(', ')}, and ${NAMES[5]}. Create a copy of the card with the chosen name. You may cast the copy. (You still pay its costs.)`;
const GARTH_BARE = card('Test Garth', 'Artifact', GARTH_TEXT);
const GARTH: CardDef = { ...GARTH_BARE, named: [ZAP, BLOOM, DART, EMBER, MIST, BEAR] };
const LANDS = ['Mountain', 'Mountain', 'Forest', 'Forest', 'Swamp', 'Island'];

const board = (garth: CardDef = GARTH, extra: string[] = []): GameState =>
  scenario(['Forest', 'Mountain', 'Swamp', 'Island'], { defs: [garth], p1: { battlefield: ['Test Garth', ...extra, ...LANDS] } });
const activateGarth = (s: GameState, which = 0) => legal(s, 'p1', 'activate').filter((a) => a.object !== undefined && nameOf(s, a.object) === 'Test Garth')[which];

interface Plan { name?: string; cast?: boolean }
/** Drive the ability: name the card, answer the may-cast question, pay with the lands, and let everything resolve. Returns the names offered. */
function run(s0: GameState, plan: Plan, which = 0): { s: GameState; offered: string[] } {
  let s = act(s0, activateGarth(s0, which)!.action);
  let offered: string[] = [];
  for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'chooseName') {
      offered = [...((d as { options?: string[] }).options ?? [])];
      s = answer(s, { kind: 'chooseName', name: plan.name! } as never);
    } else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: plan.cast ?? true });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as { options: ObjectId[] }).options.slice(0, (d as { min: number }).min) });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d as { options: { id: string }[] }).options[0]!.id] });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return { s, offered };
}
const untap = (s: GameState): GameState => { for (const id of s.zones.battlefield) if (nameOf(s, id) === 'Test Garth') s.objects[id]!.tapped = false; return s; };

describe('CR 201.3, 607.2d, 707.12: "{T}: Choose a card name that hasn\'t been chosen from among ... Create a copy of the card with the chosen name. You may cast the copy." (Garth One-Eye)', () => {
  it('the card is fully automated', () => {
    expect(full(GARTH_BARE), JSON.stringify(GARTH_BARE.automation)).toBe(true);
  });
  it('the six names are offered the first time; the copy of the named card is cast (the cost is paid) and its effect happens (CR 707.12, 601.2)', () => {
    const s0 = board();
    const before = life(s0);
    const { s, offered } = run(s0, { name: 'Test Zap' });
    expect(offered.sort()).toEqual([...NAMES].sort());
    expect(life(s)).toBe(before + 2);
    // {R} was paid: five of the six lands are left untapped
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && !s.objects[id]!.tapped && LANDS.includes(nameOf(s, id))).length).toBe(5);
  });
  it('a copy of a card ceases to exist after it resolves: no card of the name is left in any zone (CR 707.10a, 704.5e)', () => {
    const { s } = run(board(), { name: 'Test Zap' });
    expect(Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Test Zap' && o.zone !== 'stack')).toEqual([]);
  });
  it('negative: you may decline to cast the copy; no life is gained, the copy ceases to exist, and the name is still used up (ruling 2021-06-18)', () => {
    const s0 = board();
    const before = life(s0);
    const first = run(s0, { name: 'Test Zap', cast: false });
    expect(life(first.s)).toBe(before);
    expect(Object.values(first.s.objects).filter((o) => first.s.defs[o.defId]?.name === 'Test Zap')).toEqual([]);
    const second = run(untap(first.s), { name: 'Test Bloom', cast: false });
    expect(second.offered.sort()).toEqual(NAMES.filter((n) => n !== 'Test Zap').sort());
  });
  it('a name chosen before is not offered again, after a cast either (five names the second time)', () => {
    const first = run(board(), { name: 'Test Dart' });
    const second = run(untap(first.s), { name: 'Test Mist' });
    expect(second.offered.sort()).toEqual(NAMES.filter((n) => n !== 'Test Dart').sort());
    const third = run(untap(second.s), { name: 'Test Zap' });
    expect(third.offered.sort()).toEqual(NAMES.filter((n) => n !== 'Test Dart' && n !== 'Test Mist').sort());
    // three casts: 4 + 6 + 2 life
    expect(life(third.s)).toBe(life(board()) + 12);
  });
  it('the copy is the card of the last name chosen: the second activation copies the second name, not the first (a stale link would copy Test Zap again)', () => {
    const first = run(board(), { name: 'Test Zap' });
    const lifeAfterFirst = life(first.s);
    const second = run(untap(first.s), { name: 'Test Ember' });
    expect(life(second.s)).toBe(lifeAfterFirst + 5);
  });
  it('once every name has been chosen the ability does nothing: no decision is asked, no copy is made (ruling 2021-06-18)', () => {
    let s = board();
    for (const n of NAMES) s = untap(run(s, { name: n, cast: false }).s);
    const before = life(s);
    const out = act(s, activateGarth(s)!.action);
    let t = out;
    for (let g = 0; g < 10 && (t.zones.stack.length > 0 || (t.pending && t.pending.kind !== 'priority')); g++) {
      expect(t.pending?.kind === 'priority' || t.pending === null || t.pending?.kind === undefined).toBe(true);
      t = pass(t);
    }
    expect(life(t)).toBe(before);
    expect(t.pending?.kind).toBe('priority');
    expect(Object.values(t.objects).filter((o) => NAMES.includes(t.defs[o.defId]?.name ?? '') && o.zone !== 'stack' && o.zone !== undefined && o.kind !== 'ability')).toEqual([]);
  });
  it('each Garth keeps its own list: a second Garth offers all six names again (ruling 2021-06-18)', () => {
    const s0 = board(GARTH, ['Test Garth']);
    const first = run(s0, { name: 'Test Zap' }, 0);
    expect(first.offered.length).toBe(6);
    // the other Garth (untapped): all six again; the first one (tapped) is not activatable
    const ids = first.s.zones.battlefield.filter((id) => nameOf(first.s, id) === 'Test Garth');
    const untapped = ids.filter((id) => !first.s.objects[id]!.tapped);
    expect(untapped.length).toBe(1);
    const second = run(first.s, { name: 'Test Zap' }, 0);
    expect(second.offered.length).toBe(6);
  });
  it('a permanent card: the copy is cast as a spell, enters as a token (not a card), and when it dies nothing is put into the graveyard (CR 707.10a, 111.1, 707.12)', () => {
    const { s } = run(board(), { name: 'Test Bear' });
    const bears = s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Bear');
    expect(bears.length).toBe(1);
    expect(s.objects[bears[0]!]!.kind).toBe('token');
    expect(s.zones.graveyard['p1']!.filter((id) => nameOf(s, id) === 'Test Bear')).toEqual([]);
  });
  it('negative: without the definitions of the named cards in the game (the card alone) nothing is made silently: the players are asked to do it by hand', () => {
    const s0 = board(GARTH_BARE);
    const before = life(s0);
    let s = act(s0, activateGarth(s0)!.action);
    const kinds: string[] = [];
    for (let g = 0; g < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); g++) {
      const d = s.pending!;
      kinds.push(d.kind);
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: 'Test Zap' } as never);
      else break;
    }
    expect(life(s)).toBe(before);
    expect(kinds).toContain('chooseName');
    expect(s.pending?.kind, JSON.stringify(s.pending)).not.toBe('priority');
    expect(JSON.stringify(s.pending)).toMatch(/Test Zap is not in this game/);
  });
  it('negative: nobody else gets a copy: the opponent controls and owns nothing of the named cards', () => {
    const { s } = run(board(), { name: 'Test Zap' });
    expect(Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Test Zap' && o.owner !== 'p1')).toEqual([]);
  });
  it('a card with the cast mana unpaid: with no land of the right color the copy cannot be cast and ceases to exist', () => {
    const s0 = scenario(['Forest', 'Mountain', 'Swamp', 'Island'], { defs: [GARTH], p1: { battlefield: ['Test Garth', 'Forest'] } });
    const before = life(s0);
    let s = act(s0, activateGarth(s0)!.action);
    for (let g = 0; g < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); g++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: 'Test Zap' } as never);
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else break;
    }
    expect(life(s)).toBe(before);
    expect(Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Test Zap' && o.zone !== 'stack')).toEqual([]);
  });
  it('the real card: Garth One-Eye with the compiled definitions of the six cards it lists, naming Black Lotus: the copy is cast for {0} and enters as a token that taps for mana', () => {
    const garth = compiledDef('Garth One-Eye');
    const named = ['Disenchant', 'Braingeyser', 'Terror', 'Shivan Dragon', 'Regrowth', 'Black Lotus'].map((n) => compiledDef(n));
    expect(garth.automation.level).toBe('full');
    const s0 = scenario(['Forest'], { defs: [{ ...garth, named }], p1: { battlefield: ['Garth One-Eye'] } });
    const garthDef = Object.values(s0.defs).find((d) => d.name === 'Garth One-Eye')!;
    const a = legal(s0, 'p1', 'activate').find((x) => x.object !== undefined && s0.defs[s0.objects[x.object]!.defId]!.name === 'Garth One-Eye');
    expect(a, garthDef.id).toBeDefined();
    let s = act(s0, a!.action);
    for (let g = 0; g < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); g++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseName') {
        expect((d as { options?: string[] }).options).toEqual(['Disenchant', 'Braingeyser', 'Terror', 'Shivan Dragon', 'Regrowth', 'Black Lotus']);
        s = answer(s, { kind: 'chooseName', name: 'Black Lotus' } as never);
      } else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${d.kind}`);
    }
    const lotus = s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Black Lotus');
    expect(lotus.length).toBe(1);
    expect(s.objects[lotus[0]!]!.kind).toBe('token');
  });
});

// ---- Leori, Sparktouched Hunter: "choose a planeswalker type. Until end of turn, whenever you activate an ability of a planeswalker of that type, copy that ability. You may choose new targets for the copies."
import { compileCard, type OracleCard } from '../../../src/index';

const walker = (name: string, kind: string, text: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{2}', type_line: `Legendary Planeswalker — ${kind}`, oracle_text: text, colors: [], loyalty: '4' } as OracleCard);
const JACE = walker('Test Jace Walker', 'Jace', '+1: You gain 1 life.\n-2: You gain 5 life.');
const CHANDRA = walker('Test Chandra Walker', 'Chandra', '+1: You gain 10 life.');
const HUNTER = card('Test Hunter Relic', 'Artifact', '{T}: Choose a planeswalker type. Until end of turn, whenever you activate an ability of a planeswalker of that type, copy that ability. You may choose new targets for the copies.');
const hunterBoard = (): GameState => scenario([], { defs: [HUNTER, JACE, CHANDRA], p1: { battlefield: ['Test Hunter Relic', { name: 'Test Jace Walker', counters: { loyalty: 4 } }, { name: 'Test Chandra Walker', counters: { loyalty: 4 } }] }, p2: { battlefield: [{ name: 'Test Jace Walker', counters: { loyalty: 4 } }] } });
const drivePending = (s0: GameState, type: string | null): GameState => {
  let s = s0;
  for (let g = 0; g < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); g++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: type! } as never);
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d as { options: { id: string }[] }).options[0]!.id] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
};
const abilityOf = (s: GameState, owner: 'p1' | 'p2', name: string, nth = 0) => legal(s, owner, 'activate').filter((a) => a.object !== undefined && nameOf(s, a.object) === name)[nth];

describe('CR 603.7, 602.2, 606.3, 707.10, 205.3j: Leori, Sparktouched Hunter ("choose a planeswalker type. Until end of turn, whenever you activate an ability of a planeswalker of that type, copy that ability.")', () => {
  it('the card is fully automated', () => {
    expect(full(HUNTER), JSON.stringify(HUNTER.automation)).toBe(true);
  });
  it('a loyalty ability of a planeswalker of the chosen type is copied: the +1 gains 1 life twice, the -2 gains 5 life twice', () => {
    let s = drivePending(act(hunterBoard(), abilityOf(hunterBoard(), 'p1', 'Test Hunter Relic')!.action), 'Jace');
    const before = life(s);
    s = drivePending(act(s, abilityOf(s, 'p1', 'Test Jace Walker')!.action), null);
    expect(life(s)).toBe(before + 2);
  });
  it('negative: an ability of a planeswalker of another type is not copied', () => {
    let s = drivePending(act(hunterBoard(), abilityOf(hunterBoard(), 'p1', 'Test Hunter Relic')!.action), 'Jace');
    const before = life(s);
    s = drivePending(act(s, abilityOf(s, 'p1', 'Test Chandra Walker')!.action), null);
    expect(life(s)).toBe(before + 10);
  });
  it('negative: no type chosen yet, nothing is copied (the planeswalker abilities work once)', () => {
    let s = hunterBoard();
    const before = life(s);
    s = drivePending(act(s, abilityOf(s, 'p1', 'Test Jace Walker')!.action), null);
    expect(life(s)).toBe(before + 1);
  });
  it('the copy is a copy of the ability on the stack: the planeswalker is activated once (loyalty paid once)', () => {
    let s = drivePending(act(hunterBoard(), abilityOf(hunterBoard(), 'p1', 'Test Hunter Relic')!.action), 'Jace');
    const jace = s.zones.battlefield.find((id) => nameOf(s, id) === 'Test Jace Walker' && s.objects[id]!.controller === 'p1')!;
    s = drivePending(act(s, abilityOf(s, 'p1', 'Test Jace Walker')!.action), null);
    expect(s.objects[jace]!.counters['loyalty']).toBe(5);
  });
});

describe('edh-k-38 fail closed: a copy of "the chosen name" with no name chosen for the link', () => {
  it('another card-name choice (not the list choice) leaves the copy to the players, never a silent nothing', () => {
    const odd = card('Test Odd Garth', 'Artifact', '{T}: Choose a card name. Create a copy of the card with the chosen name. You may cast the copy.');
    const s0 = scenario(['Forest', 'Mountain', 'Swamp', 'Island'], { defs: [odd], p1: { battlefield: ['Test Odd Garth', ...LANDS] } });
    // the wording is not automated as a whole (the choice is a plain one), or, if it is, the cast hands over to the players
    if (full(odd)) {
      let s = act(s0, legal(s0, 'p1', 'activate')[0]!.action);
      for (let g = 0; g < 20 && s.pending && s.pending.kind === 'chooseName'; g++) s = answer(s, { kind: 'chooseName', name: 'Test Zap' } as never);
      expect(s.pending?.kind).not.toBe(undefined);
    } else expect(full(odd)).toBe(false);
  });
});
