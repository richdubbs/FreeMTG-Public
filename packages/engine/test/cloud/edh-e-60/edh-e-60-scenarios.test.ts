/**
 * edh-e-60 (Commander group E, rest 2/3): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and wordings,
 * design 6.10). CR numbers were checked against the Comprehensive Rules of 2026-09-25 where the session could fetch them; the rest are listed in the round record as unverified.
 *
 *   CR 611.2c, 613.4c, 613.1f, 205.3m   "Creatures of the creature type of your choice get +2/+2 and gain trample until end of turn."
 *   CR 601.2h, 608.2c, 611.2c           "Creatures your opponents control lose flying ... if {G} was spent to cast this spell, and creatures you control gain flying ... if {U} was spent ..."
 *   CR 611.3a, 613.4b, 500.1            "During your turn, ~'s power and toughness are each equal to ... During turns other than yours, ~'s power and toughness are each 2."
 *   CR 611.2c, 613.4c, 205.3m           "Zombies you control get +2/+1 until end of turn. Other creatures you control get +1/+1 until end of turn."
 *   CR 118.12, 120.3, 608.2c            "~ deals 4 damage to any target unless that permanent's controller or that player pays {2}. If they do, ~ deals 2 damage to the permanent or player."
 *   CR 608.2d, 611.2c, 702.1            "Choose flying, first strike, trample, or haste. ~ gains that ability until your next upkeep."
 *   CR 611.2a, 613.4c, 608.2c           "Target creature an opponent controls gets -2/-2 until end of turn if that opponent controls no other creatures."
 *   CR 611.3a, 613.4c, 613.1f           "~ gets +0/+2 as long as you control a Plains, has flying as long as you control an Island, ..."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer, castAuto, find, findAll, legal, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { getChars, hasKeyword } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as Parameters<typeof compileCard>[0]);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id); return `${c.power}/${c.toughness}`; };
const kw = (s: GameState, id: ObjectId, k: string): boolean => hasKeyword(getChars(s, id), k);

interface Script { targets?: string[][]; yes?: boolean[]; options?: string[]; values?: string[]; pay?: boolean[] }
/** Answer every decision until the stack is empty and a player has priority again; the answers come from the script, in order. */
function run(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  const targets = [...(sc.targets ?? [])];
  const yes = [...(sc.yes ?? [])];
  const values = [...(sc.values ?? [])];
  for (let guard = 0; guard < 200; guard++) {
    const p = s.pending;
    if (p === undefined || p === null) break;
    if (p.kind === 'priority') {
      if (s.zones.stack.length === 0) break;
      s = pass(s);
    } else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (targets.shift() ?? []).map((id) => ({ kind: id.startsWith('p') && id.length === 2 ? 'player' : 'object', id })) } as DecisionAnswer);
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: yes.shift() ?? false });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i: { id: string }) => i.id) } as DecisionAnswer);
    else if (p.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: values.shift() ?? '' });
    else if (p.kind === 'chooseOption') { const want = values.shift() ?? ''; const o = (p as unknown as { options: { id: string; label?: string }[] }).options.find((x) => x.id === want || x.label === want); s = answer(s, { kind: 'chooseOption', ids: o ? [o.id] : [] }); }
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}

const GOBLIN = card('Test Goblin', 'Creature — Goblin Warrior', '', { pt: ['2', '2'] });
const GOBLIN_B = card('Test Goblin B', 'Creature — Goblin', '', { pt: ['2', '2'] });
const ELF = card('Test Elf', 'Creature — Elf', '', { pt: ['2', '2'] });
const ZOMBIE = card('Test Zombie', 'Creature — Zombie', '', { pt: ['2', '2'] });
const FLYER = card('Test Flyer', 'Creature — Bird', 'Flying', { pt: ['1', '1'] });
const FOREST = card('Test Forest', 'Basic Land — Forest', '');
const ISLAND = card('Test Island', 'Basic Land — Island', '');
const SWAMP = card('Test Swamp', 'Basic Land — Swamp', '');
const PLAINS = card('Test Plains', 'Basic Land — Plains', '');
const MOUNTAIN = card('Test Mountain', 'Basic Land — Mountain', '');

// ---- creatures of the creature type of your choice ---------------------------------------------------------------------------------------------------------------
const RALLY = card('Test Rally', 'Sorcery', 'Creatures of the creature type of your choice get +2/+2 and gain trample until end of turn.');
describe('CR 611.2c, 613.4c, 205.3m: "Creatures of the creature type of your choice get +2/+2 and gain trample until end of turn."', () => {
  it('is automated', () => expect(full(RALLY)).toBe(true));
  it('every creature of the type chosen, whoever controls it, gets the bonus and trample; a creature of another type does not (the negative case)', () => {
    const s0 = mpScenario({ players: 3, defs: [RALLY, GOBLIN, GOBLIN_B, ELF], zones: { p1: { hand: ['Test Rally'], battlefield: ['Test Goblin', 'Test Elf'] }, p2: { battlefield: ['Test Goblin B'] } } });
    const s = run(castAuto(s0, 'Test Rally'), { values: ['Goblin'] });
    const id = (n: string, o: PlayerId): ObjectId => find(s, n, 'battlefield', o);
    expect([pt(s, id('Test Goblin', 'p1')), pt(s, id('Test Goblin B', 'p2')), pt(s, id('Test Elf', 'p1'))]).toEqual(['4/4', '4/4', '2/2']);
    expect([kw(s, id('Test Goblin', 'p1'), 'trample'), kw(s, id('Test Goblin B', 'p2'), 'trample'), kw(s, id('Test Elf', 'p1'), 'trample')]).toEqual([true, true, false]);
  });
});

// ---- Invert the Skies --------------------------------------------------------------------------------------------------------------------------------------------
const INVERT = card('Test Invert', 'Sorcery', 'Creatures your opponents control lose flying until end of turn if {G} was spent to cast this spell, and creatures you control gain flying until end of turn if {U} was spent to cast this spell.', { cost: '{G}{U}' });
const INVERT_G = card('Test Invert G', 'Sorcery', 'Creatures your opponents control lose flying until end of turn if {G} was spent to cast this spell, and creatures you control gain flying until end of turn if {U} was spent to cast this spell.', { cost: '{1}' });
describe('CR 601.2h, 608.2c, 611.2c: "... lose flying ... if {G} was spent to cast this spell, and ... gain flying ... if {U} was spent to cast this spell."', () => {
  it('is automated', () => expect([full(INVERT), full(INVERT_G)]).toEqual([true, true]));
  const world = (spell: string, lands: string[]): GameState => mpScenario({ players: 3, defs: [INVERT, INVERT_G, FLYER, ELF, FOREST, ISLAND], zones: { p1: { hand: [spell], battlefield: ['Test Elf', ...lands] }, p2: { battlefield: ['Test Flyer'] } } });
  it('green and blue spent: the opponents\' creatures lose flying and yours gain it', () => {
    const s = run(castAuto(world('Test Invert', ['Test Forest', 'Test Island']), 'Test Invert'));
    expect(kw(s, find(s, 'Test Flyer', 'battlefield', 'p2'), 'flying')).toBe(false);
    expect(kw(s, find(s, 'Test Elf', 'battlefield', 'p1'), 'flying')).toBe(true);
  });
  it('only green spent: the opponents\' creatures lose flying and yours gain nothing (the negative case)', () => {
    const s = run(castAuto(world('Test Invert G', ['Test Forest']), 'Test Invert G'));
    expect(kw(s, find(s, 'Test Flyer', 'battlefield', 'p2'), 'flying')).toBe(false);
    expect(kw(s, find(s, 'Test Elf', 'battlefield', 'p1'), 'flying')).toBe(false);
  });
  it('only blue spent: the opponents keep flying and yours gain it (the negative case)', () => {
    const s = run(castAuto(world('Test Invert G', ['Test Island']), 'Test Invert G'));
    expect(kw(s, find(s, 'Test Flyer', 'battlefield', 'p2'), 'flying')).toBe(true);
    expect(kw(s, find(s, 'Test Elf', 'battlefield', 'p1'), 'flying')).toBe(true);
  });
});

// ---- In Oketra's Name ------------------------------------------------------------------------------------------------------------------------------------------
const OKETRA = card('Test Name', 'Instant', 'Zombies you control get +2/+1 until end of turn. Other creatures you control get +1/+1 until end of turn.');
describe('CR 611.2c, 613.4c, 205.3m: "Zombies you control get +2/+1 until end of turn. Other creatures you control get +1/+1 until end of turn."', () => {
  it('is automated', () => expect(full(OKETRA)).toBe(true));
  it('your Zombies get +2/+1, your other creatures +1/+1; an opponent\'s creatures, Zombies included, get nothing (the negative case)', () => {
    const s0 = mpScenario({ players: 3, defs: [OKETRA, ZOMBIE, ELF], zones: { p1: { hand: ['Test Name'], battlefield: ['Test Zombie', 'Test Elf'] }, p2: { battlefield: ['Test Zombie', 'Test Elf'] } } });
    const s = run(castAuto(s0, 'Test Name'));
    expect([pt(s, find(s, 'Test Zombie', 'battlefield', 'p1')), pt(s, find(s, 'Test Elf', 'battlefield', 'p1')), pt(s, find(s, 'Test Zombie', 'battlefield', 'p2')), pt(s, find(s, 'Test Elf', 'battlefield', 'p2'))]).toEqual(['4/3', '3/3', '2/2', '2/2']);
  });
});

// ---- Skulking Killer -------------------------------------------------------------------------------------------------------------------------------------------
const KILLER = card('Test Killer', 'Instant', 'Target creature an opponent controls gets -2/-2 until end of turn if that opponent controls no other creatures.');
describe('CR 611.2a, 613.4c, 608.2c: "Target creature an opponent controls gets -2/-2 until end of turn if that opponent controls no other creatures."', () => {
  it('is automated', () => expect(full(KILLER)).toBe(true));
  it('the lone creature of that opponent shrinks (and dies); one with company does not (the negative case)', () => {
    const s0 = mpScenario({ players: 3, defs: [KILLER, ELF, GOBLIN], zones: { p1: { hand: ['Test Killer', 'Test Killer'] }, p2: { battlefield: ['Test Elf'] }, p3: { battlefield: ['Test Elf', 'Test Goblin'] } } });
    const elf2 = find(s0, 'Test Elf', 'battlefield', 'p2');
    const elf3 = find(s0, 'Test Elf', 'battlefield', 'p3');
    const s1 = run(castAuto(s0, 'Test Killer'), { targets: [[elf2]] });
    expect(s1.objects[elf2]?.zone === 'battlefield').toBe(false);
    const s2 = run(castAuto(s1, 'Test Killer'), { targets: [[elf3]] });
    expect(pt(s2, elf3)).toBe('2/2');
  });
});

// ---- Rhystic Lightning ----------------------------------------------------------------------------------------------------------------------------------------------
const RHYSTIC = card('Test Rhystic', 'Instant', 'Test Rhystic deals 4 damage to any target unless that permanent\'s controller or that player pays {2}. If they do, Test Rhystic deals 2 damage to the permanent or player.');
describe('CR 118.12, 120.3, 608.2c: "~ deals 4 damage to any target unless that permanent\'s controller or that player pays {2}. If they do, ~ deals 2 damage to the permanent or player."', () => {
  it('is automated', () => expect(full(RHYSTIC)).toBe(true));
  const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['5', '5'] });
  const world = (): GameState => mpScenario({ players: 3, defs: [RHYSTIC, BEAR, FOREST], zones: { p1: { hand: ['Test Rhystic'] }, p2: { battlefield: ['Test Bear', 'Test Forest', 'Test Forest'] } } });
  const damageOf = (s: GameState, id: ObjectId): number => s.objects[id]!.damage;
  it('the controller of the target creature declines: it is dealt 4 damage; pays: 2 damage and the mana is spent', () => {
    const s0 = world();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const declined = run(castAuto(s0, 'Test Rhystic'), { targets: [[bear]], yes: [false] });
    expect(damageOf(declined, bear)).toBe(4);
    const paid = run(castAuto(s0, 'Test Rhystic'), { targets: [[bear]], yes: [true] });
    expect(damageOf(paid, bear)).toBe(2);
    expect(paid.objects[find(paid, 'Test Forest', 'battlefield', 'p2')]!.tapped || findAll(paid, 'Test Forest', 'battlefield', 'p2').some((f) => paid.objects[f]!.tapped)).toBe(true);
  });
  it('a player target pays it themselves: 2 life when they pay, 4 when they do not (the player is the payer, not the controller of the spell)', () => {
    const s0 = mpScenario({ players: 3, defs: [RHYSTIC, FOREST], zones: { p1: { hand: ['Test Rhystic'] }, p2: { battlefield: ['Test Forest', 'Test Forest'] } } });
    const life0 = s0.players.find((p) => p.id === 'p2')!.life;
    const declined = run(castAuto(s0, 'Test Rhystic'), { targets: [['p2']], yes: [false] });
    expect(declined.players.find((p) => p.id === 'p2')!.life).toBe(life0 - 4);
    const paid = run(castAuto(s0, 'Test Rhystic'), { targets: [['p2']], yes: [true] });
    expect(paid.players.find((p) => p.id === 'p2')!.life).toBe(life0 - 2);
  });
});

// ---- Gabriel Angelfire -----------------------------------------------------------------------------------------------------------------------------------------
const GABRIEL = card('Test Gabriel', 'Creature — Angel', '{0}: Choose flying, first strike, trample, or haste. Test Gabriel gains that ability until your next upkeep.', { pt: ['4', '4'] });
describe('CR 608.2d, 611.2c, 702.1: "Choose flying, first strike, trample, or haste. ~ gains that ability until your next upkeep."', () => {
  it('is automated', () => expect(full(GABRIEL)).toBe(true));
  it.each(['flying', 'first strike', 'trample', 'haste'])('the keyword chosen (%s) is gained and no other (the negative case)', (word) => {
    const s0 = mpScenario({ players: 3, defs: [GABRIEL], zones: { p1: { battlefield: ['Test Gabriel'] } } });
    const g = find(s0, 'Test Gabriel', 'battlefield', 'p1');
    const a = legal(s0, 'p1', 'activate').find((x) => x.object === g)!;
    const s = run(act(s0, a.action), { values: [word] });
    for (const k of ['flying', 'first strike', 'trample', 'haste']) expect(kw(s, g, k), `${word} chosen: ${k}`).toBe(k === word);
  });
});

describe('CR 611.2, 608.2d: Gabriel\'s ability lasts through the other players\' turns and ends as its controller\'s next upkeep begins', () => {
  it('still gained during an opponent\'s turn, gone in the controller\'s next upkeep (the negative case)', () => {
    const s0 = mpScenario({ players: 3, defs: [GABRIEL], zones: { p1: { battlefield: ['Test Gabriel'] } } });
    const g = find(s0, 'Test Gabriel', 'battlefield', 'p1');
    let s = run(act(s0, legal(s0, 'p1', 'activate').find((x) => x.object === g)!.action), { values: ['flying'] });
    let sawOpponentTurn = false;
    for (let guard = 0; guard < 600 && !(s.turn.number > 1 && s.turn.activePlayer === 'p1' && s.turn.step === 'upkeep'); guard++) {
      if (s.turn.activePlayer !== 'p1' && s.objects[g]?.zone === 'battlefield') { sawOpponentTurn = true; expect(kw(s, g, 'flying')).toBe(true); }
      const p = s.pending;
      s = p?.kind === 'priority' ? pass(s) : p?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : p?.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : run(s);
    }
    expect(sawOpponentTurn).toBe(true);
    expect(s.turn.step).toBe('upkeep');
    expect(kw(s, g, 'flying')).toBe(false);
  });
});

// ---- Angry Mob -------------------------------------------------------------------------------------------------------------------------------------------------
const MOB = card('Test Mob', 'Creature — Human', 'During your turn, Test Mob\'s power and toughness are each equal to 2 plus the number of Swamps your opponents control.\nDuring turns other than yours, Test Mob\'s power and toughness are each 2.', { pt: ['2', '2'] });
describe('CR 611.3a, 613.4b, 500.1: Angry Mob\'s two turn-dependent power and toughness statics', () => {
  it('is automated', () => expect(full(MOB)).toBe(true));
  const world = (): GameState => mpScenario({ players: 3, defs: [MOB, SWAMP, FOREST], zones: { p1: { battlefield: ['Test Mob', 'Test Swamp'] }, p2: { battlefield: ['Test Swamp', 'Test Swamp', 'Test Forest'] }, p3: { battlefield: ['Test Swamp'] } } });
  it('during your turn it is 2 plus the Swamps your opponents control (not yours, not their other lands)', () => {
    const s = world();
    expect(s.turn.activePlayer).toBe('p1');
    expect(pt(s, find(s, 'Test Mob', 'battlefield', 'p1'))).toBe('5/5');
  });
  it('during another player\'s turn it is 2/2, however many Swamps there are', () => {
    const s = world();
    s.turn.activePlayer = 'p2' as PlayerId;
    expect(pt(s, find(s, 'Test Mob', 'battlefield', 'p1'))).toBe('2/2');
  });
});

// ---- Tek -------------------------------------------------------------------------------------------------------------------------------------------------------
const TEK = card('Test Tek', 'Artifact Creature — Dragon', 'Test Tek gets +0/+2 as long as you control a Plains, has flying as long as you control an Island, gets +2/+0 as long as you control a Swamp, has first strike as long as you control a Mountain, and has trample as long as you control a Forest.', { pt: ['0', '2'] });
describe('CR 611.3a, 613.4c, 613.1f: Tek\'s five conditional statics', () => {
  it('is automated', () => expect(full(TEK)).toBe(true));
  it('each land type you control gives exactly its own bonus', () => {
    const lands: [string, string, string | null][] = [['Test Plains', '0/4', null], ['Test Island', '0/2', 'flying'], ['Test Swamp', '2/2', null], ['Test Mountain', '0/2', 'first strike'], ['Test Forest', '0/2', 'trample']];
    for (const [land, want, keyword] of lands) {
      const s = mpScenario({ players: 3, defs: [TEK, PLAINS, ISLAND, SWAMP, MOUNTAIN, FOREST], zones: { p1: { battlefield: ['Test Tek', land] } } });
      const tek = find(s, 'Test Tek', 'battlefield', 'p1');
      expect(pt(s, tek), land).toBe(want);
      for (const k of ['flying', 'first strike', 'trample']) expect(kw(s, tek, k), `${land}: ${k}`).toBe(k === keyword);
    }
  });
  it('lands an opponent controls give nothing, and with no land it is the printed 0/2 (the negative cases)', () => {
    const s = mpScenario({ players: 3, defs: [TEK, PLAINS, ISLAND], zones: { p1: { battlefield: ['Test Tek'] }, p2: { battlefield: ['Test Plains', 'Test Island'] } } });
    const tek = find(s, 'Test Tek', 'battlefield', 'p1');
    expect(pt(s, tek)).toBe('0/2');
    expect(kw(s, tek, 'flying')).toBe(false);
  });
  it('all five together: 2/4 with flying, first strike and trample', () => {
    const s = mpScenario({ players: 3, defs: [TEK, PLAINS, ISLAND, SWAMP, MOUNTAIN, FOREST], zones: { p1: { battlefield: ['Test Tek', 'Test Plains', 'Test Island', 'Test Swamp', 'Test Mountain', 'Test Forest'] } } });
    const tek = find(s, 'Test Tek', 'battlefield', 'p1');
    expect(pt(s, tek)).toBe('2/4');
    expect(['flying', 'first strike', 'trample'].map((k) => kw(s, tek, k))).toEqual([true, true, true]);
  });
});
