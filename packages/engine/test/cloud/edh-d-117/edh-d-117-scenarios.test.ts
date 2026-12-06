/**
 * edh-d-117 (Commander group D, own round 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * the cards' wordings, design 6.10), in four-player games. CR cites from memory (unverified).
 *
 *   CR 702.128a, 702.129a, 602.2   "Whenever you activate an eternalize or embalm ability, draw a card."
 *   CR 701.21a, 608.2d, 120.3      "Target player sacrifices an artifact and a land of their choice. ~ deals 2 damage to that player."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; keywords?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: opts.keywords ?? [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const handOf = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;

function settle(s0: GameState, objects: ((ids: ObjectId[], s: GameState, who: PlayerId) => ObjectId[])[] = [], asked: string[] = []): GameState {
  let s = s0;
  for (let guard = 0; guard < 200; guard++) {
    const p = s.pending;
    if (!p) break;
    if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
    asked.push(`${p.kind}:${p.player}`);
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects') { const pick = objects.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s, p.player) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}

// ---- Vizier of the Anointed -------------------------------------------------------------------------------------------------------------------------------------

const VIZIER = card('Test Anointer', 'Creature — Human Cleric', 'Whenever you activate an eternalize or embalm ability, draw a card.', { pt: ['2', '4'] });
const MUMMY = card('Test Mummy', 'Creature — Jackal', 'Embalm {1}', { pt: ['1', '1'], keywords: ['Embalm'] });
const ETERNAL = card('Test Eternal', 'Creature — Naga', 'Eternalize {1}', { pt: ['1', '1'], keywords: ['Eternalize'] });
const TINKER = card('Test Tinker', 'Creature — Human Artificer', '{1}: You gain 1 life.', { pt: ['1', '1'] });

describe('CR 702.128a, 702.129a, 602.2: "Whenever you activate an eternalize or embalm ability, draw a card."', () => {
  const defs = [VIZIER, MUMMY, ETERNAL, TINKER];
  const setup = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Anointer', 'Test Tinker', 'Plains', 'Plains', 'Plains'], graveyard: ['Test Mummy', 'Test Eternal'] } } });
  const activate = (s0: GameState, name: string, zone: 'graveyard' | 'battlefield'): GameState => {
    const obj = zone === 'graveyard' ? s0.zones.graveyard['p1']!.find((id) => nameOf(s0, id) === name)! : on(s0, name, 'p1')[0]!;
    const a = legalActions(s0, 'p1').find((x) => x.kind === 'activate' && x.object === obj);
    expect(a, `${name} has an ability to activate`).toBeDefined();
    return settle(act(s0, a!.action));
  };
  it('is automated', () => expect(full(VIZIER)).toBe(true));
  it('an embalm ability and an eternalize ability each draw you a card', () => {
    const s0 = setup();
    const s1 = activate(s0, 'Test Mummy', 'graveyard');
    expect(handOf(s1, 'p1')).toBe(handOf(s0, 'p1') + 1);
    const s2 = activate(s1, 'Test Eternal', 'graveyard');
    expect(handOf(s2, 'p1')).toBe(handOf(s0, 'p1') + 2);
  });
  it('any other activated ability draws nothing (the negative case)', () => {
    const s0 = setup();
    const s1 = activate(s0, 'Test Tinker', 'battlefield');
    expect(handOf(s1, 'p1')).toBe(handOf(s0, 'p1'));
  });
});

// ---- Structural Collapse ----------------------------------------------------------------------------------------------------------------------------------------

const COLLAPSE = card('Test Collapse', 'Sorcery', 'Target player sacrifices an artifact and a land of their choice. ~ deals 2 damage to that player.');
const RELIC = card('Test Relic', 'Artifact', '');
const BAUBLE = card('Test Bauble', 'Artifact', '');

describe('CR 701.21a, 608.2d, 120.3: "Target player sacrifices an artifact and a land of their choice. ~ deals 2 damage to that player."', () => {
  const defs = [COLLAPSE, RELIC, BAUBLE];
  const play = (zones: string[], asked: string[] = []): GameState => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Collapse'] }, p3: { battlefield: zones } } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Collapse', 'hand', 'p1') });
    if (s.pending?.kind !== 'chooseTargets') throw new Error(`expected the target choice, got ${s.pending?.kind}`);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p3' }] as never });
    return settle(s, [(ids, st, who) => { expect(who).toBe('p3'); return ids.filter((id) => nameOf(st, id) === 'Test Bauble'); }], asked);
  };
  const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
  it('is automated', () => expect(full(COLLAPSE)).toBe(true));
  it('the player chooses which artifact (it keeps the Relic) and sacrifices a land, then is dealt 2 damage', () => {
    const asked: string[] = [];
    const s = play(['Test Relic', 'Test Bauble', 'Plains'], asked);
    expect(on(s, 'Test Bauble', 'p3')).toHaveLength(0);
    expect(on(s, 'Test Relic', 'p3')).toHaveLength(1);
    expect(on(s, 'Plains', 'p3')).toHaveLength(0);
    expect(life(s, 'p3')).toBe(18);
    expect(asked.filter((a) => a.startsWith('chooseObjects'))).toEqual(['chooseObjects:p3']); // the one land is no choice
  });
  it('with no artifact and no land (the negative case): nothing is sacrificed and the damage is still dealt', () => {
    const s = play([]);
    expect(life(s, 'p3')).toBe(18);
  });
});

// ---- Thirsting Axe ----------------------------------------------------------------------------------------------------------------------------------------------

const AXE = card('Test Axe', 'Artifact — Equipment', "Equipped creature gets +4/+0.\nAt the beginning of your end step, if equipped creature didn't deal combat damage to a creature this turn, sacrifice it.\nEquip {2}", { keywords: ['Equip'] });
const OGRE = card('Test Ogre', 'Creature — Ogre', '', { pt: ['3', '3'] });
const WALL = card('Test Wall', 'Creature — Wall', '', { pt: ['0', '9'] });

describe('CR 120.1, 510.2, 603.4, 301.5: "At the beginning of your end step, if equipped creature didn\'t deal combat damage to a creature this turn, sacrifice it."', () => {
  const defs = [AXE, OGRE, WALL];
  /** p1 equips the Ogre, then attacks p2 with it or not; p2 blocks with the Wall or not; then everyone passes to p2's turn. */
  const turn = (attack: boolean, block: boolean): GameState => {
    const s0 = mpScenario({ players: 3, defs, zones: { p1: { battlefield: ['Test Axe', 'Test Ogre', 'Plains', 'Plains'] }, p2: { battlefield: ['Test Wall'] } } });
    const axe = on(s0, 'Test Axe', 'p1')[0]!;
    const ogre = on(s0, 'Test Ogre', 'p1')[0]!;
    const a = legalActions(s0, 'p1').find((x) => x.kind === 'activate' && x.object === axe);
    expect(a).toBeDefined();
    let s = act(s0, a!.action);
    for (let guard = 0; guard < 400; guard++) {
      const p = s.pending;
      if (!p || s.turn.number > 1) break;
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: ogre }] as never });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: attack ? [{ attacker: ogre, defender: 'p2' }] : [] });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: block && p.player === 'p2' ? [{ blocker: on(s, 'Test Wall', 'p2')[0]!, attacker: ogre }] : [] });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
      else s = pass(s);
    }
    expect(s.turn.number).toBe(2);
    return s;
  };
  it('is automated', () => expect(full(AXE)).toBe(true));
  it('the equipped creature dealt combat damage to a creature (it was blocked): it is kept', () => {
    const s = turn(true, true);
    expect(on(s, 'Test Ogre', 'p1')).toHaveLength(1);
  });
  it('it attacked and was not blocked (combat damage to a player only, the negative case): the CREATURE is sacrificed, the Axe stays', () => {
    const s = turn(true, false);
    expect(on(s, 'Test Ogre', 'p1')).toHaveLength(0);
    expect(on(s, 'Test Axe', 'p1')).toHaveLength(1);
    expect(s.players.find((x) => x.id === 'p2')!.life).toBe(13);
  });
  it('it did not attack: the creature is sacrificed', () => {
    const s = turn(false, false);
    expect(on(s, 'Test Ogre', 'p1')).toHaveLength(0);
    expect(on(s, 'Test Axe', 'p1')).toHaveLength(1);
  });
});

// ---- Green Dragon -----------------------------------------------------------------------------------------------------------------------------------------------

const DRAGON = card('Test Breath Dragon', 'Creature — Dragon', 'When ~ enters, until end of turn, whenever a creature an opponent controls is dealt damage, destroy it.', { pt: ['4', '4'] });
const SPARK = card('Test Spark', 'Instant', '~ deals 1 damage to target creature.');
const GIANT = card('Test Giant', 'Creature — Giant', '', { pt: ['5', '5'] });

describe('CR 603.7c, 608.2c, 120.3: "When ~ enters, until end of turn, whenever a creature an opponent controls is dealt damage, destroy it."', () => {
  const defs = [DRAGON, SPARK, GIANT];
  const castAt = (s0: GameState, name: string, target?: ObjectId): GameState => {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target! }] as never });
    return settle(s);
  };
  const setup = (hand: string[]): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand, battlefield: ['Test Giant'] }, p3: { battlefield: ['Test Giant'] } } });
  it('is automated', () => expect(full(DRAGON)).toBe(true));
  it('after it entered, an opponent\'s creature dealt 1 damage is destroyed (the damaged creature, not the Dragon); your own creature dealt damage is not', () => {
    let s = castAt(setup(['Test Breath Dragon', 'Test Spark', 'Test Spark']), 'Test Breath Dragon');
    s = castAt(s, 'Test Spark', on(s, 'Test Giant', 'p3')[0]!);
    expect(on(s, 'Test Giant', 'p3')).toHaveLength(0);
    expect(on(s, 'Test Breath Dragon', 'p1')).toHaveLength(1);
    s = castAt(s, 'Test Spark', on(s, 'Test Giant', 'p1')[0]!);
    expect(on(s, 'Test Giant', 'p1')).toHaveLength(1);
  });
  it('without the Dragon having entered this turn (the negative case): 1 damage destroys nothing', () => {
    const s0 = setup(['Test Spark']);
    const s = castAt(s0, 'Test Spark', on(s0, 'Test Giant', 'p3')[0]!);
    expect(on(s, 'Test Giant', 'p3')).toHaveLength(1);
  });
});
