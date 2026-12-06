/**
 * Replacement worker of group B/D, round edh-j-734: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default
 * compiler. Each test names the rule it checks, with its negative case. CR cites from memory: unverified.
 *
 *   CR 205.3i, 608.2d  "Choose a land of each basic land type, then destroy those lands." (Sundering Titan)
 *   CR 701.21a, 305.2  "each player chooses five lands they control and sacrifices the rest. Players can't play lands as long as ten or more lands are on the battlefield." (Limited Resources)
 *   CR 608.2d          "That opponent may repeat this process as many times as they choose." (Trade Secrets)
 *   CR 702.16a         "protection from spells that are one or more colors" (Emrakul, the Aeons Torn)
 *   CR 701.8a, 701.23a "for each opponent, destroy target noncreature permanent that player controls. Search ... up to X Forest cards, where X is the number of permanents destroyed this way" (Sylvan Primordial)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, legalActions, type Action, type CardDef, type GameState, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[]; loyalty?: string } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}), ...(o.loyalty ? { loyalty: o.loyalty } : {}),
  } as OracleCard);
}
const noManual = (d: CardDef): boolean => !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;

/** Answer the decisions that come up until priority (pay automatically, pick the first option, say yes unless `yes` is false). */
function drive(s0: GameState, o: { yes?: boolean } = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending as unknown as { kind: string; options?: { id: string }[]; min?: number; max?: number; objects?: string[]; players?: PlayerId[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (p as unknown as { options: string[] }).options.slice(0, p.max ?? 1) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: (p.options ?? []).slice(0, p.min ?? 1).map((x) => x.id) });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (p.objects ?? []).length > 0 ? [{ kind: 'object', id: p.objects![0]! }] : [{ kind: 'player', id: p.players![0]! }] });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind} ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Parameters<typeof drive>[1] = {}): GameState {
  let s = drive(s0, o);
  for (let i = 0; i < 30 && s.zones.stack.length > 0; i++) s = drive(pass(s), o);
  return s;
}
const castAction = (s: GameState, name: string, player: PlayerId = 'p1'): Action | undefined =>
  legalActions(s, player).find((a) => a.kind === 'cast' && a.object !== undefined && s.defs[s.objects[a.object]!.defId]!.name === name)?.action;
const names = (s: GameState, zone: 'battlefield' | 'graveyard' | 'hand' | 'exile', p: PlayerId): string[] =>
  (zone === 'battlefield' || zone === 'exile' ? s.zones[zone].filter((id) => s.objects[id]!.controller === p) : s.zones[zone][p]!).map((id) => s.objects[id]!.defId);

// ---- Sundering Titan ------------------------------------------------------------------------------------------------------------------------------------------
const TITAN = card('Test Titan', 'Artifact Creature — Golem', 'When this creature enters or leaves the battlefield, choose a land of each basic land type, then destroy those lands.', { pt: ['8', '10'] });
const land = (name: string, type: string): CardDef => card(name, `Land — ${type}`, '');
const LANDS = [land('Test Plains', 'Plains'), land('Test Island', 'Island'), land('Test Swamp', 'Swamp'), land('Test Mountain', 'Mountain'), land('Test Forest', 'Forest'), land('Test Bog Isle', 'Island Swamp'), land('Test Waste', 'Desert')];
describe('CR 205.3i, 608.2d: "Choose a land of each basic land type, then destroy those lands."', () => {
  it('is fully automated', () => { expect(noManual(TITAN) && TITAN.automation.level === 'full').toBe(true); });
  const run = (p1: string[], p2: string[]) => {
    const s0 = scenario([], { defs: [TITAN, ...LANDS], p1: { hand: ['Test Titan'], battlefield: p1 }, p2: { battlefield: p2 } });
    return { s0, s: resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Titan', 'hand') })) };
  };
  it('one land of each basic land type is destroyed, whoever controls it, and the rest stay (a type with no land adds none)', () => {
    const { s } = run(['Test Plains', 'Test Island', 'Test Waste'], ['Test Swamp', 'Test Plains']);
    const left = [...names(s, 'battlefield', 'p1'), ...names(s, 'battlefield', 'p2')].filter((n) => n.startsWith('Test') && n !== 'Test Titan').sort();
    // Plains (two of them: the first offered), Island and Swamp go; the Desert (no basic land type) stays; there is no Mountain or Forest to choose
    expect(left).toEqual(['Test Plains', 'Test Waste']);
  });
  it('a land with two basic land types answers for both, and is destroyed once', () => {
    const { s } = run(['Test Bog Isle', 'Test Waste'], []);
    expect(names(s, 'battlefield', 'p1').filter((n) => n.startsWith('Test') && n !== 'Test Titan')).toEqual(['Test Waste']);
    expect(names(s, 'graveyard', 'p1').filter((n) => n === 'Test Bog Isle')).toHaveLength(1);
  });
  it('negative: with no lands on the battlefield nothing is chosen and the Titan still enters', () => {
    const { s } = run([], []);
    expect(names(s, 'battlefield', 'p1')).toContain('Test Titan');
  });
});

// ---- Limited Resources ----------------------------------------------------------------------------------------------------------------------------------------
const LIMITED = card('Test Limit', 'Enchantment', 'When this enchantment enters, each player chooses five lands they control and sacrifices the rest.\nPlayers can\'t play lands as long as ten or more lands are on the battlefield.');
const PLAINS = land('Test Flat', 'Plains');
describe('CR 701.21a, 305.2: "each player chooses five lands they control and sacrifices the rest. Players can\'t play lands as long as ten or more lands are on the battlefield."', () => {
  it('is fully automated', () => { expect(noManual(LIMITED) && LIMITED.automation.level === 'full').toBe(true); });
  const six = (n: number): { name: string; since: number }[] => Array.from({ length: n }, () => ({ name: 'Test Flat', since: -1 }));
  it('each player keeps five lands and sacrifices the others; with ten lands left nobody can play a land', () => {
    const s0 = scenario([], { defs: [LIMITED, PLAINS], p1: { hand: ['Test Limit', 'Test Flat'], battlefield: six(7) }, p2: { battlefield: six(6) } });
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Limit', 'hand') }));
    expect(findAll(s, 'Test Flat', 'battlefield', 'p1')).toHaveLength(5);
    expect(findAll(s, 'Test Flat', 'battlefield', 'p2')).toHaveLength(5);
    expect(() => act(s, { type: 'playLand', player: 'p1', card: find(s, 'Test Flat', 'hand') })).toThrow();
  });
  it('negative: a player with four lands keeps them all, and with nine lands on the battlefield a land can still be played', () => {
    const s0 = scenario([], { defs: [LIMITED, PLAINS], p1: { hand: ['Test Limit', 'Test Flat'], battlefield: six(5) }, p2: { battlefield: six(4) } });
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Limit', 'hand') }));
    expect(findAll(s, 'Test Flat', 'battlefield', 'p1')).toHaveLength(5);
    expect(findAll(s, 'Test Flat', 'battlefield', 'p2')).toHaveLength(4);
    const played = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Test Flat', 'hand') });
    expect(findAll(played, 'Test Flat', 'battlefield', 'p1')).toHaveLength(6);
  });
});

// ---- Trade Secrets ---------------------------------------------------------------------------------------------------------------------------------------------
const SECRETS = card('Test Secrets', 'Sorcery', 'Target opponent draws two cards, then you draw up to four cards. That opponent may repeat this process as many times as they choose.');
describe('CR 608.2d: "Target opponent draws two cards, then you draw up to four cards. That opponent may repeat this process as many times as they choose."', () => {
  it('is fully automated', () => { expect(noManual(SECRETS) && SECRETS.automation.level === 'full').toBe(true); });
  const cast = (answers: boolean[]): { s: GameState; asked: PlayerId[] } => {
    const s0 = scenario([], { defs: [SECRETS], p1: { hand: ['Test Secrets'] } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Secrets', 'hand') });
    const asked: PlayerId[] = [];
    for (let guard = 0; guard < 80 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0); guard++) {
      const p = s.pending as unknown as { kind: string; player: PlayerId; options?: string[]; max?: number; min?: number; objects?: string[]; players?: PlayerId[]; maxCount?: number };
      if (p.kind === 'priority') { s = pass(s); continue; }
      if (p.kind === 'yesNo') { asked.push(p.player); s = answer(s, { kind: 'yesNo', yes: answers.shift() ?? false }); continue; }
      if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
      if (p.kind === 'chooseNumber') { s = answer(s, { kind: 'chooseNumber', n: (p as unknown as { max: number }).max }); continue; }
      if (p.kind === 'chooseTargets') { s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }); continue; }
      throw new Error(`unexpected decision ${p.kind} ${JSON.stringify(p).slice(0, 200)}`);
    }
    return { s, asked };
  };
  it('the opponent is asked after each run (never the caster) and draws two more cards, and the caster four more, for each run they choose', () => {
    const base = scenario([], { defs: [SECRETS], p1: { hand: ['Test Secrets'] } });
    const { s, asked } = cast([true, true, false]);
    expect(asked).toEqual(['p2', 'p2', 'p2']);
    expect(s.zones.hand['p2']!.length).toBe(base.zones.hand['p2']!.length + 6);
    expect(s.zones.hand['p1']!.length).toBe(base.zones.hand['p1']!.length - 1 + 12);
  });
  it('negative: when the opponent declines at once, the process ran once only', () => {
    const base = scenario([], { defs: [SECRETS], p1: { hand: ['Test Secrets'] } });
    const { s, asked } = cast([false]);
    expect(asked).toEqual(['p2']);
    expect(s.zones.hand['p2']!.length).toBe(base.zones.hand['p2']!.length + 2);
    expect(s.zones.hand['p1']!.length).toBe(base.zones.hand['p1']!.length - 1 + 4);
  });
});

// ---- Emrakul, the Aeons Torn -----------------------------------------------------------------------------------------------------------------------------------
const ELDRAZI = card('Test Eldrazi', 'Creature — Eldrazi', 'Protection from spells that are one or more colors', { pt: ['15', '15'] });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const RED_BOLT = card('Test Red Bolt', 'Instant', 'Test Red Bolt deals 2 damage to target creature.', { colors: ['R'] });
const GRAY_BOLT = card('Test Gray Bolt', 'Instant', 'Test Gray Bolt deals 2 damage to target creature.');
describe('CR 702.16a: "protection from spells that are one or more colors"', () => {
  it('is fully automated', () => { expect(noManual(ELDRAZI) && ELDRAZI.automation.level === 'full').toBe(true); });
  const offered = (spell: string): string[] => {
    const s0 = scenario([], { defs: [ELDRAZI, BEAR, RED_BOLT, GRAY_BOLT], p1: { hand: [spell], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Eldrazi'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, spell, 'hand') });
    return ((s.pending as unknown as { objects?: string[] }).objects ?? []).map((id) => s.objects[id]!.defId);
  };
  it('a colored spell can not target it, a colorless spell can (the negative case)', () => {
    expect(offered('Test Red Bolt')).toEqual(['Test Bear']);
    expect(offered('Test Gray Bolt').sort()).toEqual(['Test Bear', 'Test Eldrazi']);
  });
});

// ---- Sylvan Primordial -----------------------------------------------------------------------------------------------------------------------------------------
const PRIMORDIAL = card('Test Primordial', 'Creature — Avatar', 'Reach\nWhen this creature enters, for each opponent, destroy target noncreature permanent that player controls. Search your library for up to X Forest cards, where X is the number of permanents destroyed this way, put those cards onto the battlefield tapped, then shuffle.', { pt: ['6', '4'] });
const GEM = card('Test Gem', 'Artifact', '');
const WARD_GEM = card('Test Hard Gem', 'Artifact', 'Indestructible');
const FOREST = land('Test Forest Land', 'Forest');
describe('CR 701.8a, 701.23a, 608.2h: "for each opponent, destroy target noncreature permanent that player controls. Search your library for up to X Forest cards, where X is the number of permanents destroyed this way"', () => {
  it('is fully automated', () => { expect(noManual(PRIMORDIAL) && PRIMORDIAL.automation.level === 'full').toBe(true); });
  const play = (gem: string) => {
    const s0 = scenario([], { defs: [PRIMORDIAL, GEM, WARD_GEM, FOREST], p1: { hand: ['Test Primordial'], library: ['Test Forest Land', 'Test Forest Land', 'Test Forest Land'] }, p2: { battlefield: [gem] } });
    return resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Primordial', 'hand') }));
  };
  it('one permanent destroyed fetches one Forest, tapped', () => {
    const s = play('Test Gem');
    expect(names(s, 'graveyard', 'p2')).toEqual(['Test Gem']);
    const forests = findAll(s, 'Test Forest Land', 'battlefield', 'p1');
    expect(forests).toHaveLength(1);
    expect(s.objects[forests[0]!]!.tapped).toBe(true);
  });
  it('negative: an indestructible permanent is not destroyed, so no Forest is fetched', () => {
    const s = play('Test Hard Gem');
    expect(names(s, 'battlefield', 'p2')).toContain('Test Hard Gem');
    expect(findAll(s, 'Test Forest Land', 'battlefield', 'p1')).toHaveLength(0);
  });
});

// ---- Erayo, Soratami Ascendant ---------------------------------------------------------------------------------------------------------------------------------
const ERAYO = "Erayo, Soratami Ascendant // Erayo's Essence";
const FREE = card('Test Free Spell', 'Instant', 'You gain 1 life.');
describe('CR 601.2i, 603.2: "Whenever the fourth spell of a turn is cast, flip Erayo."', () => {
  const cast = (n: number): GameState => {
    let s = scenario([ERAYO], { defs: [FREE], p1: { battlefield: [ERAYO], hand: Array(n).fill('Test Free Spell') as string[] } });
    for (let i = 0; i < n; i++) s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Free Spell', 'hand') }));
    return s;
  };
  it('three spells do not flip it, the fourth does (any player\'s spells count)', () => {
    expect(cast(3).objects[find(cast(3), ERAYO, 'battlefield')]!.flipped).toBe(false);
    const s = cast(4);
    expect(s.objects[find(s, ERAYO, 'battlefield')]!.flipped).toBe(true);
  });
});
