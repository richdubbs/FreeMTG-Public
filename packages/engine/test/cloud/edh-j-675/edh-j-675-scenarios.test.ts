/**
 * edh-j-675 (replacement round of group B/D, code edhj675): Illusionary Mask's reading played through the engine with synthetic cards compiled by the game's default
 * compiler (invented names, design 6.10), in four-player games. CR cites from memory, unverified: 202.1, 107.4, 106.1, 602.2b, 708.2, 708.4, 708.8, 601.2a, 118.9, 614.1a, 510.1, 120.1, 701.26a.
 * Scryfall rulings of Illusionary Mask (2009-10-01, 2004-10-04) are quoted in the test names.
 */
import { describe, expect, it } from 'vitest';
import { charsOfObject } from '../../../src/rules/characteristics';
import { manaCostPayableBy } from '../../../src/rules/mana-subset';
import { parseManaCost } from '../../../src/types/mana';
import { compileCard, legalActions as legalActionsOf, type CardDef, type GameState, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario, passUntil } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const obj = (id: string): TargetChoice => ({ kind: 'object', id }) as TargetChoice;
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const onBf = (s: GameState, name: string): string[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name);
const faceDownOnBf = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.faceDown === true);

interface Script { yes?: boolean[]; targets?: TargetChoice[][]; objects?: string[][]; numbers?: number[]; log?: string[]; seen?: string[][] }
/** Answer the decisions that come up until someone has priority. */
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    script.log?.push(p.kind);
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? 0 });
    else if (p.kind === 'chooseObjects') { script.seen?.push([...(p.options as string[])]); s = answer(s, { kind: 'chooseObjects', ids: script.objects?.shift() ?? (p.options as string[]).slice(0, p.min) }); }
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

const MASK = card('Test Veil Mask', 'Artifact', "{X}: You may choose a creature card in your hand whose mana cost could be paid by some amount of, or all of, the mana you spent on {X}. If you do, you may cast that card face down as a 2/2 creature spell without paying its mana cost. If the creature that spell becomes as it resolves has not been turned face up and would assign or deal damage, be dealt damage, or become tapped, instead it's turned face up and assigns or deals damage, is dealt damage, or becomes tapped. Activate only as a sorcery.", { cost: '{2}' });
const DUO = card('Test Duo', 'Creature — Wizard', 'Flying', { cost: '{1}{U}', pt: ['3', '3'], colors: ['U'] });
const TRIPLE = card('Test Triple', 'Creature — Wizard', '', { cost: '{2}{U}', pt: ['4', '4'], colors: ['U'] });
const GREEN = card('Test Green One', 'Creature — Elf', '', { cost: '{G}', pt: ['1', '1'], colors: ['G'] });
const HYBRID = card('Test Hybrid', 'Creature — Wizard', '', { cost: '{W/U}{W/U}', pt: ['2', '2'], colors: ['W', 'U'] });
const BLUE_ONE = card('Test Blue One', 'Creature — Wizard', 'Trample', { cost: '{U}', pt: ['1', '1'], colors: ['U'] });
const FREEBIE = card('Test Free Spirit', 'Creature — Spirit', '', { cost: '', pt: ['1', '1'] });
const SORCERY = card('Test Cantrip', 'Sorcery', 'Draw a card.', { cost: '{U}', colors: ['U'] });
const BOLT = card('Test Spark', 'Instant', '~ deals 1 damage to target creature.', { cost: '{R}', colors: ['R'] });
const TAPPER = card('Test Frost Rod', 'Artifact', '{0}: Tap target creature.');
const KILLER = card('Test Terror Rod', 'Artifact', '{0}: Destroy target creature.');
const ZAPPER = card('Test Zap Rod', 'Artifact', '{0}: ~ deals 1 damage to target creature.');
const COUNTER = card('Test Hush', 'Instant', 'Counter target spell.', { cost: '{U}', colors: ['U'] });
const ALL = [MASK, DUO, TRIPLE, GREEN, HYBRID, BLUE_ONE, FREEBIE, SORCERY, BOLT, TAPPER, KILLER, ZAPPER, COUNTER];

describe('CR 202.1, 107.4, 106.1: the cost a pile of mana could pay (Scryfall ruling 2009-10-01: "if you spent {U}{U} on {X}, you can choose a creature card with mana cost {U}{U}, {1}{U}, {2}, or {W/U}{W/U} ... but not one that costs {2}{U} or one that costs {G}")', () => {
  const pay = (cost: string, ...units: string[]): boolean => manaCostPayableBy(parseManaCost(cost), units.map((u) => ({ type: u as never })));
  it('UU pays {U}{U}, {1}{U}, {2}, {W/U}{W/U}', () => {
    for (const c of ['{U}{U}', '{1}{U}', '{2}', '{W/U}{W/U}', '{U}', '{1}']) expect(pay(c, 'U', 'U'), c).toBe(true);
  });
  it('negative: UU does not pay {2}{U} (too much), {G} (wrong type), {C} or {U}{G}', () => {
    for (const c of ['{2}{U}', '{G}', '{C}', '{U}{G}', '{3}']) expect(pay(c, 'U', 'U'), c).toBe(false);
  });
  it('a colored symbol needs its own mana: {R}{G} from R,G pays, from R,R does not', () => {
    expect(pay('{R}{G}', 'R', 'G')).toBe(true);
    expect(pay('{R}{G}', 'R', 'R')).toBe(false);
  });
  it('a Phyrexian symbol is read as its color of mana (fail closed): {1}{U/P} from W,U pays, from W alone does not', () => {
    expect(pay('{1}{U/P}', 'W', 'U')).toBe(true);
    expect(pay('{1}{U/P}', 'W')).toBe(false);
  });
  it('a mono-hybrid {2/W}: one W, or two of anything', () => {
    expect(pay('{2/W}', 'W')).toBe(true);
    expect(pay('{2/W}', 'U', 'U')).toBe(true);
    expect(pay('{2/W}', 'U')).toBe(false);
  });
  it('{X} in a card in the hand is 0: {X}{U} is paid by {U}', () => {
    expect(pay('{X}{U}', 'U')).toBe(true);
  });
  it('negative: a card with no mana cost cannot be paid for (CR 202.1b)', () => {
    expect(manaCostPayableBy(null, [{ type: 'U' }, { type: 'U' }])).toBe(false);
  });
  it('snow mana pays {S}; non-snow mana does not', () => {
    expect(manaCostPayableBy(parseManaCost('{S}'), [{ type: 'U', snow: true }])).toBe(true);
    expect(manaCostPayableBy(parseManaCost('{S}'), [{ type: 'U' }])).toBe(false);
  });
});

describe('Illusionary Mask: "{X}: You may choose a creature card in your hand whose mana cost could be paid by ... If you do, you may cast that card face down as a 2/2 creature spell without paying its mana cost. ..." (CR 708.4, 601.2a, 118.9, 614.1a, 708.8)', () => {
  const setup = (lands: string[], extraHand: string[] = []): GameState => mpScenario({
    cards: ['Island', 'Mountain', 'Plains', 'Forest'], defs: ALL,
    zones: { p1: { battlefield: ['Test Veil Mask', 'Test Frost Rod', 'Test Terror Rod', 'Test Zap Rod', ...lands], hand: ['Test Duo', 'Test Triple', 'Test Green One', 'Test Hybrid', 'Test Blue One', 'Test Free Spirit', 'Test Cantrip', ...extraHand] }, p2: { battlefield: ['Island', 'Mountain'], hand: ['Test Spark', 'Test Hush'] } },
  });
  const activate = (s: GameState, x: number, script: Script = {}): GameState => {
    const src = onBf(s, 'Test Veil Mask')[0]!;
    const a = legalActionsOf(s, 'p1').find((l) => l.kind === 'activate' && (l as { object?: string }).object === src);
    expect(a, 'the activation is offered').toBeDefined();
    return settle(drive(act(s, a!.action as never), { numbers: [x], ...script }), script);
  };
  it('is automated', () => expect(full(MASK)).toBe(true));
  it('X = 2 paid with two Islands: only the cards the two blue mana could pay are offered (a creature card with no mana cost, a spell that is not a creature, {2}{U} and {G} are not)', () => {
    const seen: string[][] = [];
    activate(setup(['Island', 'Island']), 2, { seen, objects: [[]] });
    const s0 = setup(['Island', 'Island']);
    const offered = seen[0]!.map((id) => nameOf(s0, id)).sort();
    expect(offered).toEqual(['Test Blue One', 'Test Duo', 'Test Hybrid']);
  });
  it('the type of the mana counts: X = 2 paid with Mountain and Island offers {1}{U} and {U} but not {W/U}{W/U} (two W/U symbols need two white or blue mana)', () => {
    const seen: string[][] = [];
    activate(setup(['Island', 'Mountain']), 2, { seen, objects: [[]] });
    const s0 = setup(['Island', 'Mountain']);
    expect(seen[0]!.map((id) => nameOf(s0, id)).sort()).toEqual(['Test Blue One', 'Test Duo']);
  });
  it('X = 0 pays nothing: no card with a mana cost can be chosen, so the choice is not even offered a card', () => {
    const seen: string[][] = [];
    const s = activate(setup(['Island', 'Island']), 0, { seen });
    expect(seen.flat()).toEqual([]);
    expect(faceDownOnBf(s)).toEqual([]);
  });
  it('the chosen card is cast face down: a 2/2 creature with no name, color, type or ability, and nothing is paid for it ("You actually cast the card face-down")', () => {
    const s0 = setup(['Island', 'Island', 'Island']);
    const duo = find(s0, 'Test Duo', 'hand', 'p1');
    const s = activate(s0, 2, { objects: [[duo]], yes: [true] });
    const fd = faceDownOnBf(s);
    expect(fd).toHaveLength(1);
    const c = charsOfObject(s, s.objects[fd[0]!]!);
    expect([c.power, c.toughness, c.name, c.manaValue]).toEqual(['2', '2', '', 0]);
    expect(c.types).toEqual(['Creature']);
    expect(c.keywords).toEqual([]);
    expect(s.zones.hand.p1!.includes(duo)).toBe(false);
    expect(s.objects[fd[0]!]!.faceDownInfo?.mask).toBe(true);
    const tapped = s.zones.battlefield.filter((id) => s.objects[id]!.tapped && nameOf(s, id) === 'Island');
    expect(tapped, 'only the two Islands that paid X are tapped: the cast itself was free').toHaveLength(2);
  });
  it('"you may": declining the cast leaves the card in the hand and casts nothing', () => {
    const s0 = setup(['Island', 'Island']);
    const duo = find(s0, 'Test Duo', 'hand', 'p1');
    const s = activate(s0, 2, { objects: [[duo]], yes: [false] });
    expect(faceDownOnBf(s)).toEqual([]);
    expect(s.zones.hand.p1!.includes(duo)).toBe(true);
  });
  it('"you may choose": choosing no card casts nothing', () => {
    const s = activate(setup(['Island', 'Island']), 2, { objects: [[]] });
    expect(faceDownOnBf(s)).toEqual([]);
  });
  it('"Activate only as a sorcery": not offered with a spell on the stack', () => {
    const s0 = setup(['Island', 'Island']);
    const s1 = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Cantrip', 'hand', 'p1') }));
    const src = onBf(s1, 'Test Veil Mask')[0]!;
    expect(legalActionsOf(s1, 'p1').some((l) => l.kind === 'activate' && (l as { object?: string }).object === src)).toBe(false);
  });
  it('"It can be responded to and countered": the face-down spell is on the stack and a counterspell sends the card to the graveyard', () => {
    const s0 = setup(['Island', 'Island']);
    const duo = find(s0, 'Test Duo', 'hand', 'p1');
    const src = onBf(s0, 'Test Veil Mask')[0]!;
    const a = legalActionsOf(s0, 'p1').find((l) => l.kind === 'activate' && (l as { object?: string }).object === src)!;
    // the ability resolves with p1 passing; the face-down spell then sits on the stack while p2 holds priority
    let s = drive(act(s0, a.action as never), { numbers: [2], objects: [[duo]], yes: [true] });
    for (let g = 0; g < 10 && s.pending?.kind === 'priority' && s.zones.stack.length > 0 && !s.zones.stack.some((id) => s.objects[id]!.faceDown === true); g++) s = drive(act(s, { type: 'pass', player: s.pending.player }), { objects: [[duo]], yes: [true] });
    const spell = s.zones.stack.find((id) => s.objects[id]!.faceDown === true);
    expect(spell, 'a face-down spell is on the stack').toBeDefined();
    expect(charsOfObject(s, s.objects[spell!]!).power).toBe('2');
    const hush = find(s, 'Test Hush', 'hand', 'p2');
    // the controller of the ability holds priority first: passing it gives p2 the chance to respond
    if (s.pending?.kind === 'priority' && s.pending.player === 'p1') s = act(s, { type: 'pass', player: 'p1' });
    expect(JSON.stringify([s.pending?.kind, (s.pending as { player?: string }).player, s.zones.stack.length]), 'p2 can respond to the face-down spell').toBe('["priority","p2",1]');
    const s3 = settle(drive(act(s, { type: 'cast', player: 'p2', card: hush }), { targets: [[obj(spell!)]] }));
    expect(faceDownOnBf(s3)).toEqual([]);
    const inGy = (s3.zones.graveyard.p1 as string[]).filter((id) => nameOf(s3, id) === 'Test Duo');
    expect(inGy, 'the card is in its owner\'s graveyard, named (face up)').toHaveLength(1);
    expect(s3.objects[inGy[0]!]!.faceDown ?? false).toBeFalsy();
  });

  const faceDownCreature = (): GameState => {
    const s0 = setup(['Island', 'Island', 'Island']);
    return activate(s0, 2, { objects: [[find(s0, 'Test Duo', 'hand', 'p1')]], yes: [true] });
  };
  const use = (s: GameState, name: string, target: string): GameState => {
    const src = onBf(s, name)[0]!;
    const a = legalActionsOf(s, 'p1').find((l) => l.kind === 'activate' && (l as { object?: string }).object === src)!;
    return settle(drive(act(s, a.action as never), { targets: [[obj(target)]] }), { targets: [[obj(target)]] });
  };
  it('"become tapped": an effect that taps it turns it face up instead, and it is tapped (CR 701.26a, 708.8)', () => {
    const s = faceDownCreature();
    const id = faceDownOnBf(s)[0]!;
    const s2 = use(s, 'Test Frost Rod', id);
    expect(s2.objects[id]!.faceDown).toBeFalsy();
    expect(s2.objects[id]!.tapped).toBe(true);
    expect(nameOf(s2, id)).toBe('Test Duo');
  });
  it('negative: destroying it, or targeting it, does not turn it face up ("but not for any other reason")', () => {
    const s = faceDownCreature();
    const id = faceDownOnBf(s)[0]!;
    const s2 = use(s, 'Test Terror Rod', id);
    expect(s2.zones.battlefield.includes(id)).toBe(false);
    expect(s2.objects[id]?.faceDown).toBeFalsy();
  });
  it('"be dealt damage": damage to it turns it face up first, and it is dealt the damage as the 3/3 it is (1 damage marked)', () => {
    const s = faceDownCreature();
    const id = faceDownOnBf(s)[0]!;
    const s2 = use(s, 'Test Zap Rod', id);
    expect(s2.objects[id]!.faceDown).toBeFalsy();
    expect(s2.objects[id]!.damage).toBe(1);
    expect(s2.zones.battlefield.includes(id)).toBe(true);
    expect(nameOf(s2, id)).toBe('Test Duo');
  });
  it('negative: a face-down creature without the rule (an ordinary face-down 2/2) is not turned face up by damage', () => {
    const s0 = mpScenario({ cards: ['Island'], defs: ALL, zones: { p1: { battlefield: ['Test Zap Rod', 'Test Duo'] } }, setup: (st) => {
      const d = Object.values(st.objects).find((o) => o.zone === 'battlefield' && st.defs[o.defId]?.name === 'Test Duo')!;
      d.faceDown = true; d.faceDownInfo = { by: 'morph', profile: 'plain' };
    } });
    const id = faceDownOnBf(s0)[0]!;
    const s2 = use(s0, 'Test Zap Rod', id);
    expect(s2.objects[id]!.faceDown).toBe(true);
    expect(s2.objects[id]!.damage).toBe(1);
  });
  it('"has not been turned face up": once turned face up it is a normal creature: tapping it again does nothing special and it stays face up', () => {
    const s = faceDownCreature();
    const id = faceDownOnBf(s)[0]!;
    const s2 = use(s, 'Test Frost Rod', id);
    expect(s2.objects[id]!.faceDownInfo).toBeUndefined();
    expect(s2.objects[id]!.faceDown).toBeFalsy();
  });
});

describe('Illusionary Mask: combat (CR 508.1f, 510.1, 510.2, 614.1a, 708.8)', () => {
  const masked = (st: GameState, name: string): string => {
    const d = Object.values(st.objects).find((o) => o.zone === 'battlefield' && st.defs[o.defId]?.name === name)!;
    d.faceDown = true; d.faceDownInfo = { by: 'effect', profile: 'plain', mask: true };
    return d.id;
  };
  it('"become tapped": a face-down creature that attacks is tapped, so it is turned face up instead (a 3/3 flier with no summoning sickness)', () => {
    let id = '';
    const s0 = mpScenario({ cards: ['Island'], defs: ALL, zones: { p1: { battlefield: ['Test Duo'] } }, setup: (st) => { id = masked(st, 'Test Duo'); } });
    let s = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: id, defender: 'p2' }] });
    expect(s.objects[id]!.faceDown).toBeFalsy();
    expect(s.objects[id]!.tapped).toBe(true);
  });
  it('"assign or deal damage" and "be dealt damage": a face-down blocker is turned face up before combat damage is assigned; the attacker is dealt the 4 damage of the creature it is', () => {
    let id = '';
    const s0 = mpScenario({ cards: ['Island'], defs: ALL, zones: { p1: { battlefield: ['Test Blue One'] }, p2: { battlefield: ['Test Triple'] } }, setup: (st) => { id = masked(st, 'Test Triple'); } });
    const atk = onBf(s0, 'Test Blue One')[0]!;
    let s = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: atk, defender: 'p2' }] });
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'the blocks');
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: id, attacker: atk }] } as never);
    expect(s.objects[id]!.faceDown, 'blocking does not tap it: still face down').toBe(true);
    s = passUntil(s, (x) => x.turn.step === 'combatDamage' || x.turn.step === 'main2', 'combat damage');
    expect(s.objects[id]!.faceDown).toBeFalsy();
    expect(s.objects[atk], 'the 1/1 attacker died to the 4/4').toBeUndefined();
  });
  it('negative: a face-down blocker whose attacker is gone before damage assigns no damage, so it stays face down (CR 510.1d)', () => {
    let id = '';
    const s0 = mpScenario({ cards: ['Island'], defs: ALL, zones: { p1: { battlefield: ['Test Blue One'] }, p2: { battlefield: ['Test Triple'] } }, setup: (st) => { id = masked(st, 'Test Triple'); } });
    const atk = onBf(s0, 'Test Blue One')[0]!;
    let s = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: atk, defender: 'p2' }] });
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'the blocks');
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: id, attacker: atk }] } as never);
    s.zones.battlefield = s.zones.battlefield.filter((x) => x !== atk);
    delete s.objects[atk];
    s = passUntil(s, (x) => x.turn.step === 'main2', 'main 2');
    expect(s.objects[id]!.faceDown).toBe(true);
  });
});
