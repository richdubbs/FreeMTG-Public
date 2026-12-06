/**
 * edh-j-379: the readings of Captain Rex Nebula played with synthetic cards (CR cites from memory, unverified).
 *   CR 205.1a, 613.1d, 613.1f, 613.4b, 202.3  "Until end of turn, target nonland permanent you control becomes a Vehicle artifact with base power and toughness each equal to its mana value, and it gains crew 2."
 *   CR 701.21a, 120.3, 603.10a                "Whenever ~ deals damage, sacrifice ~, then it deals that much damage to any target."
 *   CR 207.2d                                  a flavor word before the dash of a quoted ability has no rules meaning.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, legal } from '../../m3/scenario';
import { mpScenario, namesOn } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const pl = (id: PlayerId): TargetChoice => ({ kind: 'player', id }) as TargetChoice;
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id }) as TargetChoice;
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;

interface Script { targets?: TargetChoice[][]; }
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
const cast = (s: GameState, name: string, script: Script = {}): GameState => settle(drive(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), script), script);
const activate = (s: GameState, source: ObjectId, script: Script = {}): GameState =>
  settle(drive(act(s, legal(s, 'p1', 'activate').filter((a) => a.action.type === 'activate' && a.action.source === source)[0]!.action), script), script);

const GIZMO = card('Test Gizmo', 'Artifact', '', { cost: '{2}' });
const BEAR = card('Test Bear', 'Creature — Bear', '', { cost: '{1}{G}', pt: ['2', '2'] });
const LAND = card('Test Land', 'Land', '');
const MORPH = card('Test Morph Spell', 'Sorcery',
  'Until end of turn, target nonland permanent you control becomes a Vehicle artifact with base power and toughness each equal to its mana value, and it gains crew 2.');

describe('Vehicle artifact with base power and toughness equal to its mana value', () => {
  it('is full', () => expect(full(MORPH), JSON.stringify(MORPH.automation)).toBe(true));
  const start = () => mpScenario({ defs: [MORPH, GIZMO, BEAR, LAND], zones: { p1: { hand: ['Test Morph Spell'], battlefield: ['Test Gizmo', 'Test Bear'] } } });
  it('a creature loses its card types and subtypes and takes its mana value as power and toughness', () => {
    const s0 = start();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const s = cast(s0, 'Test Morph Spell', { targets: [[obj(bear)]] });
    const c = getChars(s, bear);
    expect(c.types).toEqual(['Artifact']);
    expect(c.subtypes).toEqual(['Vehicle']);
    expect([c.power, c.toughness]).toEqual(['2', '2']);
  });
  it('an artifact with mana value 2 becomes a 2/2 Vehicle (its own mana value, not the Bear\'s)', () => {
    const s0 = start();
    const gizmo = find(s0, 'Test Gizmo', 'battlefield', 'p1');
    const s = cast(s0, 'Test Morph Spell', { targets: [[obj(gizmo)]] });
    const c = getChars(s, gizmo);
    expect(c.subtypes).toEqual(['Vehicle']);
    expect([c.power, c.toughness]).toEqual(['2', '2']);
  });
  it('negative: a land is not a legal target (the spell cannot be cast with only a land)', () => {
    const s0 = mpScenario({ defs: [MORPH, LAND], zones: { p1: { hand: ['Test Morph Spell'], battlefield: ['Test Land'] } } });
    expect(() => act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Morph Spell', 'hand', 'p1') })).toThrow(/target/i);
  });
  it('negative: the wording with the base power taken from its power is not this reading', () => {
    const wrong = card('Test Wrong Morph', 'Sorcery', 'Until end of turn, target nonland permanent you control becomes a Vehicle artifact with base power and toughness each equal to its power, and it gains crew 2.');
    expect(JSON.stringify(wrong.faces)).not.toContain('manaValue');
  });
});

describe('Crash Land: "Whenever ~ deals damage, sacrifice ~, then it deals that much damage to any target."', () => {
  const CRASH = card('Test Crasher', 'Artifact Creature — Robot',
    '{0}: ~ deals 2 damage to target player.\nWhenever ~ deals damage, sacrifice ~, then it deals that much damage to any target.', { pt: ['1', '1'] });
  it('is full', () => expect(full(CRASH), JSON.stringify(CRASH.automation)).toBe(true));
  it('sacrifices itself, then deals the damage it just dealt to the chosen target', () => {
    const s0 = mpScenario({ defs: [CRASH], zones: { p1: { battlefield: ['Test Crasher'] } } });
    const crasher = find(s0, 'Test Crasher', 'battlefield', 'p1');
    const s = activate(s0, crasher, { targets: [[pl('p2')], [pl('p3')]] });
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(lifeOf(s, 'p3')).toBe(18);
    expect(lifeOf(s, 'p4')).toBe(20);
    expect(namesOn(s, 'p1')).not.toContain('Test Crasher');
  });
  it('negative: it is the other creature that deals the damage, not this reading', () => {
    const t = card('Test Crash Other', 'Creature — Robot', 'Whenever ~ deals damage, sacrifice a creature, then it deals that much damage to any target.', { pt: ['1', '1'] });
    expect(full(t)).toBe(false);
  });
});

describe('CR 207.2d: a flavor word before the dash of a quoted ability', () => {
  it('Captain Rex Nebula is full', () => {
    const rex = card('Test Rex', 'Legendary Creature — Human Soldier',
      'At the beginning of combat on your turn, choose target nonland permanent you control. Until end of turn, it becomes a Vehicle artifact with base power and toughness each equal to its mana value, and it gains crew 2 and "Crash Land — Whenever this Vehicle deals damage, roll a six-sided die. If the result is equal to this Vehicle\'s mana value, sacrifice this Vehicle, then it deals that much damage to any target."', { pt: ['3', '3'] });
    expect(full(rex), JSON.stringify(rex.automation)).toBe(true);
  });
  it('negative: rules text before the dash is not a label', () => {
    const t = card('Test Text Label', 'Sorcery', 'Target creature gains "Draw a card -- Whenever this creature deals damage, you gain 1 life." until end of turn.');
    expect(full(t)).toBe(false);
  });
});
