/**
 * edh-d-116 (Commander group D, own round 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * the cards' wordings, design 6.10). Scryfall: no rulings for Wall of Dust or Aspect of Wolf. CR cites from memory (unverified).
 *
 *   CR 508.1, 611.2a, 500.1     "Whenever ~ blocks a creature, that creature can't attack during its controller's next turn."
 *   CR 613.4c, 107.3, 303.4a    "Enchanted creature gets +X/+Y, where X is half the number of Forests you control, rounded down, and Y is half the number of Forests you control, rounded up."
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [...(/^Enchant /.test(text) ? ['Enchant'] : []), ...(/^Defender/.test(text) ? ['Defender'] : [])], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);

/** Everyone passes (no attackers, no blockers, no optional effects) until the declare attackers decision of `turn` is asked. */
function toDeclaration(s0: GameState, turn: number): GameState {
  let s = s0;
  for (let guard = 0; guard < 800; guard++) {
    const d = s.pending;
    if (d?.kind === 'declareAttackers' && s.turn.number === turn) return s;
    if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (d?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
    else if (d?.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
    else s = pass(s);
  }
  throw new Error(`could not reach the attackers of turn ${turn}`);
}
const attackOk = (s: GameState, attacker: ObjectId, defender: PlayerId): boolean => {
  const d = s.pending;
  if (!d || d.kind !== 'declareAttackers') throw new Error(`no declaration pending: ${d?.kind}`);
  return applyAction(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [{ attacker, defender }] } }).error === undefined;
};

// ---- Wall of Dust -----------------------------------------------------------------------------------------------------------------------------------------------

const WALL = card('Test Dust Wall', 'Creature — Wall', "Defender\nWhenever ~ blocks a creature, that creature can't attack during its controller's next turn.", { pt: ['1', '4'] });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const OGRE = card('Test Ogre', 'Creature — Ogre', '', { pt: ['3', '3'] });

describe('CR 508.1, 611.2a, 500.1: "Whenever ~ blocks a creature, that creature can\'t attack during its controller\'s next turn."', () => {
  const defs = [WALL, BEAR, OGRE];
  /** p2 attacks p1 with the Bear on turn 2 and p1 blocks it with the Wall; the state after that combat's block was declared and the trigger resolved. */
  const blocked = (): GameState => {
    const s0 = mpScenario({ players: 3, defs, zones: { p1: { battlefield: ['Test Dust Wall'] }, p2: { battlefield: ['Test Bear', 'Test Ogre'] } } });
    let s = toDeclaration(s0, 2);
    const bear = on(s, 'Test Bear', 'p2')[0]!;
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bear, defender: 'p1' }] });
    for (let guard = 0; guard < 40 && s.pending?.kind !== 'declareBlockers'; guard++) s = pass(s);
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: on(s, 'Test Dust Wall', 'p1')[0]!, attacker: bear }] });
    return s;
  };
  it('is automated', () => expect(full(WALL)).toBe(true));
  it('the blocked creature cannot attack during its controller\'s NEXT turn; another creature of that player can (the negative case)', () => {
    const s = toDeclaration(blocked(), 5);
    expect(s.turn.number).toBe(5);
    expect(attackOk(s, on(s, 'Test Bear', 'p2')[0]!, 'p1')).toBe(false);
    expect(attackOk(s, on(s, 'Test Ogre', 'p2')[0]!, 'p1')).toBe(true);
  });
  it('the turn after that it can attack again: the restriction lasts through that one turn only', () => {
    const s = toDeclaration(blocked(), 8);
    expect(attackOk(s, on(s, 'Test Bear', 'p2')[0]!, 'p1')).toBe(true);
  });
});

// ---- Aspect of Wolf ---------------------------------------------------------------------------------------------------------------------------------------------

const ASPECT = card('Test Aspect', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +X/+Y, where X is half the number of Forests you control, rounded down, and Y is half the number of Forests you control, rounded up.');

describe('CR 613.4c, 107.3, 303.4a: "Enchanted creature gets +X/+Y, where X is half the number of Forests you control, rounded down, and Y is half ..., rounded up."', () => {
  const play = (forests: number): GameState => {
    const s0 = mpScenario({ players: 3, defs: [ASPECT, BEAR], cards: ['Forest'], zones: { p1: { hand: ['Test Aspect'], battlefield: ['Test Bear', ...(Array(forests).fill('Forest') as string[])] }, p2: { battlefield: ['Forest', 'Forest', 'Forest', 'Forest'] } } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Aspect', 'hand', 'p1') });
    for (let guard = 0; guard < 40 && s.pending && s.pending.kind !== 'priority'; guard++) {
      const p = s.pending;
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: on(s0, 'Test Bear', 'p1')[0]! }] as never });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 40; guard++) s = pass(s);
    return s;
  };
  const pt = (s: GameState): [number, number] => { const c = getChars(s, on(s, 'Test Bear', 'p1')[0]!); return [Number(c.power), Number(c.toughness)]; };
  it('is automated', () => expect(full(ASPECT)).toBe(true));
  it('three Forests of yours: +1/+2 (half rounded down, half rounded up); an opponent\'s Forests count nothing', () => expect(pt(play(3))).toEqual([3, 4]));
  it('four Forests: +2/+2', () => expect(pt(play(4))).toEqual([4, 4]));
  it('no Forest (the negative case): +0/+0', () => expect(pt(play(0))).toEqual([2, 2]));
});
