/**
 * edh-b-21 (Commander group B, part 2, 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), in four-player games. CR cites checked against the Comprehensive Rules of 2026-09-25. Scryfall rulings quoted at each group.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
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

// ---- Living Inferno, Ravenous Gigantotherium --------------------------------------------------------------------------------------------------------------------
// Living Inferno (2006-02-01): "The amount of damage Living Inferno will deal is locked in as you activate its ability, since you're dividing damage. If Living Inferno's power
// changes after its ability is activated but before it resolves ..., the amount of damage Living Inferno deals won't change. The same is *not* true for the amount of damage dealt to
// Living Inferno by the other creatures, which is determined when the ability resolves."
// Ravenous Gigantotherium (2020-04-17): "You divide the damage as [the] triggered ability is put onto the stack ... Each target must be assigned at least 1 damage. You can't choose
// more than X targets"; "You may choose zero targets. If you do, [it] deals no damage and is dealt no damage."; "If some of the targets become illegal ..., the original division of
// damage still applies, but the damage that would have been dealt to illegal targets isn't dealt at all."; "The creatures targeted ... deal damage back ... before dying".

const INFERNO = card('Test Inferno', 'Creature — Elemental', '{T}: This creature deals damage equal to its power divided as you choose among any number of target creatures. Each of those creatures deals damage equal to its power to this creature.', { pt: ['4', '9'] });
const BEHEMOTH = card('Test Behemoth', 'Creature — Beast', 'When this creature enters, it deals X damage divided as you choose among up to X target creatures, where X is its power. Each of those creatures deals damage equal to its power to this creature.', { pt: ['3', '9'] });
const OX = card('Test Ox', 'Creature — Ox', '', { pt: ['2', '3'] });
const BIRD = card('Test Bird', 'Creature — Bird', '', { pt: ['1', '1'] });
const WALL = card('Test Wall', 'Creature — Wall', '', { pt: ['0', '8'] });
const GROW = card('Test Growth', 'Instant', 'Target creature gets +3/+3 until end of turn.');
const SLAY = card('Test Slay', 'Instant', 'Destroy target creature.');

describe('CR 601.2d, 120.3, 608.2c: "~ deals damage equal to its power divided as you choose among any number of target creatures. Each of those creatures deals damage equal to its power to ~."', () => {
  const defs = [INFERNO, OX, BIRD, WALL, GROW, SLAY];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Growth', 'Test Growth', 'Test Slay'], battlefield: ['Test Inferno'] }, p2: { battlefield: ['Test Ox', 'Test Bird'] }, p3: { battlefield: ['Test Wall'] } } });
  const activate = (s: GameState): GameState => act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Inferno', 'battlefield'), ability: 'p:0:0' } as never);
  it('is automated', () => expect(full(INFERNO)).toBe(true));
  it('the power is divided as chosen (3 and 1), and each damaged creature deals its own power back, before it dies (ruling)', () => {
    const s0 = start();
    const [inferno, ox, bird] = [find(s0, 'Test Inferno', 'battlefield'), find(s0, 'Test Ox', 'battlefield'), find(s0, 'Test Bird', 'battlefield')];
    const s = settle(activate(s0), { targets: [[ox, bird]], divisions: [[3, 1]] });
    expect(onBf(s, ox)).toBe(false);
    expect(onBf(s, bird)).toBe(false);
    expect(dmg(s, inferno)).toBe(3); // 2 from the Ox and 1 from the Bird
    expect(dmg(s, find(s, 'Test Wall', 'battlefield'))).toBe(0);
  });
  it('the amount dealt is locked in as the ability is activated (a later pump changes nothing); the damage dealt back is read as it resolves (ruling)', () => {
    const s0 = start();
    const [inferno, ox] = [find(s0, 'Test Inferno', 'battlefield'), find(s0, 'Test Ox', 'battlefield')];
    let s = drive(activate(s0), { targets: [[ox]], divisions: [[4]] });
    expect(s.zones.stack.length).toBe(1);
    // in response: the Inferno gets +3/+3 (its damage stays 4) and the Ox gets +3/+3 (it deals 5 back)
    s = settleTop(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Growth', 'hand', 'p1') }), { targets: [[inferno]] }));
    expect(powerOf(s, inferno)).toBe(7);
    s = settleTop(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Growth', 'hand', 'p1') }), { targets: [[ox]] }));
    s = settle(s);
    expect(onBf(s, ox)).toBe(true); // a 5/6 dealt 4
    expect(dmg(s, ox)).toBe(4);
    expect(dmg(s, inferno)).toBe(5); // the Ox's power as the ability resolved
  });
  it('a target that became illegal is dealt nothing and deals nothing; the other keeps its share (ruling); no target at all does nothing', () => {
    const s0 = start();
    const [inferno, ox, wall] = [find(s0, 'Test Inferno', 'battlefield'), find(s0, 'Test Ox', 'battlefield'), find(s0, 'Test Wall', 'battlefield')];
    let s = drive(activate(s0), { targets: [[ox, wall]], divisions: [[2, 2]] });
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Slay', 'hand', 'p1') }), { targets: [[ox]] });
    s = settle(s);
    expect(dmg(s, wall)).toBe(2);
    expect(dmg(s, inferno)).toBe(0); // the Wall has power 0 and the Ox is gone
    const none = settle(activate(start()), { targets: [[]] });
    expect(dmg(none, find(none, 'Test Inferno', 'battlefield'))).toBe(0);
    expect(none.objects[find(none, 'Test Inferno', 'battlefield')]!.tapped).toBe(true);
  });
  it('each target must get at least 1 (CR 601.2d; the negative case)', () => {
    const s0 = start();
    const s = answer(activate(s0), { kind: 'chooseTargets', targets: [find(s0, 'Test Ox', 'battlefield'), find(s0, 'Test Bird', 'battlefield')].map((id) => ({ kind: 'object', id })) as never });
    expect(s.pending?.kind).toBe('chooseDivision');
    expect(() => answer(s, { kind: 'chooseDivision', amounts: [4, 0] })).toThrow();
  });
});

describe('CR 601.2c, 603.3d, 601.2d: "it deals X damage divided as you choose among up to X target creatures, where X is its power."', () => {
  const defs = [BEHEMOTH, OX, BIRD, WALL];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Behemoth'] }, p2: { battlefield: ['Test Ox', 'Test Bird', 'Test Bird', 'Test Wall'] } } });
  it('is automated', () => expect(full(BEHEMOTH)).toBe(true));
  it('X is its power as the trigger is put on the stack: 3 damage among up to three targets, each of which deals its power back', () => {
    const s0 = start();
    const ox = find(s0, 'Test Ox', 'battlefield');
    const birds = findAll(s0, 'Test Bird', 'battlefield');
    const s = castFree(s0, 'Test Behemoth', { targets: [[ox, birds[0]!, birds[1]!]], divisions: [[1, 1, 1]] });
    expect(dmg(s, ox)).toBe(1);
    expect(onBf(s, birds[0]!)).toBe(false);
    expect(onBf(s, birds[1]!)).toBe(false);
    expect(dmg(s, find(s, 'Test Behemoth', 'battlefield'))).toBe(4); // 2 + 1 + 1
  });
  it('more than X targets is refused (ruling; the negative case); zero targets deals and is dealt nothing', () => {
    const s0 = start();
    const all = [find(s0, 'Test Ox', 'battlefield'), ...findAll(s0, 'Test Bird', 'battlefield'), find(s0, 'Test Wall', 'battlefield')];
    expect(() => castFree(s0, 'Test Behemoth', { targets: [all] })).toThrow();
    const s = castFree(s0, 'Test Behemoth', { targets: [[]] });
    expect(dmg(s, find(s, 'Test Behemoth', 'battlefield'))).toBe(0);
    expect(dmg(s, find(s, 'Test Ox', 'battlefield'))).toBe(0);
  });
});

// ---- Distant Memories -------------------------------------------------------------------------------------------------------------------------------------------
// Rulings (2011-06-01): "The card is exiled face up. Each opponent will know what the card is when deciding whether to have you put it in your hand."; "If no opponent has you put
// the card into your hand, the card remains exiled."; "In multiplayer formats, your opponents each make the decision in turn order."

const MEMORIES = card('Test Memories', 'Sorcery', 'Search your library for a card, exile it, then shuffle. Any opponent may have you put that card into your hand. If no player does, you draw three cards.');
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;

describe('CR 608.2d, 101.4, 608.2c: "Any opponent may have you put that card into your hand. If no player does, you draw three cards."', () => {
  const defs = [MEMORIES, OX];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Memories'], library: ['Test Ox', 'Test Ox', 'Test Ox'] } } }); // (one of them may be the card drawn for the turn)
  const cast = (answers: boolean[]): { s: GameState; asked: PlayerId[] } => {
    const s0 = start();
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Memories', 'hand', 'p1') });
    const asked: PlayerId[] = [];
    for (let guard = 0; guard < 200 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [p.options.find((id) => nameOf(s, id) === 'Test Ox')!] });
      else if (p.kind === 'yesNo') { asked.push(p.player); s = answer(s, { kind: 'yesNo', yes: answers.shift() ?? false }); }
      else s = drive(s, {});
    }
    return { s, asked };
  };
  const oxenInHand = (s: GameState): number => s.zones.hand.p1!.filter((id) => nameOf(s, id) === 'Test Ox').length;
  it('is automated', () => expect(full(MEMORIES)).toBe(true));
  it('the opponents decide in turn order; the first who says yes has you put the card into your hand, the later ones are not asked, and you draw nothing', () => {
    const before = start().zones.hand.p1!.length;
    const { s, asked } = cast([false, true]);
    expect(asked).toEqual(['p2', 'p3']);
    expect(oxenInHand(s)).toBe(oxenInHand(start()) + 1);
    expect(s.zones.hand.p1!.length).toBe(before - 1 + 1);
    expect(s.zones.exile.filter((id) => nameOf(s, id) === 'Test Ox')).toHaveLength(0);
  });
  it('if no player does, the card stays exiled (ruling) and you draw three cards', () => {
    const before = start().zones.hand.p1!.length;
    const { s, asked } = cast([false, false, false]);
    expect(asked).toEqual(['p2', 'p3', 'p4']);
    expect(oxenInHand(s)).toBeLessThanOrEqual(oxenInHand(start()) + 3); // only by the three drawn cards
    expect(s.zones.exile.filter((id) => nameOf(s, id) === 'Test Ox')).toHaveLength(1);
    expect(s.zones.hand.p1!.length).toBe(before - 1 + 3);
  });
});

// ---- Rampaging Raptor -------------------------------------------------------------------------------------------------------------------------------------------
// Ruling (2023-04-14): "Unlike many similar abilities, Rampaging Raptor's triggered ability triggers whenever it deals combat damage to an opponent, not to a player."

const RAPTOR = card('Test Raptor', 'Creature — Dinosaur', 'Whenever this creature deals combat damage to an opponent, it deals that much damage to target planeswalker that player controls or battle that player protects.', { pt: ['3', '3'] });
const PW = compileCard({ name: 'Test Walker', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Tester', oracle_text: '+1: You gain 1 life.', colors: [], keywords: [], loyalty: '5' } as unknown as OracleCard);
const SIEGE = compileCard({ name: 'Test Siege', layout: 'normal', mana_cost: '{0}', type_line: 'Battle — Siege', oracle_text: '', colors: [], keywords: [], defense: '6' } as unknown as OracleCard);

describe('CR 306.1, 310.9, 310.12, 115.1: "it deals that much damage to target planeswalker that player controls or battle that player protects."', () => {
  const defs = [RAPTOR, PW, SIEGE];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: {
    p1: { battlefield: ['Test Raptor', { name: 'Test Siege', counters: { defense: 6 } }] },
    p2: { battlefield: [{ name: 'Test Walker', counters: { loyalty: 5 } }] }, p3: { battlefield: [{ name: 'Test Walker', counters: { loyalty: 5 } }] } },
    setup: (s) => { (s.objects[find(s, 'Test Siege', 'battlefield')] as unknown as { protector: PlayerId }).protector = 'p2'; } });
  /** The Raptor attacks p2 unblocked; returns the state at the trigger's target choice. */
  const hit = (s0: GameState, defender: PlayerId = 'p2'): GameState => {
    let s = s0;
    const raptor = find(s0, 'Test Raptor', 'battlefield');
    for (let guard = 0; guard < 200 && s.pending?.kind !== 'chooseTargets' && s.turn.number === 1; guard++) {
      const p = s.pending!;
      if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: raptor, defender }] });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (p.kind === 'priority') s = pass(s);
      else s = drive(s, {});
    }
    return s;
  };
  it('is automated', () => expect(full(RAPTOR)).toBe(true));
  it('that much damage to a planeswalker THAT player controls; another opponent\'s planeswalker is no target (the negative case)', () => {
    const s0 = start();
    const s = hit(s0);
    expect(s.pending?.kind).toBe('chooseTargets');
    expect(() => answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s0, 'Test Walker', 'battlefield', 'p3') }] as never })).toThrow();
    const w2 = find(s0, 'Test Walker', 'battlefield', 'p2');
    const t = settle(answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: w2 }] as never }));
    expect(t.objects[w2]!.counters['loyalty']).toBe(2);
    expect(t.objects[find(t, 'Test Walker', 'battlefield', 'p3')]!.counters['loyalty']).toBe(5);
  });
  it('or to a battle that player PROTECTS (whoever controls it)', () => {
    const s0 = start();
    const siege = find(s0, 'Test Siege', 'battlefield');
    const t = settle(answer(hit(s0), { kind: 'chooseTargets', targets: [{ kind: 'object', id: siege }] as never }));
    expect(t.objects[siege]!.counters['defense']).toBe(3);
  });
  it('a battle the damaged player does not protect is no target (the negative case)', () => {
    const s0 = start();
    const s = hit(s0, 'p3');
    expect(s.pending?.kind).toBe('chooseTargets');
    expect(() => answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s0, 'Test Siege', 'battlefield') }] as never })).toThrow();
  });
});

// ---- Illuminate -------------------------------------------------------------------------------------------------------------------------------------------------
// No ruling of its own beyond the kicker ones (2024-11-08). CR 702.33f: "kicked with its [A] kicker" is true only if that kicker cost was paid.

const BEAM = card('Test Lightbeam', 'Instant', "Kicker {2}{R} and/or {3}{U}\nTest Lightbeam deals X damage to target creature. If this spell was kicked with its {2}{R} kicker, it deals X damage to that creature's controller. If this spell was kicked with its {3}{U} kicker, you draw X cards.", { cost: '{X}{R}' });
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;

describe('CR 702.33d, 702.33f, 608.2c, 107.3: "If this spell was kicked with its {2}{R} kicker, it deals X damage to that creature\'s controller. If ... {3}{U} kicker, you draw X cards."', () => {
  const defs = [BEAM, WALL];
  const lands = [...Array(8).fill('Mountain'), ...Array(4).fill('Island')] as string[];
  const start = (): GameState => mpScenario({ players: 4, cards: ['Mountain', 'Island'], defs, zones: { p1: { hand: ['Test Lightbeam'], battlefield: lands }, p2: { battlefield: ['Test Wall'] } } });
  const cast = (kickers: [boolean, boolean]): { s0: GameState; s: GameState } => {
    const s0 = start();
    const s = castFree(s0, 'Test Lightbeam', { numbers: [2], yes: [...kickers], targets: [[find(s0, 'Test Wall', 'battlefield')]] });
    return { s0, s };
  };
  it('is automated', () => expect(full(BEAM)).toBe(true));
  it('not kicked: X damage to the creature only (the negative case of both ifs)', () => {
    const { s0, s } = cast([false, false]);
    expect(dmg(s, find(s, 'Test Wall', 'battlefield'))).toBe(2);
    expect(lifeOf(s, 'p2')).toBe(lifeOf(s0, 'p2'));
    expect(s.zones.hand.p1!.length).toBe(s0.zones.hand.p1!.length - 1);
  });
  it('kicked with its {2}{R} kicker only: the SPELL also deals X damage to that creature\'s controller; no cards', () => {
    const { s0, s } = cast([true, false]);
    expect(dmg(s, find(s, 'Test Wall', 'battlefield'))).toBe(2);
    expect(lifeOf(s, 'p2')).toBe(lifeOf(s0, 'p2') - 2);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1'));
    expect(s.zones.hand.p1!.length).toBe(s0.zones.hand.p1!.length - 1);
  });
  it('kicked with its {3}{U} kicker only: you draw X cards; the controller is dealt nothing', () => {
    const { s0, s } = cast([false, true]);
    expect(lifeOf(s, 'p2')).toBe(lifeOf(s0, 'p2'));
    expect(s.zones.hand.p1!.length).toBe(s0.zones.hand.p1!.length - 1 + 2);
  });
  it('kicked with both: both happen', () => {
    const { s0, s } = cast([true, true]);
    expect(lifeOf(s, 'p2')).toBe(lifeOf(s0, 'p2') - 2);
    expect(s.zones.hand.p1!.length).toBe(s0.zones.hand.p1!.length - 1 + 2);
  });
});

// ---- Burning of Xinye -------------------------------------------------------------------------------------------------------------------------------------------
// Rulings: (2013-07-01) "first you destroy four lands you control (all at the same time), then the targeted opponent destroys four lands they control (all at the same time). That
// player chooses which of their lands to destroy. Neither of you can choose to destroy a land with indestructible."; (2009-10-01) "The lands that will be destroyed aren't chosen
// until Burning of Xinye resolves."; "In a multiplayer game, only lands controlled by two players (you and the targeted opponent) are destroyed. However, Burning of Xinye will
// deal 4 damage to each creature, even those controlled by other players."

const XINYE = card('Test Burning Fields', 'Sorcery', 'You destroy four lands you control, then target opponent destroys four lands they control. Then Test Burning Fields deals 4 damage to each creature.');
const CITADEL = card('Test Citadel', 'Land', 'Indestructible');

describe('CR 701.8a, 608.2c, 608.2d, 702.12b: "You destroy four lands you control, then target opponent destroys four lands they control. Then ~ deals 4 damage to each creature."', () => {
  const defs = [XINYE, CITADEL, OX, WALL];
  const start = (): GameState => mpScenario({ players: 4, cards: ['Mountain'], defs, zones: {
    p1: { hand: ['Test Burning Fields'], battlefield: [...Array(5).fill('Mountain'), 'Test Citadel', 'Test Wall'] as string[] },
    p2: { battlefield: [...Array(3).fill('Mountain'), 'Test Ox'] as string[] }, p3: { battlefield: [...Array(2).fill('Mountain'), 'Test Ox'] as string[] } } });
  it('is automated', () => expect(full(XINYE)).toBe(true));
  it('you choose four of your lands (never the indestructible one), the target opponent then destroys theirs (all three when they have fewer than four); a third player\'s lands stay; every creature is dealt 4', () => {
    const s0 = start();
    const citadel = find(s0, 'Test Citadel', 'battlefield');
    const asked: PlayerId[] = [];
    const s = castFree(s0, 'Test Burning Fields', { players: [['p2']], objects: [(o, st) => { asked.push(st.pending!.player); expect(o).not.toContain(citadel); expect(o).toHaveLength(5); return o.slice(0, 4); }] });
    expect(asked).toEqual(['p1']); // p2 has exactly what must go: no choice to make
    expect(mine(s, 'Mountain', 'p1')).toHaveLength(1);
    expect(onBf(s, citadel)).toBe(true);
    expect(mine(s, 'Mountain', 'p2')).toHaveLength(0);
    expect(mine(s, 'Mountain', 'p3')).toHaveLength(2);
    expect(mine(s, 'Test Ox', 'p2')).toHaveLength(0);
    expect(mine(s, 'Test Ox', 'p3')).toHaveLength(0); // 4 damage to each creature, whoever controls it
    expect(dmg(s, find(s, 'Test Wall', 'battlefield'))).toBe(4);
  });
  it('the target must be an opponent (the negative case)', () => {
    expect(() => castFree(start(), 'Test Burning Fields', { players: [['p1']] })).toThrow();
  });
});
