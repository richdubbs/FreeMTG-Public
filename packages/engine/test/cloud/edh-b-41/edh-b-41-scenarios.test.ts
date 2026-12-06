/**
 * edh-b-41 (Commander group B, part 2, 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), in four-player games. CR cites checked against the Comprehensive Rules of 2026-09-25. Scryfall rulings quoted at each group.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, pass } from '../../m3/scenario';
import { concede, mpScenario } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

interface Script { objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; targets?: ObjectId[][]; yes?: boolean[]; divisions?: number[][]; players?: PlayerId[][]; numbers?: number[] }
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseTargets') { const pl = script.players?.shift(); s = answer(s, { kind: 'chooseTargets', targets: (pl ? pl.map((id) => ({ kind: 'player', id })) : (script.targets?.shift() ?? []).map((id) => ({ kind: 'object', id }))) as never }); }
    else if (p.kind === 'chooseDivision') s = answer(s, { kind: 'chooseDivision', amounts: script.divisions?.shift() ?? p.targets.map((_t, i) => (i === 0 ? p.total - (p.targets.length - 1) : 1)) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const settle = (s0: GameState, script: Script = {}): GameState => { let s = drive(s0, script); for (let guard = 0; s.zones.stack.length > 0 && guard < 80; guard++) s = drive(pass(s), script); return s; };
/** Everyone passes until the top object of the stack has resolved (one object fewer on the stack). */
const settleTop = (s0: GameState, script: Script = {}): GameState => { const n = s0.zones.stack.length; let s = s0; for (let guard = 0; s.zones.stack.length >= n && guard < 40; guard++) s = drive(pass(s), script); return s; };
function castFree(s0: GameState, name: string, script: Script = {}, who: PlayerId = 'p1'): GameState {
  return settle(act(s0, { type: 'cast', player: who, card: find(s0, name, 'hand', who) }), script);
}
const mine = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const onBf = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);
const dmg = (s: GameState, id: ObjectId): number => s.objects[id]!.damage;
const powerOf = (s: GameState, id: ObjectId): number => Number(getChars(s, id).power);
void powerOf; void mine;

// ---- Falkenrath Gorger -------------------------------------------------------------------------------------------------------------------------------------------
// Rulings 2016-04-08: "Falkenrath Gorger's ability only applies while it's on the battlefield. If you discard it, it won't give itself madness."; "If Falkenrath Gorger leaves
// the battlefield before the madness trigger has resolved for a Vampire card that gained madness with its ability, the madness ability will still let you cast that Vampire card
// for the appropriate cost even though it no longer has madness." CR 702.35a-b: discard it into exile; when you do, cast it for its madness cost or put it into your graveyard.

const GORGER = card('Test Gorger', 'Creature — Vampire Berserker', 'Each Vampire creature card you own that isn\'t on the battlefield has madness. The madness cost is equal to its mana cost.', { cost: '{R}', pt: ['2', '1'] });
const NIGHT = card('Test Nightling', 'Creature — Vampire', '', { cost: '{1}', pt: ['2', '2'] });
const OX = card('Test Ox', 'Creature — Ox', '', { cost: '{1}', pt: ['2', '4'] });
const RUMMAGE = card('Test Rummage', 'Artifact', '{0}: Discard a card.');

describe('CR 702.35a-b, 118.9, 113.6: "Each Vampire creature card you own that isn\'t on the battlefield has madness. The madness cost is equal to its mana cost."', () => {
  const defs = [GORGER, NIGHT, OX, RUMMAGE];
  const start = (hand: string[], gorger = true): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: [...(gorger ? ['Test Gorger'] : []), 'Test Rummage', 'Plains'], hand } } });
  /** Discard `name` with the Rummage; answers the madness question with `cast`. */
  const discard = (s0: GameState, name: string, cast: boolean): { s: GameState; asked: number } => {
    let asked = 0;
    let s = act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Rummage', 'battlefield'), ability: 'p:0:0' } as never);
    for (let guard = 0; guard < 120 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.filter((id) => s.defs[s.objects[id]!.defId]!.name === name).slice(0, 1) });
      else if (p.kind === 'yesNo') { asked++; s = answer(s, { kind: 'yesNo', yes: cast }); }
      else s = drive(s, {});
    }
    return { s, asked };
  };
  const where = (s: GameState, name: string): string => (['battlefield', 'exile', 'graveyard', 'hand', 'stack'] as const).find((z) => findAll(s, name, z).length > 0) ?? 'nowhere';
  it('is automated', () => expect(full(GORGER)).toBe(true));
  it('a Vampire creature card discarded goes to exile and may be cast for its mana cost: it ends on the battlefield, one land tapped', () => {
    const { s, asked } = discard(start(['Test Nightling']), 'Test Nightling', true);
    expect(asked).toBe(1);
    expect(where(s, 'Test Nightling')).toBe('battlefield');
    expect(findAll(s, 'Plains', 'battlefield').filter((id) => s.objects[id]!.tapped).length).toBe(1);
  });
  it('declining the madness cast puts it into the graveyard', () => {
    const { s } = discard(start(['Test Nightling']), 'Test Nightling', false);
    expect(where(s, 'Test Nightling')).toBe('graveyard');
  });
  it('a card that is no Vampire, and a Vampire with no Gorger on the battlefield, have no madness: straight to the graveyard, nothing asked (the negative cases)', () => {
    const ox = discard(start(['Test Ox']), 'Test Ox', true);
    expect(ox.asked).toBe(0);
    expect(where(ox.s, 'Test Ox')).toBe('graveyard');
    const none = discard(start(['Test Nightling'], false), 'Test Nightling', true);
    expect(none.asked).toBe(0);
    expect(where(none.s, 'Test Nightling')).toBe('graveyard');
  });
  it('ruling: a Gorger discarded from the hand does not give itself madness', () => {
    const { s, asked } = discard(start(['Test Gorger'], false), 'Test Gorger', true);
    expect(asked).toBe(0);
    expect(where(s, 'Test Gorger')).toBe('graveyard');
  });
});

// ---- Strict Proctor ----------------------------------------------------------------------------------------------------------------------------------------------
// Rulings 2021-04-16: "Effects that modify how a creature enters the battlefield are not triggered abilities and are not affected by Strict Proctor's ability."; "Abilities that
// trigger when something else causes an ability to trigger will always go on the stack after the ability that caused them to trigger. ... Strict Proctor's ability will always
// resolve before the triggered ability that caused it to trigger does." CR 603.2, 603.6a, 603.3b.

const PROCTOR = card('Test Proctor', 'Creature — Spirit Cleric', 'Flying\nWhenever a permanent entering causes a triggered ability to trigger, counter that ability unless its controller pays {2}.', { pt: ['1', '3'] });
const WARDEN = card('Test Warden', 'Creature — Human Cleric', 'Whenever another creature enters, you gain 1 life.', { pt: ['1', '1'] });
const HEALER = card('Test Healer', 'Creature — Human', 'When this creature enters, you gain 3 life.', { pt: ['1', '1'] });
const CHANTER = card('Test Chanter', 'Creature — Human', 'Whenever you cast a spell, you gain 5 life.', { pt: ['1', '1'] });

describe('CR 603.2, 603.6a: "Whenever a permanent entering causes a triggered ability to trigger, counter that ability unless its controller pays {2}."', () => {
  const defs = [PROCTOR, WARDEN, HEALER, CHANTER, OX];
  const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
  const start = (lands: number, extra: string[] = []): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Proctor', ...Array.from({ length: lands }, () => 'Plains')], hand: ['Test Healer'] }, p2: { battlefield: ['Test Warden', ...extra] } } });
  /** p1 casts the Healer (free); every "pay {2}?" is answered with `pay`. Returns who was asked. */
  const enter = (s0: GameState, pay: boolean): { s: GameState; asked: PlayerId[] } => {
    const asked: PlayerId[] = [];
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Healer', 'hand', 'p1') });
    for (let guard = 0; guard < 200 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'yesNo') { asked.push(p.player); s = answer(s, { kind: 'yesNo', yes: pay }); }
      else s = drive(s, {});
    }
    return { s, asked };
  };
  it('is automated', () => expect(full(PROCTOR)).toBe(true));
  it('the entering creature\'s own ability and another permanent\'s "whenever a creature enters" are both countered when their controllers do not pay', () => {
    const s0 = start(0);
    const { s } = enter(s0, false);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1'));
    expect(lifeOf(s, 'p2')).toBe(lifeOf(s0, 'p2'));
  });
  it('each ability\'s own controller is asked; the one who pays {2} keeps the ability (p1 has two lands, p2 has none)', () => {
    const s0 = start(2);
    const { s, asked } = enter(s0, true);
    expect(asked).toContain('p1');
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1') + 3);
    expect(lifeOf(s, 'p2')).toBe(lifeOf(s0, 'p2'));
    expect(findAll(s, 'Plains', 'battlefield').filter((id) => s.objects[id]!.tapped).length).toBe(2);
  });
  it('CR 603.7 (review): a delayed triggered ability a permanent entering makes trigger is countered too unless its controller pays', () => {
    const RITE = card('Test Rite', 'Sorcery', 'Until end of turn, whenever a creature enters, you gain 5 life.');
    const BEAR = card('Test Rite Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
    const s0 = mpScenario({ players: 4, defs: [...defs, RITE, BEAR], zones: { p1: { battlefield: ['Test Proctor'], hand: ['Test Rite', 'Test Rite Bear'] } } });
    const life = s0.players.find((p) => p.id === 'p1')!.life;
    const s = castFree(castFree(s0, 'Test Rite'), 'Test Rite Bear', { yes: [true] });
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(life); // no mana to pay {2}: countered
  });
  it('an ability that triggers for another reason (casting the spell) is not touched (the negative case)', () => {
    const s0 = start(0, ['Test Chanter']);
    const t0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Proctor', 'Test Chanter'], hand: ['Test Healer'] } } });
    const { s } = enter(t0, false);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(t0, 'p1') + 5); // the cast trigger resolved; the Healer's own enters trigger was countered
    void s0;
  });
});

// ---- Firesong and Sunspeaker -------------------------------------------------------------------------------------------------------------------------------------
// Rulings 2018-04-27: "A spell causes you to gain life if its cost or effect instructs you to gain life ... If a spell's cost or effect instructs a source with lifelink you
// control to deal damage, that spell causes that life gain as well."; "If a white instant or sorcery spell you don't control causes you to gain life, [the] last ability
// triggers."; "[It] doesn't trigger if a triggered ability of a white instant or sorcery spell or card causes you to gain life". CR 119.3, 702.15b.

const SUN = card('Test Sunspeaker', 'Legendary Creature — Minotaur Cleric', 'Red instant and sorcery spells you control have lifelink.\nWhenever a white instant or sorcery spell causes you to gain life, Test Sunspeaker deals 3 damage to target creature or player.', { pt: ['4', '6'], colors: ['R', 'W'] });
const BALM = card('Test Balm', 'Sorcery', 'You gain 3 life.', { colors: ['W'] });
const MOSS = card('Test Moss', 'Sorcery', 'You gain 3 life.', { colors: ['G'] });
const HELIX = card('Test Helix', 'Instant', 'Test Helix deals 2 damage to target creature.', { colors: ['R', 'W'] });
const SPARK = card('Test Spark', 'Instant', 'Test Spark deals 2 damage to target creature.', { colors: ['R'] });
const GIFT = card('Test Gift', 'Instant', 'Target player gains 2 life.', { colors: ['W'] });
const NUN = card('Test Nun', 'Creature — Human Cleric', 'When this creature enters, you gain 2 life.', { pt: ['1', '1'], colors: ['W'] });
const BIGOX = card('Test Big Ox', 'Creature — Ox', '', { pt: ['2', '9'] });

describe('CR 119.3, 702.15b: "Whenever a white instant or sorcery spell causes you to gain life, this creature deals 3 damage to target creature or player."', () => {
  const defs = [SUN, BALM, MOSS, HELIX, SPARK, GIFT, NUN, BIGOX];
  const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Sunspeaker'], hand: ['Test Balm', 'Test Moss', 'Test Helix', 'Test Spark', 'Test Nun'] }, p2: { battlefield: ['Test Big Ox'], hand: ['Test Gift'] } } });
  /** `who` casts `name` (its own target, if any, is `target`); every later target choice (the trigger's) is player p3. Returns the number of times the trigger asked for its target. */
  const cast = (s0: GameState, who: PlayerId, name: string, target?: { kind: 'object' | 'player'; id: string }): { s: GameState; triggered: number } => {
    let triggered = 0;
    let s = s0;
    if (who !== 'p1') for (let guard = 0; guard < 8 && s.pending?.kind === 'priority' && s.pending.player !== who; guard++) s = pass(s);
    s = act(s, { type: 'cast', player: who, card: find(s, name, 'hand', who) });
    let own = target;
    for (let guard = 0; guard < 200 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseTargets') {
        if (own !== undefined) { s = answer(s, { kind: 'chooseTargets', targets: [own] as never }); own = undefined; }
        else { triggered++; s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p3' }] as never }); }
      } else s = drive(s, {});
    }
    return { s, triggered };
  };
  it('is automated', () => expect(full(SUN)).toBe(true));
  it('a white sorcery of yours that gains you life: 3 damage to the target; a green one: nothing (the negative case)', () => {
    const s0 = start();
    const white = cast(s0, 'p1', 'Test Balm');
    expect(white.triggered).toBe(1);
    expect(lifeOf(white.s, 'p3')).toBe(lifeOf(s0, 'p3') - 3);
    expect(lifeOf(white.s, 'p1')).toBe(lifeOf(s0, 'p1') + 3);
    const green = cast(s0, 'p1', 'Test Moss');
    expect(green.triggered).toBe(0);
    expect(lifeOf(green.s, 'p3')).toBe(lifeOf(s0, 'p3'));
  });
  it('ruling: a red and white spell of yours has lifelink, and its damage gaining you life triggers it; a red-only spell gains the life but does not trigger', () => {
    const s0 = start();
    const ox = find(s0, 'Test Big Ox', 'battlefield');
    const helix = cast(s0, 'p1', 'Test Helix', { kind: 'object', id: ox });
    expect(lifeOf(helix.s, 'p1')).toBe(lifeOf(s0, 'p1') + 2);
    expect(helix.triggered).toBe(1);
    const spark = cast(s0, 'p1', 'Test Spark', { kind: 'object', id: ox });
    expect(lifeOf(spark.s, 'p1')).toBe(lifeOf(s0, 'p1') + 2);
    expect(spark.triggered).toBe(0);
  });
  it('ruling: a white instant another player controls that makes you gain life triggers it', () => {
    const s0 = start();
    const gift = cast(s0, 'p2', 'Test Gift', { kind: 'player', id: 'p1' });
    expect(lifeOf(gift.s, 'p1')).toBe(lifeOf(s0, 'p1') + 2);
    expect(gift.triggered).toBe(1);
  });
  it('ruling (review): a white instant that has your lifelink creature deal damage causes that gain; the same creature\'s own ability dealing damage does not', () => {
    const LINKER = card('Test Linker', 'Creature — Cat', 'Lifelink\n{0}: ~ deals 1 damage to target creature.', { pt: ['2', '5'] });
    const SMITE = card('Test Smite', 'Instant', 'Target creature deals damage to itself equal to its power.', { colors: ['W'] });
    const s0 = mpScenario({ players: 4, defs: [...defs, LINKER, SMITE], zones: { p1: { battlefield: ['Test Sunspeaker', 'Test Linker'], hand: ['Test Smite'] }, p2: { battlefield: ['Test Big Ox'] } } });
    const linker = find(s0, 'Test Linker', 'battlefield');
    const ox = find(s0, 'Test Big Ox', 'battlefield');
    const s = castFree(s0, 'Test Smite', { targets: [[linker], [ox]] });
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(s0.players.find((p) => p.id === 'p1')!.life + 2);
    expect(dmg(s, ox)).toBe(3);
    const t = settle(act(s0, { type: 'activate', player: 'p1', source: linker, ability: 'p:0:1' } as never), { targets: [[ox]] });
    expect(t.players.find((p) => p.id === 'p1')!.life).toBe(s0.players.find((p) => p.id === 'p1')!.life + 1);
    expect(dmg(t, ox)).toBe(1); // the gain came from an ability, not from a spell: no trigger, only the 1 damage
  });
  it('ruling: a white creature\'s triggered ability gaining you life does not trigger it (the negative case)', () => {
    const s0 = start();
    const nun = cast(s0, 'p1', 'Test Nun');
    expect(lifeOf(nun.s, 'p1')).toBe(lifeOf(s0, 'p1') + 2);
    expect(nun.triggered).toBe(0);
  });
});

// ---- Araumi of the Dead Tide -------------------------------------------------------------------------------------------------------------------------------------
// Rulings 2020-11-10: "Exiling the card with encore is a cost to activate the ability."; "Opponents who have left the game aren't counted when determining how many tokens to
// create." CR 602.2b, 601.2b-h: the total cost is determined as the ability is activated (the number of opponents you have then, CR 102.2-102.3, 800.4a); CR 702.141a encore.

const ARAUMI = card('Test Tide Caller', 'Legendary Creature — Merfolk Wizard', '{T}, Exile cards from your graveyard equal to the number of opponents you have: Target creature card in your graveyard gains encore until end of turn. The encore cost is equal to its mana cost.', { cost: '{1}', pt: ['1', '3'] });
const TIDE_OGRE = card('Test Tide Ogre', 'Creature — Ogre', '', { cost: '{2}', pt: ['3', '3'] });
const TIDE_RELIC = card('Test Tide Relic', 'Artifact', '', { cost: '{1}' });

describe('CR 118.3, 602.2b, 702.141a, 118.9: "{T}, Exile cards from your graveyard equal to the number of opponents you have: Target creature card in your graveyard gains encore until end of turn. The encore cost is equal to its mana cost."', () => {
  const defs = [ARAUMI, TIDE_OGRE, TIDE_RELIC];
  const start = (relics: number, players = 4): GameState => mpScenario({ players, defs, zones: { p1: { battlefield: ['Test Tide Caller', 'Plains', 'Plains'], graveyard: ['Test Tide Ogre', ...Array.from({ length: relics }, () => 'Test Tide Relic')] } } });
  const offered = (s: GameState, source: ObjectId): boolean => legalActions(s, 'p1').some((a) => a.action.type === 'activate' && (a.action as { source?: ObjectId }).source === source);
  const caller = (s: GameState): ObjectId => find(s, 'Test Tide Caller', 'battlefield');
  const activate = (s0: GameState, script: Script): GameState => settle(act(s0, { type: 'activate', player: 'p1', source: caller(s0), ability: 'p:0:0' } as never), script);
  const relicsOnly = (options: ObjectId[], s: GameState): ObjectId[] => { const relics = findAll(s, 'Test Tide Relic', 'graveyard'); return options.filter((id) => relics.includes(id)); };
  it('is automated', () => expect(full(ARAUMI)).toBe(true));
  it('three opponents: three cards are exiled from your graveyard, the creature card gains encore for its mana cost, and encore makes one token for each opponent', () => {
    const s0 = start(3);
    const ogre = find(s0, 'Test Tide Ogre', 'graveyard', 'p1');
    expect(offered(s0, ogre)).toBe(false); // no encore before the ability resolved
    const s = activate(s0, { targets: [[ogre]], objects: [relicsOnly] });
    expect(findAll(s, 'Test Tide Relic', 'exile').length).toBe(3);
    expect(s.zones.graveyard.p1).toEqual([ogre]);
    expect(offered(s, ogre)).toBe(true);
    const t = settle(act(s, { type: 'activate', player: 'p1', source: ogre, ability: legalActions(s, 'p1').map((a) => a.action as { type: string; source?: ObjectId; ability?: string }).find((a) => a.type === 'activate' && a.source === ogre)!.ability } as never));
    expect(mine(t, 'Test Tide Ogre', 'p1').length).toBe(3);
    expect(mine(t, 'Plains', 'p1').every((id) => t.objects[id]!.tapped)).toBe(true); // its mana cost {2} was paid
  });
  it('the cost needs that many cards: with the creature card and one other card only (two cards, three opponents) the ability is not offered (the negative case)', () => {
    const s0 = start(1);
    expect(offered(s0, caller(s0))).toBe(false);
    expect(offered(start(2), caller(start(2)))).toBe(true); // the target itself may be among the three
  });
  it('two opponents (a three-player game): two cards are exiled', () => {
    const s0 = start(3, 3);
    const ogre = find(s0, 'Test Tide Ogre', 'graveyard', 'p1');
    const s = activate(s0, { targets: [[ogre]], objects: [(o, g) => relicsOnly(o, g).slice(0, 2)] });
    expect(findAll(s, 'Test Tide Relic', 'exile').length).toBe(2);
    expect(offered(s, ogre)).toBe(true);
  });
  it('CR 800.4a, 102.3: an opponent who left the game is not counted: after one of three opponents conceded, two cards are exiled', () => {
    const s0 = concede(start(3), 'p4').state;
    const ogre = find(s0, 'Test Tide Ogre', 'graveyard', 'p1');
    const s = activate(s0, { targets: [[ogre]], objects: [(o, g) => relicsOnly(o, g).slice(0, 2)] });
    expect(findAll(s, 'Test Tide Relic', 'exile').length).toBe(2);
    expect(offered(s, ogre)).toBe(true);
  });
  it('fails closed: the same cost on a spell or on a mana ability is not automated (only an activated ability works the number out)', () => {
    expect(full(card('Test Tide Rite', 'Sorcery', 'As an additional cost to cast this spell, exile cards from your graveyard equal to the number of opponents you have.\nDraw a card.'))).toBe(false);
    expect(full(card('Test Tide Stone', 'Artifact', '{T}, Exile cards from your graveyard equal to the number of opponents you have: Add {C}.'))).toBe(false);
  });
  it('ruling: a creature card exiled to pay the cost gains nothing (the ability has no legal target as it resolves)', () => {
    const s0 = start(2);
    const ogre = find(s0, 'Test Tide Ogre', 'graveyard', 'p1');
    const s = activate(s0, { targets: [[ogre]], objects: [(o) => o] });
    expect(s.objects[ogre]?.zone ?? 'exile').toBe('exile');
    expect(s.zones.graveyard.p1!.length).toBe(0);
  });
});

// ---- Sarulf, Realm Eater -----------------------------------------------------------------------------------------------------------------------------------------
// Rulings 2021-02-05: "If Sarulf doesn't have any +1/+1 counters on it as your upkeep begins, its last ability won't trigger at all."; "Choosing to remove all the +1/+1 counters
// on Sarulf won't affect any other counters it may have."; "If you do remove +1/+1 counters, you must remove all of them."; "You choose whether to remove +1/+1 counters as the
// last ability is resolving. If you do, the appropriate permanents are then exiled." CR 603.4 (intervening if), 122.1, 608.2c.

const REALM_WOLF = card('Test Realm Wolf', 'Legendary Creature — Wolf', 'At the beginning of your upkeep, if ~ has one or more +1/+1 counters on it, you may remove all of them. If you do, exile each other nonland permanent with mana value less than or equal to the number of counters removed this way.', { cost: '{3}', pt: ['3', '3'] });
const REALM_TWO = card('Test Realm Relic', 'Artifact', '', { cost: '{2}' });
const REALM_THREE = card('Test Realm Idol', 'Enchantment', '', { cost: '{3}' });
const REALM_FOUR = card('Test Realm Giant', 'Creature — Giant', '', { cost: '{4}', pt: ['4', '4'] });

describe('CR 603.4, 122.1, 608.2c: "At the beginning of your upkeep, if ~ has one or more +1/+1 counters on it, you may remove all of them. If you do, exile each other nonland permanent with mana value less than or equal to the number of counters removed this way."', () => {
  const defs = [REALM_WOLF, REALM_TWO, REALM_THREE, REALM_FOUR];
  /** p1's second upkeep (turn 5 of a four-player game), the Wolf with the given counters. */
  const upkeep = (plus: number, charge = 0): GameState => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Realm Wolf', 'Test Realm Idol', 'Plains'] }, p2: { battlefield: ['Test Realm Relic', 'Test Realm Giant', 'Plains'] }, p3: { battlefield: ['Test Realm Idol'] } },
      setup: (s) => { const w = s.objects[find(s, 'Test Realm Wolf', 'battlefield')]!; w.counters = { ...(plus > 0 ? { '+1/+1': plus } : {}), ...(charge > 0 ? { charge } : {}) }; } });
    return advanceTo(s0, 5, 'upkeep');
  };
  const left = (s: GameState, name: string): number => findAll(s, name, 'battlefield').length;
  it('is automated', () => expect(full(REALM_WOLF)).toBe(true));
  it('three counters removed: every other nonland permanent with mana value 3 or less is exiled (yours too), the 4-drop, the lands and the Wolf stay; other counters stay on it (ruling)', () => {
    const s0 = upkeep(3, 2);
    expect(s0.zones.stack.length).toBe(1);
    const s = settle(s0, { yes: [true] });
    const wolf = find(s, 'Test Realm Wolf', 'battlefield');
    expect(s.objects[wolf]!.counters['+1/+1'] ?? 0).toBe(0);
    expect(s.objects[wolf]!.counters['charge']).toBe(2);
    expect([left(s, 'Test Realm Relic'), left(s, 'Test Realm Idol'), left(s, 'Test Realm Giant')]).toEqual([0, 0, 1]);
    expect(findAll(s, 'Test Realm Idol', 'exile').length).toBe(2);
    expect(mine(s, 'Plains', 'p1').length + mine(s, 'Plains', 'p2').length).toBe(2);
  });
  it('two counters: only mana value 2 or less goes (the number removed, not a fixed one)', () => {
    const s = settle(upkeep(2), { yes: [true] });
    expect([left(s, 'Test Realm Relic'), left(s, 'Test Realm Idol'), left(s, 'Test Realm Giant')]).toEqual([0, 2, 1]);
  });
  it('declining removes nothing and exiles nothing (the negative case)', () => {
    const s = settle(upkeep(3), { yes: [false] });
    expect(s.objects[find(s, 'Test Realm Wolf', 'battlefield')]!.counters['+1/+1']).toBe(3);
    expect([left(s, 'Test Realm Relic'), left(s, 'Test Realm Idol'), left(s, 'Test Realm Giant')]).toEqual([1, 2, 1]);
  });
  it('ruling: with no +1/+1 counter as the upkeep begins the ability does not trigger, even with other counters on it', () => {
    const s0 = upkeep(0, 2);
    expect(s0.zones.stack.length).toBe(0);
  });
  it('fails closed: "remove all of them" with no such intervening if, or after a condition about something else, is not automated', () => {
    for (const text of [
      'At the beginning of your upkeep, you may remove all of them. If you do, draw a card.',
      'At the beginning of your upkeep, if you control three or more artifacts, you may remove all of them. If you do, draw a card.',
      'At the beginning of your upkeep, if enchanted creature has one or more +1/+1 counters on it, you may remove all of them. If you do, draw a card.',
    ]) expect(full(card('Test Realm Neg', 'Enchantment — Aura', text)), text).toBe(false);
  });
});
