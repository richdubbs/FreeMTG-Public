/**
 * edh-e-122 scenarios.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, findAll, life, pass, scenario } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}', loyalty?: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}), ...(loyalty ? { loyalty } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';

interface Picks { targets?: TargetChoice[][]; x?: number }
/** Answer the decisions in front of us until a player has priority: each target decision takes the next list of `targets`. */
function settle(s0: GameState, p: Picks = {}): GameState {
  let s = s0;
  const queue = [...(p.targets ?? [])];
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 30; guard++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.x ?? 0 });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: queue.shift() ?? [] });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
    else break;
  }
  return s;
}
function resolveAll(s0: GameState, p: Picks = {}): GameState {
  let s = settle(s0, p);
  for (let guard = 0; s.zones.stack.length > 0 && guard < 30; guard++) s = settle(pass(s), p);
  return s;
}
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
/** Pass priority until the top object of the stack has resolved (both players pass, CR 608.1); answers the decisions that follow with `p`. */
function resolveTop(s0: GameState, p: Picks = {}): GameState {
  const top = s0.zones.stack.at(-1);
  let s = s0;
  for (let guard = 0; top !== undefined && s.zones.stack.includes(top) && guard < 10; guard++) s = settle(pass(s), p);
  return s;
}
function cast(s: GameState, name: string, p: Picks = {}, player = 'p1'): GameState {
  return settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), p);
}
const tokensOf = (s: GameState, player: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === player);
const tokenNames = (s: GameState, player: string): string[] => tokensOf(s, player).map((id) => getChars(s, id)!.name).sort();


/**
 * edh-e-122 (group E): "When it deals excess damage this way, destroy target artifact ... with mana value less than or equal to that amount of excess damage."
 * (Unleash the Inferno): a reflexive trigger that waits for the excess of the damage right before (CR 603.12, 120.10), its target chosen as the trigger goes on the stack
 * (CR 603.12a) among the artifacts whose mana value is at most that excess (CR 120.4a: damage beyond lethal damage). Synthetic cards, invented wordings (design 6.10).
 *
 *   CR 120.4a, 120.10   excess damage; CR 603.12, 603.12a   the reflexive trigger and its target
 */
const INFERNO = card('Test Inferno', 'Instant', 'This spell deals 5 damage to target creature. When it deals excess damage this way, destroy target artifact an opponent controls with mana value less than or equal to that amount of excess damage.');
const BEAR = card('Test Bear', 'Creature \u2014 Bear', '', ['2', '2']);
const WURM = card('Test Wurm', 'Creature \u2014 Wurm', '', ['6', '6']);
const TRINKET = card('Test Trinket', 'Artifact', '', undefined, '{2}');
const IDOL = card('Test Idol', 'Artifact', '', undefined, '{3}');
const RELIC = card('Test Relic', 'Artifact', '', undefined, '{4}');
const TENDRIL = card('Test Tendril', 'Sorcery', 'Target creature you control deals damage equal to its power to target creature or planeswalker you don\'t control. When the permanent you don\'t control dies this turn, you gain 2 life.');
const WOLF = card('Test Wolf', 'Creature \u2014 Wolf', '', ['3', '3']);
const REINC = card('Test Reincarnate', 'Instant', 'Choose target creature. When that creature dies this turn, return a creature card from its owner\'s graveyard to the battlefield under the control of that creature\'s owner.');
const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
const DEFS = [INFERNO, BEAR, WURM, TRINKET, IDOL, RELIC, TENDRIL, WOLF, REINC, SMITE];

describe('the synthetic card is automated', () => {
  it('plays fully', () => { expect(full(INFERNO), JSON.stringify(INFERNO.automation)).toBe(true); });
});

describe('CR 603.12, 120.10: the reflexive trigger of excess damage', () => {
  const board = (p2: string[]): GameState => scenario(['Mountain'], { p1: { hand: ['Test Inferno'] }, p2: { battlefield: p2 }, defs: DEFS });
  /** Cast it on `victim`; the reflexive trigger's target (chosen as it goes on the stack, CR 603.12a) is `artifact`, when one is offered. */
  const run = (p2: string[], victim: string, artifact?: string): GameState => {
    const s0 = board(p2);
    const s1 = cast(s0, 'Test Inferno', { targets: [[obj(find(s0, victim, 'battlefield', 'p2'))]] });
    return resolveAll(s1, { targets: artifact === undefined ? [] : [[obj(find(s0, artifact, 'battlefield', 'p2'))]] });
  };
  it('5 damage to a 2/2 is 3 excess: an artifact of mana value 3 is destroyed', () => {
    const s = run(['Test Bear', 'Test Idol'], 'Test Bear', 'Test Idol');
    expect(s.zones.graveyard['p2']!.map((id) => s.objects[id]!.defId).sort()).toEqual(['Test Bear', 'Test Idol']);
  });
  it('an artifact of mana value 2 (below the excess) is destroyed too', () => {
    const s = run(['Test Bear', 'Test Trinket'], 'Test Bear', 'Test Trinket');
    expect(s.zones.graveyard['p2']!.map((id) => s.objects[id]!.defId)).toContain('Test Trinket');
  });
  it('an artifact of mana value 4 (above the excess of 3) is not offered as a target and stays', () => {
    const s = run(['Test Bear', 'Test Relic'], 'Test Bear');
    expect(s.pending?.kind === 'chooseTargets').toBe(false);
    expect(s.zones.battlefield).toContain(find(s, 'Test Relic', 'battlefield', 'p2'));
  });
  it('no excess damage (5 to a 6/6): the trigger never happens, the artifact stays', () => {
    const s = run(['Test Wurm', 'Test Trinket'], 'Test Wurm');
    expect(s.zones.battlefield).toContain(find(s, 'Test Trinket', 'battlefield', 'p2'));
    expect(s.zones.graveyard['p2']!.map((id) => s.objects[id]!.defId)).toEqual([]);
  });
});

describe('fail closed: "it deals excess damage this way" needs the ability\'s own damage right before', () => {
  it('a fight, a damage step of another source, or no damage step at all stays manual', () => {
    for (const text of [
      'Target creature you control fights target creature an opponent controls. When it deals excess damage this way, draw a card.',
      'Target creature you control deals damage equal to its power to target creature you don\'t control. When it deals excess damage this way, draw a card.',
      'Target creature gets +2/+2 until end of turn. When it deals excess damage this way, draw a card.',
    ]) expect(full(card('Test Probe', 'Instant', text)), text).toBe(false);
  });
  it('the amount reading "that amount of excess damage" needs the excess of the damage before it', () => {
    expect(full(card('Test Probe', 'Instant', 'Draw a card. When it deals excess damage this way, destroy target artifact an opponent controls with mana value less than or equal to that amount of excess damage.'))).toBe(false);
  });
});

describe('CR 603.7, 700.4: "When the permanent you don\'t control dies this turn" (Devouring Tendrils) is the second target', () => {
  const play = (victim: string): GameState => {
    const s0 = scenario(['Mountain'], { p1: { hand: ['Test Tendril'], battlefield: ['Test Wolf'] }, p2: { battlefield: [victim] }, defs: DEFS });
    return resolveAll(cast(s0, 'Test Tendril', { targets: [[obj(find(s0, 'Test Wolf', 'battlefield', 'p1'))], [obj(find(s0, victim, 'battlefield', 'p2'))]] }));
  };
  it('the permanent you do not control dies to the damage: you gain 2 life (the damage dealer is not that permanent)', () => {
    const s = play('Test Bear');
    expect(life(s, 'p1')).toBe(22);
    expect(s.zones.graveyard['p2']!.map((id) => s.objects[id]!.defId)).toEqual(['Test Bear']);
  });
  it('it survives (3 damage to a 6/6): no life gained', () => {
    const s = play('Test Wurm');
    expect(life(s, 'p1')).toBe(20);
  });
  it('the template reads the second target, not the creature you control', () => {
    expect(full(TENDRIL)).toBe(true);
    expect(JSON.stringify(TENDRIL)).toContain('"subject":{"is":{"ref":"target","id":"t1"}}');
  });
});

describe('CR 603.7, 110.2, 400.7: Reincarnation: the dead creature\'s OWNER gets a creature card back from their graveyard', () => {
  const setup = (): GameState => scenario(['Mountain'], { p1: { hand: ['Test Reincarnate', 'Test Smite'] }, p2: { battlefield: ['Test Bear'], graveyard: ['Test Wolf'] }, defs: DEFS });
  it('the controller of the spell chooses; the card enters under the control of the dead creature\'s owner', () => {
    const s0 = setup();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    let s = resolveAll(cast(s0, 'Test Reincarnate', { targets: [[obj(bear)]] }));
    s = resolveAll(cast(s, 'Test Smite', { targets: [[obj(bear)]] }));
    const wolf = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Wolf');
    expect(wolf).toBeDefined();
    expect(s.objects[wolf!]!.controller).toBe('p2');
    expect(s.zones.graveyard['p2']!.map((id) => s.objects[id]!.defId)).toEqual(['Test Bear']);
  });
  it('the chosen creature does not die this turn: nothing returns', () => {
    const s0 = setup();
    const s = resolveAll(cast(s0, 'Test Reincarnate', { targets: [[obj(find(s0, 'Test Bear', 'battlefield', 'p2'))]] }));
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Wolf')).toBe(false);
  });
  it('the template reads the owner of the dying creature (CR 400.7), not "its controller"', () => {
    expect(full(REINC)).toBe(true);
    expect(JSON.stringify(REINC)).toContain('"controller":{"ref":"ownerOf"');
  });
});
