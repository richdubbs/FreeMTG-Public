/**
 * edh-b-26 (Commander group B, part 2, 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), in four-player games. CR cites checked against the Comprehensive Rules of 2026-09-25. Scryfall rulings quoted at each group.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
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

// ---- Weaver of Lies ---------------------------------------------------------------------------------------------------------------------------------------------
// No rulings on Scryfall. CR 702.37a-b: megamorph is a variant of the morph ability; CR 708.2: a face-down permanent is a 2/2 creature with no text, name, subtypes or mana cost.

const TURNER = card('Test Turner', 'Creature — Shapeshifter', 'Morph {4}\n{0}: Turn any number of target creatures with morph abilities other than this creature face down.', { pt: ['3', '3'] });
const MORPHER = card('Test Morpher', 'Creature — Beast', 'Morph {1}', { pt: ['5', '5'] });
const MEGA = card('Test Megamorpher', 'Creature — Beast', 'Megamorph {1}', { pt: ['4', '4'] });
const OX = card('Test Ox', 'Creature — Ox', '', { pt: ['2', '3'] });

describe('CR 702.37a-b, 708.2, 109.2, 115.1: "turn any number of target creatures with morph abilities other than this creature face down."', () => {
  const defs = [TURNER, MORPHER, MEGA, OX];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Turner', 'Test Morpher'] }, p2: { battlefield: ['Test Megamorpher', 'Test Ox'] } } });
  const activate = (s: GameState, targets: ObjectId[]): GameState => {
    const src = find(s, 'Test Turner', 'battlefield');
    const key = legalActions(s, 'p1').filter((l) => l.kind === 'activate' && l.object === src).map((l) => (l.action as { ability: string }).ability)[0]!;
    return settle(act(s, { type: 'activate', player: 'p1', source: src, ability: key } as never), { targets: [targets] });
  };
  it('is automated', () => expect(full(TURNER)).toBe(true));
  it('creatures with morph or megamorph (any player\'s) are turned face down: 2/2 creatures with no name', () => {
    const s0 = start();
    const [morpher, mega] = [find(s0, 'Test Morpher', 'battlefield'), find(s0, 'Test Megamorpher', 'battlefield')];
    const s = activate(s0, [morpher, mega]);
    for (const id of [morpher, mega]) { expect(s.objects[id]!.faceDown).toBe(true); expect(powerOf(s, id)).toBe(2); }
    expect(s.objects[find(s0, 'Test Turner', 'battlefield')]!.faceDown).toBe(false);
  });
  it('a creature with no morph ability and the source itself (it has morph) are no targets (the negative cases); no target at all is allowed', () => {
    const s0 = start();
    expect(() => activate(s0, [find(s0, 'Test Ox', 'battlefield')])).toThrow();
    expect(() => activate(s0, [find(s0, 'Test Turner', 'battlefield')])).toThrow();
    const s = activate(s0, []);
    expect(s.objects[find(s0, 'Test Morpher', 'battlefield')]!.faceDown).toBe(false);
  });
});

// ---- Skyclave Shade ---------------------------------------------------------------------------------------------------------------------------------------------
// Rulings (2020-09-25): "You must follow the normal timing permissions and restrictions for Skyclave Shade when casting it with the permission of its landfall ability. You must pay
// its mana cost"; "After you cast Skyclave Shade from your graveyard, it's considered a new object, and the permission from its landfall ability won't apply to it again even if it
// returns to your graveyard later in the turn."; "Skyclave Shade's landfall ability triggers only if it's in your graveyard immediately after the land enters the battlefield."

const SHADE = card('Test Shade', 'Creature — Shade', "Whenever a land you control enters, if this card is in your graveyard and it's your turn, you may cast it from your graveyard this turn.", { cost: '{B}', pt: ['3', '1'] });
const SLAY = card('Test Slay', 'Instant', 'Destroy target creature.');

describe('CR 113.6m, 601.3, 611.2a, 400.7: "Whenever a land you control enters, if this card is in your graveyard and it\'s your turn, you may cast it from your graveyard this turn."', () => {
  const defs = [SHADE, SLAY];
  const start = (where: 'graveyard' | 'hand'): GameState => mpScenario({ players: 4, cards: ['Swamp'], defs, zones: { p1: { hand: ['Swamp', 'Test Slay', ...(where === 'hand' ? ['Test Shade'] : [])], battlefield: ['Swamp'], ...(where === 'graveyard' ? { graveyard: ['Test Shade'] } : {}) } } });
  const playLand = (s: GameState): GameState => settle(act(s, { type: 'playLand', player: 'p1', card: find(s, 'Swamp', 'hand', 'p1') } as never));
  const castFromGy = (s: GameState): GameState => settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Shade', 'graveyard', 'p1') }));
  it('is automated, as a trigger that functions in the graveyard', () => {
    expect(full(SHADE)).toBe(true);
    expect(JSON.stringify(SHADE.faces[0]!.abilities[0])).toContain('"zone":["graveyard"]');
  });
  it('before a land entered it cannot be cast from the graveyard (the negative case); after your land entered it can, for its mana cost', () => {
    const s0 = start('graveyard');
    expect(() => castFromGy(s0)).toThrow();
    let s = playLand(s0);
    s = castFromGy(s);
    expect(mine(s, 'Test Shade', 'p1')).toHaveLength(1);
    expect(findAll(s, 'Swamp', 'battlefield').filter((id) => s.objects[id]!.tapped)).toHaveLength(1);
  });
  it('the permission ends with the turn (CR 611.2a)', () => {
    let s = playLand(start('graveyard'));
    for (let guard = 0; guard < 400 && !(s.turn.number === 5 && s.turn.step === 'main1'); guard++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, {});
    expect(() => castFromGy(s)).toThrow();
  });
  it('the card it becomes is a new object: back in the graveyard the same turn, it is not castable again without another land (ruling)', () => {
    let s = castFromGy(playLand(start('graveyard')));
    const shade = find(s, 'Test Shade', 'battlefield');
    s = castFree(s, 'Test Slay', { targets: [[shade]] });
    expect(findAll(s, 'Test Shade', 'graveyard')).toHaveLength(1);
    expect(() => castFromGy(s)).toThrow();
  });
  it('a land entering while the card is not in the graveyard gives nothing later (ruling: it triggers only from the graveyard)', () => {
    let s = playLand(start('hand'));
    expect(s.zones.stack.length).toBe(0);
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Shade', 'hand', 'p1') }));
    const shade = find(s, 'Test Shade', 'battlefield');
    s = castFree(s, 'Test Slay', { targets: [[shade]] });
    expect(() => castFromGy(s)).toThrow();
  });
});

// ---- Giant Slug -------------------------------------------------------------------------------------------------------------------------------------------------
// Ruling (2004-10-04): "When the ability resolves, it creates another ability that triggers at the beginning of your next upkeep. When that ability resolves, you choose a basic
// land type."

const SLUG = card('Test Slug', 'Creature — Slug', '{0}: At the beginning of your next upkeep, choose a basic land type. This creature gains landwalk of the chosen type until the end of that turn.', { pt: ['1', '1'] });
const SLUG_BAD = card('Test Sluggish', 'Creature — Slug', '{0}: This creature gains flying until the end of that turn.', { pt: ['1', '1'] });

describe('CR 603.7a, 611.2a, 702.14a: "At the beginning of your next upkeep, choose a basic land type. This creature gains landwalk of the chosen type until the end of that turn."', () => {
  const defs = [SLUG, SLUG_BAD];
  const walks = (s: GameState, id: ObjectId): string[] => getChars(s, id).keywords.filter((k) => k.keyword === 'landwalk').map((k) => JSON.stringify(k));
  it('is automated; outside a delayed trigger "that turn" names no turn and the sentence stays manual (the negative case)', () => { expect(full(SLUG)).toBe(true); expect(full(SLUG_BAD)).toBe(false); });
  it('nothing is chosen as the ability resolves; at your next upkeep you choose a type and it has that landwalk until that turn ends (ruling)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Slug'] } } });
    const slug = find(s0, 'Test Slug', 'battlefield');
    let s = settle(act(s0, { type: 'activate', player: 'p1', source: slug, ability: 'p:0:0' } as never));
    expect(walks(s, slug)).toHaveLength(0);
    let asked = 0;
    for (let guard = 0; guard < 400 && !(s.turn.number === 5 && s.turn.step === 'draw'); guard++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseName' && s.turn.number === 5) { asked++; expect(s.turn.step).toBe('upkeep'); s = answer(s, { kind: 'chooseName', name: 'Island' } as never); }
      else s = drive(s, {});
    }
    expect(asked).toBe(1);
    expect(walks(s, slug)).toHaveLength(1);
    expect(walks(s, slug)[0]).toMatch(/"quality":"island"/);
    for (let guard = 0; guard < 400 && s.turn.number === 5; guard++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, {});
    expect(walks(s, slug)).toHaveLength(0); // the turn ended
  });
  it('the same choice made right away ("Choose a basic land type. ~ gains landwalk of the chosen type until end of turn.") gives the landwalk of the type chosen (it gave nothing before this round: the choice was stored under another name)', () => {
    const NOW = card('Test Quick Slug', 'Creature — Slug', '{0}: Choose a basic land type. This creature gains landwalk of the chosen type until end of turn.', { pt: ['1', '1'] });
    const s0 = mpScenario({ players: 4, defs: [NOW], zones: { p1: { battlefield: ['Test Quick Slug'] } } });
    const id = find(s0, 'Test Quick Slug', 'battlefield');
    let s = act(s0, { type: 'activate', player: 'p1', source: id, ability: 'p:0:0' } as never);
    for (let guard = 0; guard < 30 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) { const p = s.pending!; s = p.kind === 'priority' ? pass(s) : p.kind === 'chooseName' ? answer(s, { kind: 'chooseName', name: 'Forest' } as never) : drive(s, {}); }
    expect(walks(s, id)).toHaveLength(1);
    expect(walks(s, id)[0]).toMatch(/"quality":"forest"/);
  });
});

// ---- Ultra Magnus, Armored Carrier ------------------------------------------------------------------------------------------------------------------------------
// No ruling about the formidable ability itself (the 2022-10-14 rulings are about convert, More Than Meets the Eye and living metal). CR 208.1, 608.2c, 608.2h: the total power of
// the creatures the first instruction named, read as the condition is checked.

const CAPTAIN = card('Test Captain', 'Creature — Soldier', 'Whenever this creature attacks, attacking creatures you control gain indestructible until end of turn. If those creatures have total power 8 or greater, you gain 5 life.', { pt: ['4', '4'] });
const BRUTE = card('Test Brute', 'Creature — Ogre', '', { pt: ['4', '4'] });
const GIANT = card('Test Giant', 'Creature — Giant', '', { pt: ['9', '9'] });

describe('CR 208.1, 608.2c, 608.2h: "attacking creatures you control gain indestructible until end of turn. If those creatures have total power 8 or greater, ..."', () => {
  const defs = [CAPTAIN, BRUTE, GIANT, OX];
  const attack = (others: string[], home: string[] = []): { s0: GameState; s: GameState; ids: ObjectId[] } => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Captain', ...others, ...home] } } });
    const ids = [find(s0, 'Test Captain', 'battlefield'), ...others.map((n) => find(s0, n, 'battlefield'))];
    let s = s0;
    let declared = false;
    for (let guard = 0; guard < 200 && s.turn.step !== 'declareBlockers' && s.turn.number === 1; guard++) {
      const p = s.pending!;
      if (p.kind === 'declareAttackers') { s = answer(s, { kind: 'declareAttackers', attacks: ids.map((attacker) => ({ attacker, defender: 'p2' })) }); declared = true; }
      else if (p.kind === 'priority') { if (declared && s.zones.stack.length === 0) break; s = pass(s); }
      else s = drive(s, {});
    }
    return { s0, s, ids };
  };
  const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
  const indestructible = (s: GameState, id: ObjectId): boolean => getChars(s, id).keywords.some((k) => k.keyword === 'indestructible');
  it('is automated', () => expect(full(CAPTAIN)).toBe(true));
  it('4 + 4 attacking: the attackers are indestructible and the total is 8: the bonus happens', () => {
    const { s0, s, ids } = attack(['Test Brute']);
    for (const id of ids) expect(indestructible(s, id)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1') + 5);
  });
  it('4 + 2 attacking with a 9/9 at home: only THOSE (attacking) creatures count: 6, no bonus (the negative case); the 9/9 is not indestructible', () => {
    const { s0, s, ids } = attack(['Test Ox'], ['Test Giant']);
    for (const id of ids) expect(indestructible(s, id)).toBe(true);
    expect(indestructible(s, find(s, 'Test Giant', 'battlefield'))).toBe(false);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1'));
  });
});

// ---- Skophos Maze-Warden ----------------------------------------------------------------------------------------------------------------------------------------
// No rulings on Scryfall. CR 113.7a: the source of an ability is the object that generated it; CR 603.2: the ability triggers as the creature becomes a target.

const WARDEN = card('Test Warden', 'Creature — Minotaur', 'Whenever another creature becomes the target of an ability of a land you control named Test Labyrinth, you may have this creature fight that creature.', { pt: ['3', '4'] });
const LABYRINTH = card('Test Labyrinth', 'Land', '{0}: Tap target creature.');
const DECOY = card('Test Decoy Maze', 'Land', '{0}: Tap target creature.');

describe('CR 113.7a, 115.1, 603.2, 701.14a: "Whenever another creature becomes the target of an ability of a land you control named <name>, you may have this creature fight that creature."', () => {
  const defs = [WARDEN, LABYRINTH, DECOY, OX];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Warden', 'Test Labyrinth', 'Test Decoy Maze'] }, p2: { battlefield: ['Test Ox', 'Test Labyrinth'] } } });
  const use = (s: GameState, land: ObjectId, who: PlayerId, target: ObjectId, yes: boolean): { s: GameState; asked: number } => {
    let asked = 0;
    let t = act(s, { type: 'activate', player: who, source: land, ability: 'p:0:0' } as never);
    for (let guard = 0; guard < 80 && (t.zones.stack.length > 0 || t.pending?.kind !== 'priority'); guard++) {
      const p = t.pending!;
      if (p.kind === 'priority') t = pass(t);
      else if (p.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] as never });
      else if (p.kind === 'yesNo') { asked++; t = answer(t, { kind: 'yesNo', yes }); }
      else t = drive(t, {});
    }
    return { s: t, asked };
  };
  it('is automated', () => expect(full(WARDEN)).toBe(true));
  it('your land of that name targets another creature: you may have the Warden fight it (3 damage to the Ox, 2 to the Warden)', () => {
    const s0 = start();
    const [warden, ox] = [find(s0, 'Test Warden', 'battlefield'), find(s0, 'Test Ox', 'battlefield')];
    const { s, asked } = use(s0, find(s0, 'Test Labyrinth', 'battlefield', 'p1'), 'p1', ox, true);
    expect(asked).toBe(1);
    expect(onBf(s, ox)).toBe(false); // a 2/3 dealt 3
    expect(dmg(s, warden)).toBe(2);
  });
  it('a land of yours with another name, or the Warden itself as the target, triggers nothing (the negative cases)', () => {
    const s0 = start();
    const [warden, ox] = [find(s0, 'Test Warden', 'battlefield'), find(s0, 'Test Ox', 'battlefield')];
    expect(use(s0, find(s0, 'Test Decoy Maze', 'battlefield'), 'p1', ox, true).asked).toBe(0);
    const self = use(s0, find(s0, 'Test Labyrinth', 'battlefield', 'p1'), 'p1', warden, true);
    expect(self.asked).toBe(0);
    expect(self.s.objects[warden]!.tapped).toBe(true);
  });
});

// ---- Mysterious Limousine ----------------------------------------------------------------------------------------------------------------------------------------
// No rulings on Scryfall. CR 610.3: an exile "until" an event returns the card when the event happens; CR 610.3a-b: nothing is exiled when the source has already left;
// CR 607.2a: "exiled with ~" names the cards this object's own instruction exiled; CR 608.2c, 608.2h: "this way" asks what the instruction right before did, read as the
// object last existed; CR 111.8: a token put into exile ceases to exist (it was still put into exile); CR 110.2a: a card returns under its owner's control.

const LIMO = card('Test Limo', 'Artifact Creature — Construct', '{0}: Exile up to one other target creature until this creature leaves the battlefield. If a creature is put into exile this way, return each other card exiled with this creature to the battlefield under its owner\'s control.', { pt: ['4', '4'] });
const BEARMAKER = card('Test Bearmaker', 'Sorcery', 'Create a 2/2 green Bear creature token.');
const HOUND = card('Test Hound', 'Creature — Dog', '', { pt: ['1', '1'] });

describe('CR 610.3, 607.2a, 608.2c, 608.2h: "exile up to one other target creature until ~ leaves the battlefield. If a creature is put into exile this way, return each other card exiled with ~ to the battlefield under its owner\'s control."', () => {
  const defs = [LIMO, SLAY, OX, HOUND, BEARMAKER];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Limo'], hand: ['Test Slay', 'Test Bearmaker'] }, p2: { battlefield: ['Test Ox'] }, p3: { battlefield: ['Test Hound'] } } });
  const ride = (s: GameState, targets: ObjectId[]): GameState => settle(act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Limo', 'battlefield'), ability: 'p:0:0' } as never), { targets: [targets] });
  const inExile = (s: GameState, name: string): number => findAll(s, name, 'exile').length;
  const there = (s: GameState, name: string): number => findAll(s, name, 'battlefield').length;
  it('is automated', () => expect(full(LIMO)).toBe(true));
  it('the second creature exiled sends the first one back under its owner\'s control; when the Limo leaves, only the card still exiled returns', () => {
    const s0 = start();
    const s1 = ride(s0, [find(s0, 'Test Ox', 'battlefield')]);
    expect(there(s1, 'Test Ox')).toBe(0);
    expect(inExile(s1, 'Test Ox')).toBe(1);
    const s2 = ride(s1, [find(s1, 'Test Hound', 'battlefield')]);
    expect(inExile(s2, 'Test Hound')).toBe(1);
    expect(inExile(s2, 'Test Ox')).toBe(0);
    expect(there(s2, 'Test Ox')).toBe(1);
    expect(s2.objects[find(s2, 'Test Ox', 'battlefield')]!.controller).toBe('p2');
    const s3 = settle(act(s2, { type: 'cast', player: 'p1', card: find(s2, 'Test Slay', 'hand', 'p1') }), { targets: [[find(s2, 'Test Limo', 'battlefield')]] });
    expect(there(s3, 'Test Limo')).toBe(0);
    expect(there(s3, 'Test Hound')).toBe(1);
    expect(s3.objects[find(s3, 'Test Hound', 'battlefield')]!.controller).toBe('p3');
    expect(there(s3, 'Test Ox')).toBe(1); // it came back before: no second return
    expect(inExile(s3, 'Test Ox') + inExile(s3, 'Test Hound')).toBe(0);
  });
  it('with no target chosen nothing is put into exile, so the card exiled earlier stays there (the negative case)', () => {
    const s0 = start();
    const s1 = ride(s0, [find(s0, 'Test Ox', 'battlefield')]);
    const s2 = ride(s1, []);
    expect(inExile(s2, 'Test Ox')).toBe(1);
    expect(there(s2, 'Test Ox')).toBe(0);
    expect(there(s2, 'Test Hound')).toBe(1);
  });
  it('a token put into exile this way is a creature put into exile (CR 111.8): the card exiled earlier returns, and the token never does', () => {
    const s0 = castFree(start(), 'Test Bearmaker');
    const tokens = (s: GameState): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token');
    const bear = tokens(s0)[0]!;
    const s1 = ride(s0, [find(s0, 'Test Ox', 'battlefield')]);
    const s2 = ride(s1, [bear]);
    expect(tokens(s2).length).toBe(0);
    expect(there(s2, 'Test Ox')).toBe(1);
    const s3 = settle(act(s2, { type: 'cast', player: 'p1', card: find(s2, 'Test Slay', 'hand', 'p1') }), { targets: [[find(s2, 'Test Limo', 'battlefield')]] });
    expect(tokens(s3).length).toBe(0);
    expect(there(s3, 'Test Ox')).toBe(1);
  });
  it('the Limo can\'t exile itself ("other"): it is no legal target (the negative case)', () => {
    const s0 = start();
    const limo = find(s0, 'Test Limo', 'battlefield');
    const t = act(s0, { type: 'activate', player: 'p1', source: limo, ability: 'p:0:0' } as never);
    const p = t.pending as { kind: string; specs?: { candidates?: { id: string }[] }[] } | undefined;
    expect(JSON.stringify(p)).not.toContain(`"id":"${limo}"`);
  });
});

// ---- Puppet Master -----------------------------------------------------------------------------------------------------------------------------------------------
// Ruling 2008-05-01: "You only get the opportunity to pay {U}{U}{U} (and thus to return Puppet Master to its owner's hand) if the creature card actually gets returned to its
// owner's hand. If it isn't (for instance, if it was removed from the graveyard prior to this ability resolving), you don't get the option to pay."
// CR 608.2c, 118.12: "If you do" after "you may pay" asks whether the payment was made. CR 704.5m, 400.7: the Aura is in its owner's graveyard by then; "this card" is that card.

const PUPPET = card('Test Puppeteer', 'Enchantment — Aura', 'Enchant creature\nWhen enchanted creature dies, return that card to its owner\'s hand. If that card is returned to its owner\'s hand this way, you may pay {U}{U}{U}. If you do, return this card to its owner\'s hand.');
const ISLAND = card('Island', 'Basic Land — Island', '');
const SCOOP = card('Test Scoop', 'Instant', 'Exile target card from a graveyard.');

describe('CR 608.2c, 118.12, 400.7: "return that card to its owner\'s hand. If that card is returned to its owner\'s hand this way, you may pay {U}{U}{U}. If you do, return this card to its owner\'s hand."', () => {
  const defs = [PUPPET, ISLAND, SCOOP, SLAY, OX, BEARMAKER];
  const start = (lands: number): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: Array.from({ length: lands }, () => 'Island'), hand: ['Test Puppeteer', 'Test Slay', 'Test Scoop', 'Test Bearmaker'] }, p2: { battlefield: ['Test Ox'] } } });
  const enchant = (s: GameState, target: ObjectId): GameState => settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Puppeteer', 'hand', 'p1') }), { targets: [[target]] });
  /** Kill the enchanted creature and let the trigger resolve; `respond` is cast by p1 while the trigger is on the stack. */
  const kill = (s0: GameState, target: ObjectId, yes: boolean, respond?: (s: GameState) => GameState): { s: GameState; asked: number } => {
    let asked = 0;
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Slay', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] as never });
    let responded = false;
    for (let guard = 0; guard < 120 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const p = s.pending!;
      const trigger = s.zones.stack.some((id) => s.objects[id]!.kind === 'ability');
      if (p.kind === 'priority' && trigger && respond !== undefined && !responded && p.player === 'p1') { responded = true; s = respond(s); }
      else if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'yesNo') { asked++; s = answer(s, { kind: 'yesNo', yes }); }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else s = drive(s, {});
    }
    return { s, asked };
  };
  const inZone = (s: GameState, name: string, zone: 'hand' | 'graveyard' | 'exile' | 'battlefield'): number => findAll(s, name, zone).length;
  const inHand = (s: GameState, name: string, who: PlayerId): boolean => findAll(s, name, 'hand').some((id) => s.objects[id]!.owner === who);
  it('is automated', () => expect(full(PUPPET)).toBe(true));
  it('the creature card returns to its owner\'s hand; paying {U}{U}{U} returns the Aura from the graveyard to its owner\'s hand', () => {
    const s0 = start(3);
    const s1 = enchant(s0, find(s0, 'Test Ox', 'battlefield'));
    expect(inZone(s1, 'Test Puppeteer', 'battlefield')).toBe(1);
    const { s, asked } = kill(s1, find(s1, 'Test Ox', 'battlefield'), true);
    expect(asked).toBe(1);
    expect(inHand(s, 'Test Ox', 'p2')).toBe(true);
    expect(inHand(s, 'Test Puppeteer', 'p1')).toBe(true);
    expect(inZone(s, 'Test Puppeteer', 'graveyard')).toBe(0);
    expect(findAll(s, 'Island', 'battlefield').filter((id) => s.objects[id]!.tapped).length).toBe(3);
  });
  it('declining the payment, or having no way to pay, leaves the Aura in the graveyard (the negative cases: before this round it returned whether you paid or not)', () => {
    const s0 = start(3);
    const s1 = enchant(s0, find(s0, 'Test Ox', 'battlefield'));
    const no = kill(s1, find(s1, 'Test Ox', 'battlefield'), false);
    expect(no.asked).toBe(1);
    expect(inZone(no.s, 'Test Puppeteer', 'graveyard')).toBe(1);
    expect(inHand(no.s, 'Test Ox', 'p2')).toBe(true);
    const t0 = start(2);
    const t1 = enchant(t0, find(t0, 'Test Ox', 'battlefield'));
    const poor = kill(t1, find(t1, 'Test Ox', 'battlefield'), true);
    expect(inZone(poor.s, 'Test Puppeteer', 'graveyard')).toBe(1);
    expect(inHand(poor.s, 'Test Puppeteer', 'p1')).toBe(false);
  });
  it('ruling 2008-05-01: the creature card left the graveyard before the ability resolved: it is not returned, and you get no option to pay', () => {
    const s0 = start(3);
    const s1 = enchant(s0, find(s0, 'Test Ox', 'battlefield'));
    const { s, asked } = kill(s1, find(s1, 'Test Ox', 'battlefield'), true, (t) => {
      let r = act(t, { type: 'cast', player: 'p1', card: find(t, 'Test Scoop', 'hand', 'p1') });
      r = answer(r, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(r, 'Test Ox', 'graveyard') }] as never });
      return r;
    });
    expect(inZone(s, 'Test Ox', 'exile')).toBe(1);
    expect(asked).toBe(0);
    expect(inZone(s, 'Test Puppeteer', 'graveyard')).toBe(1);
  });
  it('a token that died is no card that returns (CR 111.8): no option to pay', () => {
    const s0 = castFree(start(3), 'Test Bearmaker');
    const bear = s0.zones.battlefield.find((id) => s0.objects[id]!.kind === 'token')!;
    const s1 = enchant(s0, bear);
    const { s, asked } = kill(s1, bear, true);
    expect(asked).toBe(0);
    expect(inZone(s, 'Test Puppeteer', 'graveyard')).toBe(1);
  });
});
