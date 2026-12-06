/**
 * edh-k-1013: Temple of Khonshu, Zagorka, Glava and Yume played through applyAction with synthetic cards of the same wordings (invented names, design 6.10), in a four-player game, with the
 * negative cases. CR cites are from memory: CR 614.1d, 107.3, 601.2b, 702.132a, 601.2h, 121.1, 508.1b, 611.2a, 101.4.
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario, nameOf } from '../../m12/rules/helpers';

const mk = (name: string, type: string, text: string, extra: Partial<OracleCard> = {}): CardDef => compileCard({
  name, layout: 'normal', mana_cost: '', type_line: type, colors: [], keywords: [], oracle_text: text, ...extra,
} as OracleCard);
const manual = (d: CardDef): boolean => JSON.stringify(d.faces.map((f) => f.abilities)).includes('"manual"');

/** Answer what is asked until someone has priority: costs paid automatically, yes/no by `yes`, numbers by `n`, the first of the options or targets. */
function drive(s0: GameState, o: { yes?: (player: string) => boolean; n?: number } = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: o.n ?? p.min });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: p.objects.length > 0 ? [{ kind: 'object', id: p.objects[0]! }] : [{ kind: 'player', id: p.players[0]! }] });
    else if (p.kind === 'chooseOption' && (p as { options?: unknown[] }).options !== undefined && 'min' in p && (p as { min: number }).min === 0) s = answer(s, { kind: 'chooseOption', ids: [] });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: (o.yes ?? (() => true))(p.player) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const resolveAll = (s0: GameState, o: Parameters<typeof drive>[1] = {}): GameState => {
  let s = drive(s0, o);
  for (let guard = 0; guard < 60 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), o);
  return s;
};

describe('edh-k-1013: Temple of Khonshu (CR 614.1d, 614.12)', () => {
  const TEMPLE = mk('Test Shrine of Khonsu', 'Land', 'This land enters tapped unless you control a Dimension.\n{T}: Add {W} or {B}.');
  const DIM = mk('Test Plane Walker', 'Artifact Creature — Dimension', '', { power: '1', toughness: '1' });
  it('is automated', () => expect(manual(TEMPLE)).toBe(false));
  it('enters tapped when you control no Dimension', () => {
    const s0 = mpScenario({ defs: [TEMPLE], zones: { p1: { hand: ['Test Shrine of Khonsu'] } } });
    const s = act(s0, { type: 'playLand', player: 'p1', card: find(s0, 'Test Shrine of Khonsu', 'hand', 'p1') });
    expect(s.objects[find(s, 'Test Shrine of Khonsu', 'battlefield', 'p1')]!.tapped).toBe(true);
  });
  it('enters untapped when you control a Dimension; a Dimension an opponent controls does not count', () => {
    const own = mpScenario({ defs: [TEMPLE, DIM], zones: { p1: { hand: ['Test Shrine of Khonsu'], battlefield: ['Test Plane Walker'] } } });
    const a = act(own, { type: 'playLand', player: 'p1', card: find(own, 'Test Shrine of Khonsu', 'hand', 'p1') });
    expect(a.objects[find(a, 'Test Shrine of Khonsu', 'battlefield', 'p1')]!.tapped).toBe(false);
    const theirs = mpScenario({ defs: [TEMPLE, DIM], zones: { p1: { hand: ['Test Shrine of Khonsu'] }, p2: { battlefield: ['Test Plane Walker'] } } });
    const b = act(theirs, { type: 'playLand', player: 'p1', card: find(theirs, 'Test Shrine of Khonsu', 'hand', 'p1') });
    expect(b.objects[find(b, 'Test Shrine of Khonsu', 'battlefield', 'p1')]!.tapped).toBe(true);
  });
});

describe('edh-k-1013: Glava, Five-Advents Mage (CR 107.3, 601.2b, 602.2, 603.2)', () => {
  const GLAVA = mk('Test Advent Mage', 'Legendary Creature — Human Wizard',
    'Whenever you cast a permanent spell with {X} in its mana cost or activate an ability with {X} in its activation cost that isn\'t a mana ability, you may have the value of X become 5. Do this only once each turn.', { power: '2', toughness: '2' });
  const HYDRA = mk('Test Hydra Colossus', 'Creature — Hydra', 'Test Hydra Colossus enters with X +1/+1 counters on it.', { mana_cost: '{X}{G}', power: '0', toughness: '0' });
  const SPELL = mk('Test Fizzle Burst', 'Instant', 'Draw X cards.', { mana_cost: '{X}{G}' });
  const PUMP = mk('Test Counter Fountain', 'Artifact', '{X}, {T}: Put X +1/+1 counters on target creature you control.');
  const counters = (s: GameState, id: string): number => s.objects[id]!.counters['+1/+1'] ?? 0;
  const lands = (n: number): string[] => Array(n).fill('Forest') as string[];
  it('is automated', () => expect([GLAVA, HYDRA, PUMP].map(manual)).toEqual([false, false, false]));
  it('casting a permanent spell with X = 2: the trigger lets X become 5 (the Hydra enters with five counters), no more mana is paid', () => {
    const s0 = mpScenario({ cards: ['Forest'], defs: [GLAVA, HYDRA], zones: { p1: { hand: ['Test Hydra Colossus'], battlefield: ['Test Advent Mage', ...lands(3)] } } });
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Hydra Colossus', 'hand', 'p1') }), { n: 2 });
    const hydra = find(s, 'Test Hydra Colossus', 'battlefield', 'p1');
    expect(counters(s, hydra)).toBe(5);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.objects[id]!.tapped).length).toBe(3);
  });
  it('declining ("may"): the Hydra enters with the X that was paid', () => {
    const s0 = mpScenario({ cards: ['Forest'], defs: [GLAVA, HYDRA], zones: { p1: { hand: ['Test Hydra Colossus'], battlefield: ['Test Advent Mage', ...lands(3)] } } });
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Hydra Colossus', 'hand', 'p1') }), { n: 2, yes: () => false });
    expect(counters(s, find(s, 'Test Hydra Colossus', 'battlefield', 'p1'))).toBe(2);
  });
  it('negative: a spell that is not a permanent spell (an instant with X) does not trigger it', () => {
    const s0 = mpScenario({ cards: ['Forest'], defs: [GLAVA, SPELL], zones: { p1: { hand: ['Test Fizzle Burst'], battlefield: ['Test Advent Mage', ...lands(3)] } } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Fizzle Burst', 'hand', 'p1') });
    const t = drive(s, { n: 2 });
    expect(t.zones.stack.length).toBe(1);
    expect(t.zones.stack.map((id) => nameOf(t, id))).toEqual(['Test Fizzle Burst']);
  });
  it('an activated ability with X in its cost: X becomes 5 (five counters for X = 2)', () => {
    const s0 = mpScenario({ cards: ['Forest'], defs: [GLAVA, PUMP, HYDRA], zones: { p1: { battlefield: ['Test Advent Mage', 'Test Counter Fountain', ...lands(3)] } } });
    const src = find(s0, 'Test Counter Fountain', 'battlefield', 'p1');
    let s = act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key });
    s = resolveAll(s, { n: 2 });
    expect(counters(s, find(s, 'Test Advent Mage', 'battlefield', 'p1'))).toBe(5);
  });
  it('once each turn: the second X spell of the turn keeps the X that was paid', () => {
    const s0 = mpScenario({ cards: ['Forest'], defs: [GLAVA, HYDRA, mk('Test Hydra Lesser', 'Creature — Hydra', 'Test Hydra Lesser enters with X +1/+1 counters on it.', { mana_cost: '{X}{G}', power: '0', toughness: '0' })], zones: { p1: { hand: ['Test Hydra Colossus', 'Test Hydra Lesser'], battlefield: ['Test Advent Mage', ...lands(6)] } } });
    let s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Hydra Colossus', 'hand', 'p1') }), { n: 1 });
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Hydra Lesser', 'hand', 'p1') }), { n: 1 });
    expect(counters(s, find(s, 'Test Hydra Colossus', 'battlefield', 'p1'))).toBe(5);
    expect(counters(s, find(s, 'Test Hydra Lesser', 'battlefield', 'p1'))).toBe(1);
  });
});

describe('edh-k-1013: Yume, Chronicler of Valor (CR 702.132a, 601.2h, 601.2i, 121.1)', () => {
  const YUME = mk('Test Chronicle Keeper', 'Legendary Creature — Human Druid',
    'The first spell you cast during each of your turns has assist. When you cast that spell, if another player spent mana to cast it, you and that player each draw a card.', { power: '2', toughness: '2' });
  const SORC = (n: string) => mk(n, 'Sorcery', 'You gain 1 life.', { mana_cost: '{3}{R}' });
  const hand = (s: GameState, p: string): number => s.zones.hand[p]!.length;
  const setup = () => mpScenario({ cards: ['Mountain', 'Forest'], defs: [YUME, SORC('Test First Sorcery'), SORC('Test Second Sorcery')], zones: {
    p1: { hand: ['Test First Sorcery', 'Test Second Sorcery'], battlefield: ['Test Chronicle Keeper', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'] },
    p2: { battlefield: ['Forest', 'Forest', 'Forest'] },
  } });
  /** Cast it: what comes first is the choice of a helper (assist), if the spell has it, then the payment. */
  const cast = (s: GameState, name: string): GameState => act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  it('is automated', () => expect(manual(YUME)).toBe(false));
  it('the first spell of your turn has assist: an opponent pays 2 of its generic mana, and you and that player each draw a card', () => {
    const s0 = setup();
    let s = cast(s0, 'Test First Sorcery');
    expect(s.pending).toMatchObject({ kind: 'chooseOption', player: 'p1' });
    s = answer(s, { kind: 'chooseOption', ids: ['p2'] });
    s = answer(s, { kind: 'chooseNumber', n: 2 });
    s = resolveAll(s);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && s.objects[id]!.tapped).length).toBe(2);
    expect(hand(s, 'p1')).toBe(hand(s0, 'p1') - 1 + 1);
    expect(hand(s, 'p2')).toBe(hand(s0, 'p2') + 1);
    expect(hand(s, 'p3')).toBe(hand(s0, 'p3'));
  });
  it('negative: nobody helped, nobody draws', () => {
    const s0 = setup();
    const s = resolveAll(answer(cast(s0, 'Test First Sorcery'), { kind: 'chooseOption', ids: [] }));
    expect(hand(s, 'p1')).toBe(hand(s0, 'p1') - 1);
    expect(hand(s, 'p2')).toBe(hand(s0, 'p2'));
  });
  it('negative: a helper who pays 0 is not a helper', () => {
    const s0 = setup();
    let s = answer(cast(s0, 'Test First Sorcery'), { kind: 'chooseOption', ids: ['p2'] });
    s = resolveAll(answer(s, { kind: 'chooseNumber', n: 0 }));
    expect(hand(s, 'p1')).toBe(hand(s0, 'p1') - 1);
    expect(hand(s, 'p2')).toBe(hand(s0, 'p2'));
  });
  it('the assist makes a spell castable that the caster cannot pay alone (Yume gives it before the cost is checked); not the second spell', () => {
    const s0 = mpScenario({ cards: ['Mountain', 'Forest'], defs: [YUME, SORC('Test First Sorcery'), SORC('Test Second Sorcery')], zones: {
      p1: { hand: ['Test First Sorcery'], battlefield: ['Test Chronicle Keeper', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Forest', 'Forest', 'Forest'] } } });
    let s = answer(cast(s0, 'Test First Sorcery'), { kind: 'chooseOption', ids: ['p2'] });
    s = resolveAll(answer(s, { kind: 'chooseNumber', n: 2 }));
    expect(s.zones.stack.length).toBe(0);
    expect(hand(s, 'p2')).toBe(hand(s0, 'p2') + 1);
  });
  it('negative: the second spell of the turn has no assist (nobody is asked)', () => {
    const s0 = setup();
    const first = resolveAll(answer(cast(s0, 'Test First Sorcery'), { kind: 'chooseOption', ids: [] }));
    const second = cast(first, 'Test Second Sorcery');
    expect(second.pending?.kind).not.toBe('chooseOption');
  });
});

describe('edh-k-1013: Zagorka, Mother of Sanctum (CR 101.4, 608.2d, 111.1, 508.1b, 611.2a)', () => {
  const ZAGORKA = mk('Test Sanctum Keeper', 'Legendary Creature — Human Peasant',
    'Vigilance, trample\nAt the beginning of your end step, each player may create a tapped land token named Sanctum with "{T}: Add one mana of any color." Each opponent who does can\'t attack you during their next turn.', { power: '2', toughness: '2' });
  const GRUNT = mk('Test Grunt', 'Creature — Goblin', '', { power: '2', toughness: '2' });
  const sanctums = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && nameOf(s, id) === 'Sanctum');
  /** To the end step of turn 1 (p1's), the trigger answered by `yes`; the trigger resolves; returns the state still in that end step. */
  function endStep(yes: (p: string) => boolean): GameState {
    let s = mpScenario({ defs: [ZAGORKA, GRUNT], zones: { p1: { battlefield: ['Test Sanctum Keeper'] }, p2: { battlefield: ['Test Grunt'] }, p3: { battlefield: ['Test Grunt'] }, p4: { battlefield: ['Test Grunt'] } } });
    for (let guard = 0; guard < 200 && !(s.turn.step === 'end' && s.zones.stack.length > 0); guard++) {
      const d = s.pending;
      if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = act(s, { type: 'pass', player: d!.player });
    }
    return resolveAll(s, { yes });
  }
  it('is automated', () => expect(manual(ZAGORKA)).toBe(false));
  it('each player who chooses to creates a tapped Sanctum land token that taps for any color; the others create none', () => {
    const s = endStep((p) => p !== 'p4');
    expect(['p1', 'p2', 'p3'].map((p) => sanctums(s, p).length)).toEqual([1, 1, 1]);
    expect(sanctums(s, 'p4')).toHaveLength(0);
    expect(sanctums(s, 'p2').every((id) => s.objects[id]!.tapped)).toBe(true);
  });
  it('an opponent who created one cannot attack Zagorka\'s controller during their next turn, but can attack the others; one who did not can attack her', () => {
    let s = endStep((p) => p === 'p2'); // only p2 chose to
    for (let guard = 0; guard < 200 && !(s.turn.number === 2 && s.pending?.kind === 'declareAttackers'); guard++) {
      const d = s.pending;
      if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = d!.kind === 'priority' ? act(s, { type: 'pass', player: d.player }) : drive(s);
    }
    expect(s.pending).toMatchObject({ kind: 'declareAttackers', player: 'p2' });
    const grunt = find(s, 'Test Grunt', 'battlefield', 'p2');
    expect(() => answer(s, { kind: 'declareAttackers', attacks: [{ attacker: grunt, defender: 'p1' }] })).toThrow();
    expect(() => answer(s, { kind: 'declareAttackers', attacks: [{ attacker: grunt, defender: 'p3' }] })).not.toThrow();
  });
  it('negative: an opponent who declined is not restricted (p3 attacks p1 on their turn)', () => {
    let s = endStep((p) => p === 'p2');
    for (let guard = 0; guard < 300 && !(s.turn.number === 3 && s.pending?.kind === 'declareAttackers'); guard++) {
      const d = s.pending;
      if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = d!.kind === 'priority' ? act(s, { type: 'pass', player: d.player }) : drive(s);
    }
    expect(s.pending).toMatchObject({ kind: 'declareAttackers', player: 'p3' });
    const grunt = find(s, 'Test Grunt', 'battlefield', 'p3');
    expect(() => answer(s, { kind: 'declareAttackers', attacks: [{ attacker: grunt, defender: 'p1' }] })).not.toThrow();
  });
});
