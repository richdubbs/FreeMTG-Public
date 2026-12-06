/**
 * edh-b-37 (Commander group B, round 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10). Scryfall rulings read 2026-11-10 are named at each test; CR cites checked against the 2026-09-25 text.
 *
 *   CR 602.5b                        "Activate no more times each turn than the number of snow Swamps you control." (Withering Wisps)
 *   CR 701.8a, 105.2, 608.2h         "Destroy two target nonblack creatures unless either one is a color the other isn't. They can't be regenerated." (Dead Ringers)
 *   CR 118.3, 205.3m, 702.73a        "Tap two untapped creatures you control that share a creature type: Exile enchanted creature." (Weight of Conscience)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; colors?: string[]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [...(/^Enchant /.test(text) ? ['Enchant'] : []), ...(/^Soulbond/.test(text) ? ['Soulbond'] : [])], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who?: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => who === undefined || s.objects[id]!.controller === who);
const dbg = (s: GameState): string => JSON.stringify(s.pending).slice(0, 700);

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '4'] });

/** Answer every decision that is not a priority with `how` (costs are paid automatically, an order is kept) until a priority decision or the end of the answers. */
function settle(s0: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState {
  let s = s0;
  for (let i = 0; i < 40 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    if (d.kind === 'order') { s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) }); continue; }
    const a = how(d, s);
    if (a === null) throw new Error(`unexpected decision: ${dbg(s)}`);
    s = answer(s, a);
  }
  return s;
}
/** Everyone passes until the stack is empty; decisions on the way are answered with `how`. */
function resolveAll(s0: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null = () => null): GameState {
  let s = settle(s0, how);
  for (let i = 0; i < 60 && s.zones.stack.length > 0 && !s.result; i++) s = settle(pass(s), how);
  return s;
}
const target = (kind: 'object' | 'player', id: string): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind, id }] } as DecisionAnswer);
const cast = (s: GameState, name: string, player: PlayerId, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState =>
  settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), how);

// ---- Withering Wisps --------------------------------------------------------------------------------------------------------------------------------------------------

const WISPS = card('Test Wisps', 'Enchantment', '{0}: This enchantment deals 1 damage to each creature and each player. Activate no more times each turn than the number of snow Swamps you control.');
const SNOW_SWAMP = card('Test Snow Swamp', 'Basic Snow Land — Swamp', '');

describe('CR 602.5b: "Activate no more times each turn than the number of snow Swamps you control."', () => {
  const start = (snow: number): GameState => mpScenario({ players: 3, defs: [WISPS, SNOW_SWAMP, BEAR], cards: ['Swamp'], zones: { p1: { battlefield: ['Test Wisps', 'Swamp', ...Array.from({ length: snow }, () => 'Test Snow Swamp')] }, p2: { battlefield: ['Test Snow Swamp', 'Test Snow Swamp', 'Test Snow Swamp', 'Test Bear'] } } });
  const tryActivate = (s: GameState): GameState | null => { try { return resolveAll(act(s, { type: 'activate', player: 'p1', source: on(s, 'Test Wisps', 'p1')[0]!, ability: 'p:0:0' })); } catch { return null; } };
  it('is automated: a limit each turn that is a count of permanents', () => {
    expect(full(WISPS)).toBe(true);
    expect(JSON.stringify(WISPS.faces[0]!.abilities[0])).toContain('"limit":{"per":"turn","max":0,"maxCount":{"supertypes":["Snow"],"subtypes":["Swamp"],"controller":"you"}}');
  });
  it('two snow Swamps: the ability is activated twice (2 damage to each player); a third activation is refused', () => {
    let s = tryActivate(start(2))!;
    s = tryActivate(s)!;
    expect(lifeOf(s, 'p1')).toBe(18);
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(tryActivate(s)).toBe(null);
  });
  it('the negative case: no snow Swamp of yours (a plain Swamp, and an opponent\'s snow Swamps): it cannot be activated at all', () => {
    expect(tryActivate(start(0))).toBe(null);
  });
  it('Scryfall ruling 2008-10-01: the count is checked at each activation; the limit is per turn: in the next turn it can be activated again', () => {
    let s = tryActivate(start(1))!;
    expect(tryActivate(s)).toBe(null);
    for (let i = 0; i < 400 && s.turn.number === 1; i++) {
      const d = s.pending;
      if (!d) break;
      s = d.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : d.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : d.kind === 'priority' ? pass(s) : settle(s, () => null);
    }
    expect(s.turn.number).toBe(2);
    for (let i = 0; i < 6 && s.pending?.player !== 'p1'; i++) s = pass(s);
    expect(tryActivate(s)).not.toBe(null);
  });
});

// ---- Weight of Conscience ---------------------------------------------------------------------------------------------------------------------------------------------

const WEIGHT = card('Test Weight', 'Enchantment — Aura', "Enchant creature\nEnchanted creature can't attack.\nTap two untapped creatures you control that share a creature type: Exile enchanted creature.");
const ELF = card('Test Elf', 'Creature — Elf Druid', '', { pt: ['1', '1'] });
const DRUID = card('Test Druid', 'Creature — Human Druid', '', { pt: ['1', '1'] });
const GOB = card('Test Gob', 'Creature — Goblin', '', { pt: ['1', '1'] });
const SHIFTER = compileCard({ name: 'Test Shifter', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Shapeshifter', oracle_text: 'Changeling', colors: [], keywords: ['Changeling'], power: '1', toughness: '1' } as unknown as OracleCard);

describe('CR 118.3, 205.3m, 702.73a: "Tap two untapped creatures you control that share a creature type: Exile enchanted creature."', () => {
  const start = (mine: string[]): GameState => mpScenario({
    players: 3, defs: [WEIGHT, ELF, DRUID, GOB, SHIFTER, BEAR], zones: { p1: { battlefield: ['Test Weight', ...mine] }, p2: { battlefield: ['Test Bear', 'Test Elf', 'Test Elf'] } },
    setup: (s) => { s.objects[find(s, 'Test Weight', 'battlefield')]!.attachedTo = find(s, 'Test Bear', 'battlefield', 'p2'); },
  });
  /** p1 activates the Aura's ability and taps `picks` (by name) when asked; null when the activation is refused. */
  const activate = (s0: GameState, picks?: string[]): GameState | null => {
    try {
      return resolveAll(act(s0, { type: 'activate', player: 'p1', source: on(s0, 'Test Weight', 'p1')[0]!, ability: 'p:0:2' }), (d, s) => {
        if (d.kind !== 'chooseObjects') return null;
        const want = picks === undefined ? d.options.slice(0, d.min) : picks.map((n) => d.options.find((id) => s.objects[id]!.defId === n)!).filter((x) => x !== undefined);
        return { kind: 'chooseObjects', ids: want } as DecisionAnswer;
      });
    } catch { return null; }
  };
  const tapped = (s: GameState, name: string): boolean => on(s, name, 'p1').some((id) => s.objects[id]!.tapped);
  it('is automated: the cost taps two creatures you control that share a creature type', () => {
    expect(full(WEIGHT)).toBe(true);
    expect(JSON.stringify(WEIGHT.faces[0]!.abilities)).toContain('{"kind":"tapUntapped","filter":{"types":["Creature"],"controller":"you"},"count":2,"shareCreatureType":true}');
  });
  it('an Elf Druid and a Human Druid share a type: both are tapped (creatures that came under your control this turn can be, ruling 2008-04-01) and the enchanted creature is exiled', () => {
    const s = activate(start(['Test Elf', 'Test Druid']))!;
    expect(s).not.toBe(null);
    expect(tapped(s, 'Test Elf') && tapped(s, 'Test Druid')).toBe(true);
    expect(on(s, 'Test Bear', 'p2').length).toBe(0);
    expect(findAll(s, 'Test Bear', 'exile').length).toBe(1);
  });
  it('the negative cases: an Elf and a Goblin share no type; one creature alone; an opponent\'s two Elves do not count', () => {
    expect(activate(start(['Test Elf', 'Test Gob']))).toBe(null);
    expect(activate(start(['Test Elf']))).toBe(null);
  });
  it('CR 702.73a: a creature with every creature type shares one with a Goblin', () => {
    const s = activate(start(['Test Shifter', 'Test Gob']))!;
    expect(s).not.toBe(null);
    expect(on(s, 'Test Bear', 'p2').length).toBe(0);
  });
  it('with an Elf Druid, a Human Druid and a Goblin only the two Druids can pay: they are tapped with no choice offered, the Goblin is not', () => {
    const s = activate(start(['Test Elf', 'Test Druid', 'Test Gob']), [])!;
    expect(s).not.toBe(null);
    expect(tapped(s, 'Test Elf') && tapped(s, 'Test Druid')).toBe(true);
    expect(tapped(s, 'Test Gob')).toBe(false);
  });
  it('with two Druids and two Goblins the player chooses: a pair that shares no type (an Elf Druid with a Goblin) is refused; the two Goblins are accepted', () => {
    const mine = ['Test Elf', 'Test Druid', 'Test Gob', 'Test Gob'];
    expect(activate(start(mine), ['Test Elf', 'Test Gob'])).toBe(null);
    const s0 = start(mine);
    const s = resolveAll(act(s0, { type: 'activate', player: 'p1', source: on(s0, 'Test Weight', 'p1')[0]!, ability: 'p:0:2' }), (d, t) => (d.kind === 'chooseObjects' ? ({ kind: 'chooseObjects', ids: d.options.filter((id) => t.objects[id]!.defId === 'Test Gob') } as DecisionAnswer) : null));
    expect(on(s, 'Test Gob', 'p1').every((id) => s.objects[id]!.tapped)).toBe(true);
    expect(tapped(s, 'Test Elf')).toBe(false);
    expect(on(s, 'Test Bear', 'p2').length).toBe(0);
  });
});

// ---- Dead Ringers -----------------------------------------------------------------------------------------------------------------------------------------------------

const RINGERS = card('Test Ringers', 'Sorcery', "Destroy two target nonblack creatures unless either one is a color the other isn't. They can't be regenerated.", { colors: ['B'] });
const GREEN_A = card('Test Green', 'Creature — Elf', '', { pt: ['1', '1'], colors: ['G'] });
const GREEN_B = card('Test Verdant', 'Creature — Elf', '', { pt: ['2', '2'], colors: ['G'] });
const RED = card('Test Red', 'Creature — Goblin', '', { pt: ['1', '1'], colors: ['R'] });
const GOLD = card('Test Gold', 'Creature — Elf', '', { pt: ['1', '1'], colors: ['G', 'W'] });
const BLACK = card('Test Black', 'Creature — Zombie', '', { pt: ['1', '1'], colors: ['B'] });
const GREY_A = card('Test Grey', 'Artifact Creature — Golem', '', { pt: ['1', '1'] });
const GREY_B = card('Test Ashen', 'Artifact Creature — Golem', '', { pt: ['2', '2'] });

describe('CR 701.8a, 105.2, 608.2h: "Destroy two target nonblack creatures unless either one is a color the other isn\'t. They can\'t be regenerated."', () => {
  const start = (): GameState => mpScenario({ players: 3, defs: [RINGERS, GREEN_A, GREEN_B, RED, GOLD, BLACK, GREY_A, GREY_B], zones: { p1: { hand: ['Test Ringers'] }, p2: { battlefield: ['Test Green', 'Test Verdant', 'Test Red', 'Test Gold', 'Test Black', 'Test Grey', 'Test Ashen'] } } });
  const at = (s: GameState, n: string): ObjectId => on(s, n, 'p2')[0]!;
  const play = (a: string, b: string): GameState => {
    const s0 = start();
    return resolveAll(cast(s0, 'Test Ringers', 'p1', (d) => (d.kind === 'chooseTargets' ? ({ kind: 'chooseTargets', targets: [{ kind: 'object', id: at(s0, a) }, { kind: 'object', id: at(s0, b) }] } as DecisionAnswer) : null)));
  };
  it('is automated: the two targets are destroyed only if they have exactly the same colors', () => {
    expect(full(RINGERS)).toBe(true);
    expect(JSON.stringify(RINGERS.faces[0]!.abilities[0])).toContain('"steps":[{"op":"if","cond":{"cond":"share","what":"allColors","of":{"ref":"target","id":"t0"},"count":2},"then":[{"op":"destroy","what":{"ref":"target","id":"t0"},"regeneration":"cant"}]}]');
  });
  it('two green creatures: both are destroyed', () => {
    const s = play('Test Green', 'Test Verdant');
    expect(on(s, 'Test Green', 'p2').length + on(s, 'Test Verdant', 'p2').length).toBe(0);
  });
  it('Scryfall ruling 2004-10-04: two colorless creatures are the same too: both are destroyed', () => {
    const s = play('Test Grey', 'Test Ashen');
    expect(on(s, 'Test Grey', 'p2').length + on(s, 'Test Ashen', 'p2').length).toBe(0);
  });
  it('the negative cases: a green and a red creature; a green and a green-white creature; a green and a colorless creature: nothing is destroyed', () => {
    for (const [a, b] of [['Test Green', 'Test Red'], ['Test Green', 'Test Gold'], ['Test Green', 'Test Grey']] as const) {
      const s = play(a, b);
      expect(on(s, a, 'p2').length + on(s, b, 'p2').length, `${a} + ${b}`).toBe(2);
    }
  });
  it('the negative case: a black creature is no legal target', () => {
    const s0 = start();
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Ringers', 'hand', 'p1') });
    if (s.pending?.kind !== 'chooseTargets') throw new Error(dbg(s));
    expect(s.pending.objects).not.toContain(at(s0, 'Test Black'));
    expect(s.pending.objects).toContain(at(s0, 'Test Red'));
  });
});
