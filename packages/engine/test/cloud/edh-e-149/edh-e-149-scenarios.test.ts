/**
 * edh-e-149 (Commander group E, top-30,000 leftovers): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names and wordings, design 6.10). Each test is named after the rule it checks, with its negative case. CR cites from memory; the Comprehensive
 * Rules of 2026-09-25 text was fetched and grepped for them: see the round's record.
 *
 *   CR 701.20a, 201.2, 608.2c, 401.2   "Target player chooses a card name, then reveals the top card of their library. If that card has the chosen name, ..." (Petra Sphinx)
 *   CR 701.20a, 701.24a, 401.4         "Choose a card name. Target player reveals cards ... until a card with that name is revealed. ..." (Tunnel Vision)
 *   CR 105.1, 400.7, 608.2h            "the number of colors that creature was" (Bound // Determined)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
const noManual = (d: CardDef): boolean => !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

/** Answer the decisions that come up until priority. `name`: the card name chosen; `player`: the player targeted; `objects`: the cards chosen when asked. */
function drive(s0: GameState, o: { name?: string; player?: PlayerId; objects?: (options: string[], max: number) => string[] } = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending as unknown as { kind: string; options?: unknown[]; min?: number; max?: number };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') {
      const d = p as unknown as { players: PlayerId[]; objects: ObjectId[]; min: number; max: number };
      if (d.objects.length > 0) s = answer(s, { kind: 'chooseTargets', targets: d.objects.slice(0, d.max).map((id) => ({ kind: 'object', id })) });
      else s = answer(s, { kind: 'chooseTargets', targets: d.min === 0 ? [] : [{ kind: 'player', id: o.player ?? d.players[0]! }] });
    } else if (p.kind === 'chooseObjects') {
      const options = p.options as string[];
      s = answer(s, { kind: 'chooseObjects', ids: o.objects ? o.objects(options, p.max ?? 1) : options.slice(0, p.min ?? 1) });
    } else if (p.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: o.name ?? '' });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: (p as unknown as { items: { id: ObjectId }[] }).items.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind} ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Parameters<typeof drive>[1] = {}): GameState {
  let s = drive(s0, o);
  for (let i = 0; i < 30 && s.zones.stack.length > 0; i++) s = drive(pass(s), o);
  return s;
}
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const names = (s: GameState, zone: 'hand' | 'graveyard' | 'library', p: PlayerId): string[] => (s.zones[zone][p] ?? []).map((id) => s.objects[id]!.defId);

// ---- Petra Sphinx ---------------------------------------------------------------------------------------------------------------------------------

const GUESS = card('Test Guess Orb', 'Artifact', '{0}, {T}: Target player chooses a card name, then reveals the top card of their library. If that card has the chosen name, that player puts it into their hand. If it doesn\'t, the player puts it into their graveyard.');
const GIZMO = (n: string): CardDef => card(n, 'Artifact', '');

describe('CR 701.20a, 201.2, 401.2, 608.2c (Petra Sphinx): the target player names a card, reveals the top card of their library; a right guess puts it into their hand, a wrong one into their graveyard', () => {
  it('is fully automated', () => { expect(noManual(GUESS) && GUESS.automation.level === 'full').toBe(true); });
  const run = (def: CardDef, name: string, library: string[] | null) => {
    const s0 = scenario([], { seed: 'e149-guess', defs: [def, GIZMO('Test Gizmo A'), GIZMO('Test Gizmo B')], p1: { battlefield: [{ name: def.name, since: -1 }] }, p2: { library: library ?? [] } });
    if (library === null) s0.zones.library.p2 = []; // (the scenario pads every library with Plains)
    const src = find(s0, def.name, 'battlefield', 'p1');
    return { s0, s: resolveAll(act(s0, { type: 'activate', player: 'p1', source: src, ability: 'p:0:0' } as never), { name, player: 'p2' }) };
  };
  it('naming the top card puts it into the target player\'s hand; naming another card puts it into their graveyard', () => {
    const hit = run(GUESS, 'Test Gizmo A', ['Test Gizmo A', 'Test Gizmo B', 'Plains']);
    expect(names(hit.s, 'hand', 'p2')).toContain('Test Gizmo A');
    expect(names(hit.s, 'graveyard', 'p2')).not.toContain('Test Gizmo A');
    const miss = run(GUESS, 'Test Gizmo B', ['Test Gizmo A', 'Test Gizmo B', 'Plains']);
    expect(names(miss.s, 'graveyard', 'p2')).toContain('Test Gizmo A');
    expect(names(miss.s, 'hand', 'p2')).not.toContain('Test Gizmo A');
  });
  it('an empty library: the name is still chosen and nothing further happens (ruling 2004-10-04)', () => {
    const r = run(GUESS, 'Test Gizmo A', null);
    expect(names(r.s, 'graveyard', 'p2')).toEqual([]);
    expect(names(r.s, 'hand', 'p2').length).toBe(names(r.s0, 'hand', 'p2').length);
  });
});

// ---- Tunnel Vision ---------------------------------------------------------------------------------------------------------------------------------------------------

const VISION = card('Test Seek Orb', 'Artifact', '{0}, {T}: Choose a card name. Target player reveals cards from the top of their library until a card with that name is revealed. If it is, that player puts the rest of the revealed cards into their graveyard and puts the card with the chosen name on top of their library. Otherwise, the player shuffles.');
describe('CR 701.20a, 401.4, 701.24a (Tunnel Vision): reveal until the named card; the rest go to the graveyard and the named card goes on top; otherwise the library is shuffled', () => {
  it('is fully automated', () => { expect(noManual(VISION) && VISION.automation.level === 'full').toBe(true); });
  const run = (name: string, library: string[]) => {
    const s0 = scenario([], { seed: 'e149-vision', defs: [VISION, GIZMO('Test Gizmo A'), GIZMO('Test Gizmo B'), GIZMO('Test Gizmo C')], p1: { battlefield: [{ name: 'Test Seek Orb', since: -1 }] }, p2: { library } });
    const src = find(s0, 'Test Seek Orb', 'battlefield', 'p1');
    return { s0, s: resolveAll(act(s0, { type: 'activate', player: 'p1', source: src, ability: 'p:0:0' } as never), { name, player: 'p2' }) };
  };
  it('the cards above the named card go to the graveyard and the named card is on top of the library, the rest untouched', () => {
    const r = run('Test Gizmo C', ['Test Gizmo A', 'Test Gizmo B', 'Test Gizmo C', 'Plains', 'Plains']);
    expect(names(r.s, 'graveyard', 'p2').sort()).toEqual(['Test Gizmo A', 'Test Gizmo B']);
    expect(names(r.s, 'library', 'p2').slice(0, 3)).toEqual(['Test Gizmo C', 'Plains', 'Plains']);
    expect(names(r.s, 'library', 'p2').length).toBe(names(r.s0, 'library', 'p2').length - 2);
  });
  it('a name that is not in the library: nothing goes to the graveyard and the library is shuffled (ruling 2005-10-01)', () => {
    const lib = ['Test Gizmo A', 'Test Gizmo B', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'];
    const shuffled = new Set<string>();
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const s0 = scenario([], { seed: `e149-vision-${seed}`, defs: [VISION, GIZMO('Test Gizmo A'), GIZMO('Test Gizmo B'), GIZMO('Test Gizmo C')], p1: { battlefield: [{ name: 'Test Seek Orb', since: -1 }] }, p2: { library: lib } });
      const src = find(s0, 'Test Seek Orb', 'battlefield', 'p1');
      const s = resolveAll(act(s0, { type: 'activate', player: 'p1', source: src, ability: 'p:0:0' } as never), { name: 'Test Gizmo C', player: 'p2' });
      expect(names(s, 'graveyard', 'p2')).toEqual([]);
      expect([...names(s, 'library', 'p2')].sort()).toEqual([...names(s0, 'library', 'p2')].sort());
      shuffled.add(names(s, 'library', 'p2').join(','));
    }
    expect(shuffled.size).toBeGreaterThan(1);
  });
});

// ---- Bound // Determined ---------------------------------------------------------------------------------------------------------------------------------------------

const BOUND = card('Test Bound Rite', 'Sorcery', 'Sacrifice a creature. Return up to X cards from your graveyard to your hand, where X is the number of colors that creature was.');
const BEAST = (n: string, colors: string[]): CardDef => card(n, 'Creature — Beast', '', { pt: ['1', '1'], colors });
describe('CR 105.1, 400.7, 608.2h (Bound): up to as many cards as the sacrificed creature had colors return to your hand', () => {
  it('is fully automated', () => { expect(noManual(BOUND) && BOUND.automation.level === 'full').toBe(true); });
  const run = (colors: string[]) => {
    const s0 = scenario([], {
      seed: 'e149-bound',
      defs: [BOUND, BEAST('Test Gold Beast', colors), GIZMO('Test Gizmo A'), GIZMO('Test Gizmo B'), GIZMO('Test Gizmo C')],
      p1: { hand: ['Test Bound Rite'], battlefield: [{ name: 'Test Gold Beast', since: -1 }], graveyard: ['Test Gizmo A', 'Test Gizmo B', 'Test Gizmo C'] },
    });
    const cast = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bound Rite', 'hand', 'p1') } as never);
    return { s0, s: resolveAll(cast, { objects: (options, max) => options.slice(0, max) }) };
  };
  it('a two-color creature returns up to two cards; a colorless one returns none; the sacrificed creature may be one of them', () => {
    const two = run(['W', 'U']);
    expect(names(two.s, 'hand', 'p1').filter((n) => n.startsWith('Test Gizmo')).length).toBe(2);
    const none = run([]);
    expect(names(none.s, 'hand', 'p1').filter((n) => n.startsWith('Test Gizmo')).length).toBe(0);
    const one = run(['G']);
    expect(names(one.s, 'hand', 'p1').filter((n) => n.startsWith('Test Gizmo') || n === 'Test Gold Beast').length).toBe(1);
  });
});
