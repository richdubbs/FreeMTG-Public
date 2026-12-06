/**
 * Commander group E, round edh-e-126: the round's readings played through the engine with synthetic cards (invented names), compiled by the game's default compiler, in 4-player
 * games. Each test has its negative case. Scryfall rulings were fetched; CR cites are listed in the record.
 *
 *   CR 201.3, 614.12a, 607.2d, 601.3   "As this creature enters, choose a noncreature, nonland card name. Your opponents can't cast spells with the chosen name. Spells with the chosen name you cast cost {2} less." (Council of the Absolute)
 *   CR 201.3, 205.4, 305.7, 613.1d-f   "As this enchantment enters, choose a nonbasic land card name. Lands your opponents control with the chosen name lose all land types and abilities, and they gain ..." (Alpine Moon)
 *   CR 611.2a, 601.3, 608.2h           "Choose a nonland card name. Opponents can't cast spells with the chosen name until your next turn." (Academic Probation's first mode)
 *   CR 611.2a, 601.3, 305.1            "Choose a card name. Until your next turn, spells with the chosen name can't be cast and lands with the chosen name can't be played. Draw a card." (Conjurer's Ban)
 *   CR 201.3, 205.4, 701.23a, 701.24a  "Choose a card name other than a basic land card name. Search ... exile them. That player shuffles, then creates a Zombie token for each card exiled from their hand." (Necromentia)
 *   CR 614.9, 120.3, 107.3             "If an instant or sorcery spell of the chosen color would deal damage to you, it deals that damage to its controller instead." (Harsh Judgment)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, legal } from '../../m3/scenario';
import { mpScenario, lifeOf } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const pl = (id: PlayerId): TargetChoice => ({ kind: 'player', id }) as TargetChoice;
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id }) as TargetChoice;

interface Script { targets?: TargetChoice[][]; name?: string; color?: string; pickAll?: boolean }
/** Answer the decisions that come up until someone has priority. */
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else if (p.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: (script.color ?? 'R') as 'R' })
    else if (p.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: (p as { what?: string }).what === 'color' ? (script.color ?? 'R') : (script.name ?? 'Plains') });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: script.pickAll === false ? [] : (p as unknown as { options: ObjectId[] }).options });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
/** Everyone passes until the stack is empty again, answering what comes up. */
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
const cast = (s: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState => settle(drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script), script);
const castable = (s: GameState, player: PlayerId): string[] => legal(s, player, 'cast').map((a) => (a.action.type === 'cast' ? s.defs[s.objects[a.action.card]!.defId]!.name : ''));
const playable = (s: GameState, player: PlayerId): string[] => legalActions(s, player).filter((a) => a.action.type === 'playLand').map((a) => (a.action.type === 'playLand' ? s.defs[s.objects[a.action.card]!.defId]!.name : ''));
/** The state in which `player` (not the active player) has priority with a spell of the active player on the stack: cast `filler` (a spell with no effect) and pass. */
function opponentHasPriority(s0: GameState, filler = 'Test Filler'): GameState {
  const s1 = act(s0, { type: 'cast', player: 'p1', card: find(s0, filler, 'hand', 'p1') });
  const s2 = drive(s1);
  return act(s2, { type: 'pass', player: s2.pending!.player });
}
const handNames = (s: GameState, p: PlayerId): string[] => s.zones.hand[p]!.map((id) => s.objects[id]!.defId).filter((n) => n !== 'Plains');
const yardNames = (s: GameState, p: PlayerId): string[] => (s.zones.graveyard[p] ?? []).map((id) => s.objects[id]!.defId);
const libNames = (s: GameState, p: PlayerId): string[] => s.zones.library[p]!.map((id) => s.objects[id]!.defId);
const exileNames = (s: GameState): string[] => s.zones.exile.map((id) => s.objects[id]!.defId);
const battlefield = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.objects[id]!.defId);

const FILLER = card('Test Filler', 'Instant', '');
const FREE = card('Test Free', 'Instant', '');
const SPARK = card('Test Spark', 'Instant', '', { colors: ['R'] });
const COSTLY = card('Test Costly', 'Instant', '', { cost: '{2}' });
const OTHER_COSTLY = card('Test Other Costly', 'Instant', '', { cost: '{2}' });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const RELIC = card('Test Relic', 'Artifact', '');
const FIELD = card('Test Field', 'Land', '');
const PLAIN_LAND = card('Test Meadow', 'Land', '');
const SHOCK = card('Test Shock Land', 'Land — Forest Plains', '{T}: Add {G}.');

describe('CR 201.3, 614.12a, 607.2d, 601.3: "As this creature enters, choose a noncreature, nonland card name. Your opponents can\'t cast spells with the chosen name. Spells with the chosen name you cast cost {2} less to cast."', () => {
  const COUNCIL = card('Test Council', 'Creature — Human Advisor', "As this creature enters, choose a noncreature, nonland card name.\nYour opponents can't cast spells with the chosen name.\nSpells with the chosen name you cast cost {2} less to cast.", { pt: ['1', '1'] });
  const start = () => mpScenario({
    defs: [COUNCIL, FILLER, FREE, SPARK, COSTLY, OTHER_COSTLY, BEAR, FIELD],
    zones: { p1: { hand: ['Test Council', 'Test Filler', 'Test Costly', 'Test Other Costly', 'Test Spark'] }, p2: { hand: ['Test Spark', 'Test Costly', 'Test Free', 'Test Bear'] }, p3: { hand: ['Test Spark', 'Test Free'] }, p4: { hand: ['Test Spark', 'Test Free'] } },
  });
  it('is automated', () => expect(full(COUNCIL)).toBe(true));
  it('before it enters, the opponent can cast the spell; the player to whom it belongs cannot cast a {2} spell without mana', () => {
    const s = opponentHasPriority(start());
    expect(s.pending?.player).toBe('p2');
    expect(castable(s, 'p2')).toContain('Test Spark');
    expect(castable(start(), 'p1')).not.toContain('Test Costly');
  });
  it('each of the three opponents, on their own turn and with priority on another player\'s spell, can no longer cast a spell with the chosen name, but can cast others; the controller still can', () => {
    const s0 = cast(start(), 'Test Council', { name: 'Test Spark' });
    expect(battlefield(s0, 'p1')).toContain('Test Council');
    const s = opponentHasPriority(s0);
    expect(castable(s, 'p2')).not.toContain('Test Spark');
    expect(castable(s, 'p2')).toContain('Test Free');
    for (const [turn, opp] of [[2, 'p2'], [3, 'p3'], [4, 'p4']] as const) {
      const t = advanceTo(s0, turn, 'main1');
      expect(t.turn.activePlayer).toBe(opp);
      expect(castable(t, opp), opp).not.toContain('Test Spark');
      expect(castable(t, opp), opp).toContain('Test Free');
    }
    expect(castable(s0, 'p1')).toContain('Test Spark');
  });
  it('spells with the chosen name that the controller casts cost {2} less (here free); a spell with another name still costs {2}', () => {
    const s0 = cast(start(), 'Test Council', { name: 'Test Costly' });
    expect(castable(s0, 'p1')).toContain('Test Costly');
    expect(castable(s0, 'p1')).not.toContain('Test Other Costly');
  });
  it('negative: the opponent\'s own spell with the chosen name is not made cheaper (the reduction is for the controller only)', () => {
    const s0 = cast(start(), 'Test Council', { name: 'Test Costly' });
    const s = opponentHasPriority(s0);
    expect(castable(s, 'p2')).not.toContain('Test Costly');
  });
  it('negative: a creature card name and a land card name are refused (noncreature, nonland)', () => {
    const s0 = start();
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Council', 'hand', 'p1') }));
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'chooseName'; guard++) s = act(s, { type: 'pass', player: s.pending!.player });
    expect(s.pending).toMatchObject({ kind: 'chooseName', what: 'cardName', cardKind: 'noncreatureNonland' });
    expect(() => answer(s, { kind: 'chooseName', name: 'Test Bear' })).toThrow();
    expect(() => answer(s, { kind: 'chooseName', name: 'Test Field' })).toThrow();
    expect(() => answer(s, { kind: 'chooseName', name: 'Test Spark' })).not.toThrow();
  });
});

describe('CR 201.3, 205.4, 305.7, 613.1d-f: "As this enchantment enters, choose a nonbasic land card name. Lands your opponents control with the chosen name lose all land types and abilities, and they gain \\"{T}: Add one mana of any color.\\""', () => {
  const MOON = card('Test Moon', 'Enchantment', 'As this enchantment enters, choose a nonbasic land card name.\nLands your opponents control with the chosen name lose all land types and abilities, and they gain "{T}: Add one mana of any color."');
  const start = () => mpScenario({
    defs: [MOON, SHOCK, FIELD, PLAIN_LAND, BEAR, RELIC],
    zones: {
      p1: { hand: ['Test Moon'], battlefield: ['Test Shock Land'] },
      p2: { battlefield: ['Test Shock Land', 'Test Field', 'Test Meadow'] },
      p3: { battlefield: ['Test Shock Land'] },
    },
  });
  const landOf = (s: GameState, p: PlayerId, name: string): ObjectId => findAll(s, name, 'battlefield', p)[0]!;
  it('is automated', () => expect(full(MOON)).toBe(true));
  it('each opponent\'s land with the chosen name loses its land types and its own abilities and gains one mana of any color', () => {
    const before = start();
    expect(getChars(before, landOf(before, 'p2', 'Test Shock Land'))!.subtypes).toEqual(expect.arrayContaining(['Forest', 'Plains']));
    const s = cast(before, 'Test Moon', { name: 'Test Shock Land' });
    for (const opp of ['p2', 'p3'] as const) {
      const c = getChars(s, landOf(s, opp, 'Test Shock Land'))!;
      expect(c.subtypes.filter((t) => ['Forest', 'Plains'].includes(t)), opp).toEqual([]);
      expect(JSON.stringify(c.abilities), opp).toContain('"units":[["W","U","B","R","G"]]');
      expect(JSON.stringify(c.abilities), opp).not.toContain('Add {G}');
    }
  });
  it('negative: the controller\'s own land with that name, and an opponent\'s lands with other names, are unchanged', () => {
    const s = cast(start(), 'Test Moon', { name: 'Test Shock Land' });
    expect(getChars(s, landOf(s, 'p1', 'Test Shock Land'))!.subtypes).toEqual(expect.arrayContaining(['Forest', 'Plains']));
    expect(JSON.stringify(getChars(s, landOf(s, 'p1', 'Test Shock Land'))!.abilities)).not.toContain('"W","U","B","R","G"');
    expect(JSON.stringify(getChars(s, landOf(s, 'p2', 'Test Field'))!.abilities)).not.toContain('"W","U","B","R","G"');
  });
  it('negative: a basic land name and a nonland card name are refused (nonbasic land)', () => {
    const s0 = start();
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Moon', 'hand', 'p1') }));
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'chooseName'; guard++) s = act(s, { type: 'pass', player: s.pending!.player });
    expect(s.pending).toMatchObject({ kind: 'chooseName', what: 'cardName', cardKind: 'nonbasicLand' });
    expect(() => answer(s, { kind: 'chooseName', name: 'Plains' })).toThrow();
    expect(() => answer(s, { kind: 'chooseName', name: 'Snow-Covered Forest' })).toThrow();
    expect(() => answer(s, { kind: 'chooseName', name: 'Test Relic' })).toThrow();
    expect(() => answer(s, { kind: 'chooseName', name: 'Test Bear' })).toThrow();
    expect(() => answer(s, { kind: 'chooseName', name: 'Test Shock Land' })).not.toThrow();
  });
});

describe('CR 611.2a, 601.3, 608.2h: "Choose a nonland card name. Opponents can\'t cast spells with the chosen name until your next turn."', () => {
  const PROBATION = card('Test Probation', 'Sorcery', "Choose a nonland card name. Opponents can't cast spells with the chosen name until your next turn.");
  const start = () => mpScenario({
    defs: [PROBATION, FILLER, FREE, SPARK, BEAR],
    zones: { p1: { hand: ['Test Probation', 'Test Filler', 'Test Spark'] }, p2: { hand: ['Test Spark', 'Test Free'] }, p3: { hand: ['Test Spark'] } },
  });
  it('is automated', () => expect(full(PROBATION)).toBe(true));
  it('until the controller\'s next turn no opponent can cast a spell with the chosen name; other spells and the controller are not affected', () => {
    const s0 = cast(start(), 'Test Probation', { name: 'Test Spark' });
    const s = opponentHasPriority(s0);
    expect(s.pending?.player).toBe('p2');
    expect(castable(s, 'p2')).not.toContain('Test Spark');
    expect(castable(s, 'p2')).toContain('Test Free');
    expect(castable(s0, 'p1')).toContain('Test Spark');
  });
  it('the ban ends when the controller\'s next turn begins (here four players: turn 5), and not before (turn 2 is still within it)', () => {
    const s0 = cast(start(), 'Test Probation', { name: 'Test Spark' });
    const s2 = advanceTo(s0, 2, 'main1');
    expect(s2.turn.activePlayer).toBe('p2');
    expect(castable(s2, 'p2')).not.toContain('Test Spark');
    const s5 = advanceTo(s2, 5, 'upkeep');
    expect(s5.turn.activePlayer).toBe('p1');
    const s6 = advanceTo(s5, 6, 'main1');
    expect(castable(s6, 'p2')).toContain('Test Spark');
  });
  it('negative: a land card name is refused (nonland)', () => {
    const s0 = start();
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Probation', 'hand', 'p1') }));
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'chooseName'; guard++) s = act(s, { type: 'pass', player: s.pending!.player });
    expect(s.pending).toMatchObject({ kind: 'chooseName', what: 'cardName', cardKind: 'nonland' });
    expect(() => answer(s, { kind: 'chooseName', name: 'Plains' })).toThrow();
    expect(() => answer(s, { kind: 'chooseName', name: 'Test Spark' })).not.toThrow();
  });
});

describe('CR 611.2a, 601.3, 305.1: "Choose a card name. Until your next turn, spells with the chosen name can\'t be cast and lands with the chosen name can\'t be played. Draw a card."', () => {
  const BAN = card('Test Ban', 'Instant', "Choose a card name. Until your next turn, spells with the chosen name can't be cast and lands with the chosen name can't be played. Draw a card.");
  const start = () => mpScenario({
    defs: [BAN, FILLER, FREE, SPARK, FIELD, PLAIN_LAND, BEAR],
    zones: { p1: { hand: ['Test Ban', 'Test Filler', 'Test Spark', 'Test Field', 'Test Meadow'] }, p2: { hand: ['Test Spark', 'Test Free', 'Test Field', 'Test Meadow'] }, p4: { hand: ['Test Field'] } },
  });
  it('is automated', () => expect(full(BAN)).toBe(true));
  it('a spell with the chosen name cannot be cast by anyone, another can; the controller draws a card', () => {
    const s0 = start();
    const before = s0.zones.hand['p1']!.length;
    const s = cast(s0, 'Test Ban', { name: 'Test Spark' });
    expect(s.zones.hand['p1']!.length).toBe(before - 1 + 1);
    expect(castable(s, 'p1')).not.toContain('Test Spark');
    expect(castable(s, 'p1')).toContain('Test Filler');
    const o = opponentHasPriority(s);
    expect(castable(o, 'p2')).not.toContain('Test Spark');
    expect(castable(o, 'p2')).toContain('Test Free');
  });
  it('a land with the chosen name cannot be played, a land with another name can', () => {
    const s = cast(start(), 'Test Ban', { name: 'Test Field' });
    expect(playable(s, 'p1')).not.toContain('Test Field');
    expect(playable(s, 'p1')).toContain('Test Meadow');
  });
  it('every other player is stopped on their own turn too (turns 2 and 4), while a land with another name is allowed', () => {
    const s0 = cast(start(), 'Test Ban', { name: 'Test Field' });
    const t2 = advanceTo(s0, 2, 'main1');
    expect(playable(t2, 'p2')).not.toContain('Test Field');
    expect(playable(t2, 'p2')).toContain('Test Meadow');
    const t4 = advanceTo(t2, 4, 'main1');
    expect(t4.turn.activePlayer).toBe('p4');
    expect(playable(t4, 'p4')).not.toContain('Test Field');
  });
  it('a modal double-faced card is judged by the face played: the land face named by the Ban cannot be played, the other face name leaves it allowed (CR 712.12)', () => {
    const MDFC = compileCard({ name: 'Test Spell // Test Back Land', layout: 'modal_dfc', mana_cost: '', type_line: 'Sorcery // Land', oracle_text: '', colors: [], keywords: [],
      card_faces: [{ name: 'Test Spell', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: '', colors: [] }, { name: 'Test Back Land', mana_cost: '', type_line: 'Land', oracle_text: '', colors: [] }] } as never);
    const go = (name: string): GameState => {
      const s0 = mpScenario({ defs: [BAN, MDFC, FILLER], zones: { p1: { hand: ['Test Ban', 'Test Spell // Test Back Land'] } } });
      return cast(s0, 'Test Ban', { name });
    };
    const landFaces = (s: GameState): number[] => legalActions(s, 'p1').filter((a) => a.action.type === 'playLand').map((a) => (a.action.type === 'playLand' ? a.action.face ?? 0 : 0));
    expect(landFaces(go('Test Back Land'))).not.toContain(1);
    expect(landFaces(go('Test Spell'))).toContain(1);
  });
  it('negative: without the Ban both are allowed', () => {
    const s = start();
    expect(castable(s, 'p1')).toContain('Test Spark');
    expect(playable(s, 'p1')).toContain('Test Field');
  });
  it('the ban ends when the controller\'s next turn begins', () => {
    const s0 = cast(start(), 'Test Ban', { name: 'Test Field' });
    const s6 = advanceTo(s0, 6, 'main1');
    expect(s6.turn.activePlayer).toBe('p2');
    expect(playable(s6, 'p2')).toContain('Test Field');
  });
});

describe('CR 201.3, 205.4, 701.23a, 701.24a, 111.1: "Choose a card name other than a basic land card name. Search target opponent\'s graveyard, hand, and library for any number of cards with that name and exile them. That player shuffles, then creates a 2/2 black Zombie creature token for each card exiled from their hand this way."', () => {
  const NECRO = card('Test Necro', 'Sorcery', "Choose a card name other than a basic land card name. Search target opponent's graveyard, hand, and library for any number of cards with that name and exile them. That player shuffles, then creates a 2/2 black Zombie creature token for each card exiled from their hand this way.");
  const start = () => mpScenario({
    defs: [NECRO, BEAR, RELIC, FIELD],
    zones: {
      p1: { hand: ['Test Necro'] },
      p2: { hand: ['Test Bear', 'Test Bear', 'Test Relic', 'Test Field'], graveyard: ['Test Bear', 'Test Relic'], library: ['Test Bear', 'Test Relic'] },
      p3: { hand: ['Test Bear', 'Test Relic'], graveyard: ['Test Bear'] },
    },
  });
  const tokens = (s: GameState, p: PlayerId): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.objects[id]!.kind === 'token').length;
  it('is automated', () => expect(full(NECRO)).toBe(true));
  it('exiles every card with the chosen name from the target opponent\'s three zones only, and that player gets a Zombie for each one that was in their hand (two), none for the graveyard or library ones', () => {
    const s = cast(start(), 'Test Necro', { targets: [[pl('p2')]], name: 'Test Bear' });
    expect(handNames(s, 'p2').sort()).toEqual(['Test Field', 'Test Relic']);
    expect(yardNames(s, 'p2')).toEqual(['Test Relic']);
    expect(libNames(s, 'p2')).not.toContain('Test Bear');
    expect(exileNames(s).filter((n) => n === 'Test Bear').length).toBe(4);
    expect(tokens(s, 'p2')).toBe(2);
    expect(tokens(s, 'p1')).toBe(0);
    expect(handNames(s, 'p3')).toEqual(['Test Bear', 'Test Relic']);
    expect(tokens(s, 'p3')).toBe(0);
  });
  it('a name no card in their hand has makes no Zombie', () => {
    const s = cast(start(), 'Test Necro', { targets: [[pl('p2')]], name: 'Test Never Seen' });
    expect(tokens(s, 'p2')).toBe(0);
    expect(handNames(s, 'p2').length).toBe(4);
  });
  it('negative: a basic land card name is refused; a nonbasic land name, a nonland name and a name no card has are accepted', () => {
    const s0 = start();
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Necro', 'hand', 'p1') }), { targets: [[pl('p2')]] });
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'chooseName'; guard++) s = act(s, { type: 'pass', player: s.pending!.player });
    expect(s.pending).toMatchObject({ kind: 'chooseName', what: 'cardName', cardKind: 'notBasicLandName' });
    expect(() => answer(s, { kind: 'chooseName', name: 'Plains' })).toThrow();
    expect(() => answer(s, { kind: 'chooseName', name: 'Test Field' })).not.toThrow();
    expect(() => answer(s, { kind: 'chooseName', name: 'Test Bear' })).not.toThrow();
  });
});

describe('CR 614.9, 120.3, 107.3, 607.2d: "As this enchantment enters, choose a color. If an instant or sorcery spell of the chosen color would deal damage to you, it deals that damage to its controller instead."', () => {
  const JUDGMENT = card('Test Judgment', 'Enchantment', 'As this enchantment enters, choose a color.\nIf an instant or sorcery spell of the chosen color would deal damage to you, it deals that damage to its controller instead.');
  const BURN = card('Test Burn', 'Instant', 'Test Burn deals 3 damage to target player.', { colors: ['R'] });
  const BLUE_BURN = card('Test Blue Burn', 'Instant', 'Test Blue Burn deals 3 damage to target player.', { colors: ['U'] });
  const PINGER = card('Test Pinger', 'Artifact', '{T}: Test Pinger deals 2 damage to target player.', { colors: ['R'] });
  const start = () => mpScenario({
    defs: [JUDGMENT, BURN, BLUE_BURN, PINGER],
    zones: { p1: { hand: ['Test Judgment'] }, p2: { hand: ['Test Burn', 'Test Blue Burn'], battlefield: ['Test Pinger'] } },
  });
  /** p1 casts the Judgment (choosing `color`), then passes the turn around to p2's main phase, where p2 casts at p1 */
  const judged = (color: string) => advanceTo(cast(start(), 'Test Judgment', { color }), 2, 'main1');
  it('is automated', () => expect(full(JUDGMENT)).toBe(true));
  it('a spell of the chosen color that would damage its owner\'s opponent who controls the enchantment is dealt to the spell\'s controller instead', () => {
    const s0 = judged('R');
    expect(s0.turn.activePlayer).toBe('p2');
    const l1 = lifeOf(s0, 'p1');
    const l2 = lifeOf(s0, 'p2');
    const s = cast(s0, 'Test Burn', { targets: [[pl('p1')]] }, 'p2');
    expect(lifeOf(s, 'p1')).toBe(l1);
    expect(lifeOf(s, 'p2')).toBe(l2 - 3);
  });
  it('negative: a spell of another color, a permanent\'s ability of the chosen color, and damage to another player are not redirected', () => {
    const s0 = judged('R');
    const l1 = lifeOf(s0, 'p1');
    const blue = cast(s0, 'Test Blue Burn', { targets: [[pl('p1')]] }, 'p2');
    expect(lifeOf(blue, 'p1')).toBe(l1 - 3);
    const pinger = findAll(s0, 'Test Pinger', 'battlefield', 'p2')[0]!;
    const activation = legal(s0, 'p2', 'activate').filter((a) => a.action.type === 'activate' && a.action.source === pinger)[0]!.action;
    const ping = settle(drive(act(s0, activation), { targets: [[pl('p1')]] }));
    expect(lifeOf(ping, 'p1')).toBe(l1 - 2);
    const other = cast(s0, 'Test Burn', { targets: [[pl('p3')]] }, 'p2');
    expect(lifeOf(other, 'p3')).toBe(lifeOf(s0, 'p3') - 3);
    expect(lifeOf(other, 'p2')).toBe(lifeOf(s0, 'p2'));
  });
  it('the color is the one chosen: with blue chosen the red spell hurts', () => {
    const s0 = judged('U');
    const l1 = lifeOf(s0, 'p1');
    expect(lifeOf(cast(s0, 'Test Burn', { targets: [[pl('p1')]] }, 'p2'), 'p1')).toBe(l1 - 3);
    expect(lifeOf(cast(s0, 'Test Blue Burn', { targets: [[pl('p1')]] }, 'p2'), 'p1')).toBe(l1);
  });
});
