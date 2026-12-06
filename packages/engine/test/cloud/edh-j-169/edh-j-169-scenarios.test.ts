/**
 * Commander worker edh-j-169: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Each test is named after the rule it checks and has its negative case. CR cites from memory, unverified.
 *
 *   CR 607.2a, 305.1, 601.2i   "Whenever a player plays a card exiled with ~, you gain 2 life." (Prowl, Stoic Strategist)
 *   CR 701.23a, 608.2c, 614.15 "Search your library and/or graveyard for up to three Wizard cards, reveal them, and put them into your hand. If you search your library this way, shuffle. If this spell was kicked, put those cards onto the battlefield instead of putting them into your hand." (The Five Doctors)
 *   CR 701.20a, 607.2a, 601.2i "When ~ enters, you may have target player reveal their hand. If you do, choose a nonland card from it and exile that card. Whenever a player casts a spell that shares a color or mana value with the exiled card, ~ deals 2 damage to that player." (Thought Prison)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, legal, life, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
const noManual = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const names = (s: GameState, ids: ObjectId[]): string[] => ids.map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
type Target = { kind: 'player'; id: PlayerId } | { kind: 'object'; id: ObjectId };
const obj = (id: ObjectId): Target => ({ kind: 'object', id });

/** The names offered by the last object choice the driver answered. */
let offeredNames: string[] = [];
/** Answer the decisions until priority: payments automatic, targets in order, yes/no from `yes` (default yes), object choices by card name from `pick` (else the first options). */
function drive(s0: GameState, o: { targets?: Target[][]; yes?: boolean[]; pick?: string[][] } = {}): GameState {
  let s = s0;
  const q = [...(o.targets ?? [])];
  const yes = [...(o.yes ?? [])];
  const picks = [...(o.pick ?? [])];
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: q.shift() ?? [] });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.map((x) => x.id) }); // search library and graveyard both
    else if (p.kind === 'chooseObjects') {
      offeredNames = p.options.map((id) => s.defs[s.objects[id]!.defId]!.name);
      const names0 = picks.shift();
      const want = names0 === undefined ? [] : p.options.filter((id) => names0.includes(s.defs[s.objects[id]!.defId]!.name));
      s = answer(s, { kind: 'chooseObjects', ids: names0 !== undefined ? want : p.options.slice(0, p.min === 0 ? p.max : p.min) });
    } else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: yes.length > 0 ? yes.shift()! : true });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Parameters<typeof drive>[1] = {}): GameState {
  let s = s0;
  for (let i = 0; i < 16 && s.zones.stack.length > 0; i++) s = drive(pass(pass(s)), o);
  return s;
}
const cast = (s: GameState, name: string, o: Parameters<typeof drive>[1] = {}, player: PlayerId = 'p1'): GameState =>
  resolveAll(drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), o), o);

describe('CR 607.2a, 305.1, 601.2i: "{0}: Exile target creature an opponent controls. For as long as that card remains exiled, its owner may play it. Whenever a player plays a card exiled with ~, you gain 2 life."', () => {
  const WARDEN = card('Test Exile Warden', 'Creature — Robot', '{0}: Exile target creature an opponent controls. For as long as that card remains exiled, its owner may play it.\nWhenever a player plays a card exiled with ~, you gain 2 life.', { pt: ['1', '1'] });
  const BEAR = card('Test Flash Bear', 'Creature — Bear', 'Flash', { pt: ['2', '2'] });
  const OTHER = card('Test Other Flash Bear', 'Creature — Bear', 'Flash', { pt: ['2', '2'] });
  const defs = [WARDEN, BEAR, OTHER];
  const setup = (): GameState => scenario([], { defs, p1: { battlefield: ['Test Exile Warden'] }, p2: { battlefield: ['Test Flash Bear'], hand: ['Test Other Flash Bear'] } });
  const exiled = (s0: GameState): GameState => {
    const a = legal(s0, 'p1', 'activate').find((x) => x.object === find(s0, 'Test Exile Warden', 'battlefield', 'p1'));
    if (a === undefined) throw new Error('no activation');
    return resolveAll(drive(act(s0, a.action), { targets: [[obj(find(s0, 'Test Flash Bear', 'battlefield', 'p2'))]] }));
  };
  it('is understood', () => expect(noManual(WARDEN)).toBe(true));
  it('the opponent playing the card the Warden exiled (its owner, not the Warden\'s controller) makes the Warden\'s controller gain 2 life', () => {
    const s1 = exiled(setup());
    expect(s1.zones.exile.map((id) => s1.defs[s1.objects[id]!.defId]!.name)).toEqual(['Test Flash Bear']);
    const before = life(s1, 'p1');
    const s2 = pass(s1);
    const c = legal(s2, 'p2', 'cast').find((x) => x.object === s2.zones.exile[0]);
    expect(c).toBeDefined();
    const s3 = resolveAll(drive(act(s2, c!.action)));
    expect(life(s3, 'p1')).toBe(before + 2);
    expect(findAll(s3, 'Test Flash Bear', 'battlefield')).toHaveLength(1);
  });
  it('negative: a card the player casts from hand (not exiled with the Warden) gains nothing', () => {
    const s1 = pass(exiled(setup()));
    const before = life(s1, 'p1');
    const s2 = resolveAll(drive(act(s1, { type: 'cast', player: 'p2', card: find(s1, 'Test Other Flash Bear', 'hand', 'p2') })));
    expect(findAll(s2, 'Test Other Flash Bear', 'battlefield')).toHaveLength(1);
    expect(life(s2, 'p1')).toBe(before);
  });
  it('the trigger is a pattern for ANY player (actor and caster any) on a card the object exiled with its own link', () => {
    const t = WARDEN.faces[0]!.abilities.find((a) => a.kind === 'triggered') as unknown as { trigger: { on: Record<string, unknown>[] } };
    expect(t.trigger.on).toEqual([{ ev: 'action', verb: 'playLand', actor: 'any', exiledWithSelf: true }, { ev: 'cast', player: 'any', exiledWithSelf: true }]);
  });
});

describe('CR 701.23a, 608.2c, 614.15: "Kicker {1}. Search your library and/or graveyard for up to three Wizard cards, reveal them, and put them into your hand. If you search your library this way, shuffle. If this spell was kicked, put those cards onto the battlefield instead of putting them into your hand."', () => {
  const QUEST = card('Test Wizard Quest', 'Sorcery', 'Kicker {1}\nSearch your library and/or graveyard for up to three Wizard cards, reveal them, and put them into your hand. If you search your library this way, shuffle. If this spell was kicked, put those cards onto the battlefield instead of putting them into your hand.');
  const WIZ = (n: string) => card(n, 'Creature — Human Wizard', '', { pt: ['1', '1'] });
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
  const defs = [QUEST, WIZ('Test Wizard A'), WIZ('Test Wizard B'), WIZ('Test Wizard C'), WIZ('Test Wizard D'), BEAR];
  const setup = (): GameState => scenario([], { defs, p1: { hand: ['Test Wizard Quest'], battlefield: ['Plains'], library: ['Test Wizard A', 'Test Plain Bear', 'Test Wizard B'], graveyard: ['Test Wizard C', 'Test Wizard D'] } });
  it('is understood', () => expect(noManual(QUEST)).toBe(true));
  it('not kicked: up to three Wizards from the library AND the graveyard go to the hand, never the Bear', () => {
    const s = cast(setup(), 'Test Wizard Quest', { yes: [false], pick: [['Test Wizard A', 'Test Wizard C', 'Test Wizard B']] });
    expect(names(s, s.zones.hand['p1']!)).toEqual(['Test Wizard A', 'Test Wizard B', 'Test Wizard C']);
    expect(findAll(s, 'Test Wizard A', 'battlefield')).toHaveLength(0);
    expect(s.zones.graveyard['p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name).sort()).toEqual(['Test Wizard D', 'Test Wizard Quest']);
  });
  it('kicked: those cards go onto the battlefield instead of into the hand', () => {
    const s = cast(setup(), 'Test Wizard Quest', { yes: [true], pick: [['Test Wizard A', 'Test Wizard C', 'Test Wizard B']] });
    expect(names(s, s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && /Wizard [ABC]$/.test(s.defs[s.objects[id]!.defId]!.name)))).toEqual(['Test Wizard A', 'Test Wizard B', 'Test Wizard C']);
    expect(names(s, s.zones.hand['p1']!)).toEqual([]);
  });
  it('"up to": fewer than three (or none) may be taken', () => {
    const s = cast(setup(), 'Test Wizard Quest', { yes: [false], pick: [['Test Wizard D']] });
    expect(names(s, s.zones.hand['p1']!)).toEqual(['Test Wizard D']);
  });
});

describe('CR 701.20a, 402.3, 607.2a, 601.2i: "When this artifact enters, you may have target player reveal their hand. If you do, choose a nonland card from it and exile that card. Whenever a player casts a spell that shares a color or mana value with the exiled card, this artifact deals 2 damage to that player."', () => {
  const PRISON = card('Test Mind Prison', 'Artifact', 'When this artifact enters, you may have target player reveal their hand. If you do, choose a nonland card from it and exile that card.\nWhenever a player casts a spell that shares a color or mana value with the exiled card, this artifact deals 2 damage to that player.');
  const spell = (n: string, cost: string, color: string, type = 'Instant') => card(n, type, '', { cost, colors: [color] });
  const RED2 = spell('Test Red Two', '{2}', 'R');
  const RED3 = spell('Test Red Three', '{3}', 'R');
  const BLUE2 = spell('Test Blue Two', '{2}', 'U');
  const GREEN3 = spell('Test Green Three', '{3}', 'G');
  const LAND = card('Test Dull Land', 'Land', '');
  const defs = [PRISON, RED2, RED3, BLUE2, GREEN3, LAND];
  const hand = ['Test Red Two', 'Test Red Three', 'Test Blue Two', 'Test Green Three', 'Test Dull Land'];
  const setup = (): GameState => scenario([], { defs, p1: { hand: ['Test Mind Prison'] }, p2: { hand, battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'] } });
  const prisoned = (yes = true, choose = 'Test Red Two'): GameState =>
    cast(setup(), 'Test Mind Prison', { targets: [[{ kind: 'player', id: 'p2' }]], yes: [yes], pick: [[choose]] });
  const p2cast = (s: GameState, name: string): GameState => resolveAll(drive(act(s, { type: 'cast', player: 'p2', card: find(s, name, 'hand', 'p2') })));
  it('is understood', () => expect(noManual(PRISON)).toBe(true));
  it('the chosen nonland card is exiled (a land is never offered); a spell sharing its color OR its mana value costs its caster 2 life, a spell sharing neither does not', () => {
    const s = prisoned();
    expect(s.zones.exile.map((id) => s.defs[s.objects[id]!.defId]!.name)).toEqual(['Test Red Two']);
    expect(life(s, 'p2')).toBe(20);
    const sharesColor = p2cast(pass(s), 'Test Red Three');
    expect(life(sharesColor, 'p2')).toBe(18);
    const sharesValue = p2cast(pass(s), 'Test Blue Two');
    expect(life(sharesValue, 'p2')).toBe(18);
    const neither = p2cast(pass(s), 'Test Green Three');
    expect(life(neither, 'p2')).toBe(20);
  });
  it('declining to have the player reveal exiles nothing, and then no spell is punished', () => {
    const s = prisoned(false);
    expect(s.zones.exile).toHaveLength(0);
    const after = p2cast(pass(s), 'Test Red Three');
    expect(life(after, 'p2')).toBe(20);
  });
  it('the trigger punishes the caster, whoever it is: the Prison\'s own controller casting a spell that shares a color loses 2 life too', () => {
    const BOLT = spell('Test Red Bolt', '{0}', 'R');
    const s0 = scenario([], { defs: [...defs, BOLT], p1: { hand: ['Test Mind Prison', 'Test Red Bolt'] }, p2: { hand } });
    const s1 = cast(s0, 'Test Mind Prison', { targets: [[{ kind: 'player', id: 'p2' }]], yes: [true], pick: [['Test Red Two']] });
    const s2 = cast(s1, 'Test Red Bolt');
    expect(life(s2, 'p1')).toBe(18);
  });
  it('the land is not among the cards offered for the exile (only nonland cards)', () => {
    prisoned();
    expect([...offeredNames].sort()).toEqual(['Test Blue Two', 'Test Green Three', 'Test Red Three', 'Test Red Two']);
  });
});

describe('CR 603.4, 608.2c: "Whenever another creature you control enters, you gain 1 life. If this is the second time this ability has resolved this turn, you gain 10 life." (the Vehicle face of Prowl converts on its second resolution)', () => {
  const SEER = card('Test Second Seer', 'Artifact', 'Whenever another creature you control enters, you gain 1 life. If this is the second time this ability has resolved this turn, you gain 10 life.');
  const CUB = (n: string) => card(n, 'Creature — Cub', '', { pt: ['1', '1'] });
  const defs = [SEER, CUB('Test Cub A'), CUB('Test Cub B'), CUB('Test Cub C')];
  it('is understood', () => expect(noManual(SEER)).toBe(true));
  it('the first resolution only gains 1, the second gains 1 and 10, the third (not the second) gains 1 only', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Second Seer'], hand: ['Test Cub A', 'Test Cub B', 'Test Cub C'] } });
    const s1 = cast(s0, 'Test Cub A');
    expect(life(s1, 'p1')).toBe(21);
    const s2 = cast(s1, 'Test Cub B');
    expect(life(s2, 'p1')).toBe(32);
    const s3 = cast(s2, 'Test Cub C');
    expect(life(s3, 'p1')).toBe(33);
  });
});
