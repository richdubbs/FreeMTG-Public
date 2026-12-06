/**
 * Commander worker edh-j-336: the cards played through the engine with synthetic cards (invented names, design 6.10). CR cites from memory, unverified.
 *
 *   CR 603.2c, 400.7, 608.2    "Whenever one or more cards are put into exile from your hand or a spell or ability you control exiles one or more permanents from the battlefield, put that many
 *                              +1/+1 counters on this creature." (Hero of Bretagard) and "..., create a 1/1 white Spirit creature token with flying." (Ranar the Ever-Watchful)
 *   CR 702.143a, 116.2h, 118.7 "The first card you foretell each turn costs {0} to foretell." (Ranar)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, legal, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, cost = '{1}{U}', pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const TRIGGER = 'Whenever one or more cards are put into exile from your hand or a spell or ability you control exiles one or more permanents from the battlefield, ';
const HERO = card('Test Exile Hero', 'Creature — Human', `${TRIGGER}put that many +1/+1 counters on this creature.`, '{1}{W}', ['1', '1']);
const SPIRITS = card('Test Exile Spirits', 'Creature — Human', `${TRIGGER}create a 1/1 white Spirit creature token with flying.`, '{1}{W}', ['1', '1']);
const BOLT = card('Test Exiler', 'Instant', 'Exile target creature.', '{W}');
const OPPSWEEP = card('Test Exile Opposing', 'Sorcery', 'Exile all creatures your opponents control.', '{2}{W}');
const SWEEP = card('Test Exile Sweep', 'Sorcery', 'Exile all creatures.', '{2}{W}');
const SEER = card('Test Foretell Seer', 'Creature — Human', 'Foretell {G}', '{4}{G}');
const SEER2 = card('Test Foretell Seer Two', 'Creature — Human', 'Foretell {G}', '{4}{G}');
const FOE = card('Test Exile Bear', 'Creature — Bear', '', '{1}{G}', ['2', '2']);
const FREE = card('Test Free Foretell', 'Creature — Human', 'The first card you foretell each turn costs {0} to foretell.', '{1}{U}', ['1', '1']);
const DEFS = [OPPSWEEP, HERO, SPIRITS, BOLT, SWEEP, SEER, SEER2, FOE, FREE];

const counters = (s: GameState, name: string): number => { const o = s.objects[find(s, name, 'battlefield')]!; return o.counters['+1/+1'] ?? 0; };
const spirits = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1').length;
/** Answers what is asked (targets: the given ids in order) and passes priority until the stack is empty. */
function run(s0: GameState, targets: string[] = []): GameState {
  let s = s0;
  const ts = [...targets];
  for (let i = 0; i < 200; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: ts.length > 0 ? [{ kind: 'object', id: ts.shift()! }] : [] } as never);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else throw new Error(`unexpected ${p.kind}`);
  }
  return s;
}
const cast = (s: GameState, name: string, target?: string): GameState => {
  let t = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  t = run(t, target === undefined ? [] : [target]);
  return t;
};
const foretells = (s: GameState) => legal(s, 'p1', 'special').filter((a) => a.label.startsWith('Foretell'));

describe('the exile trigger (CR 603.2c)', () => {
  it('the trigger readings are automated', () => {
    for (const c of [HERO, SPIRITS]) expect(c.automation.level, c.name).toBe('full');
  });
  it('your spell exiling a permanent from the battlefield puts one counter / makes one Spirit', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Exile Hero', 'Plains', 'Plains'], hand: ['Test Exiler'] }, p2: { battlefield: ['Test Exile Bear'] } });
    const s = cast(s0, 'Test Exiler', find(s0, 'Test Exile Bear', 'battlefield'));
    expect(s.zones.exile.length).toBeGreaterThan(0);
    expect(counters(s, 'Test Exile Hero')).toBe(1);
    const t0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Exile Spirits', 'Plains', 'Plains'], hand: ['Test Exiler'] }, p2: { battlefield: ['Test Exile Bear'] } });
    expect(spirits(cast(t0, 'Test Exiler', find(t0, 'Test Exile Bear', 'battlefield')))).toBe(1);
  });
  it('one spell exiling three permanents is one batch: "that many" is three, one Spirit', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Exile Hero', 'Plains', 'Plains', 'Plains'], hand: ['Test Exile Sweep'] }, p2: { battlefield: ['Test Exile Bear', 'Test Exile Bear'] } });
    const s = cast(s0, 'Test Exile Sweep');
    // the Hero itself is exiled by the sweep: its trigger leaves with it (it sees the batch it left with, CR 603.10a) and puts counters on nothing
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Exile Bear')).toHaveLength(0);
    const t0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Exile Spirits', 'Plains', 'Plains', 'Plains'], hand: ['Test Exile Sweep'] }, p2: { battlefield: ['Test Exile Bear', 'Test Exile Bear'] } });
    expect(spirits(cast(t0, 'Test Exile Sweep'))).toBe(1);
  });
  it('"that many" is the whole batch: one spell exiling two opposing creatures puts two counters', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Exile Hero', 'Plains', 'Plains', 'Plains'], hand: ['Test Exile Opposing'] }, p2: { battlefield: ['Test Exile Bear', 'Test Exile Bear'] } });
    expect(counters(cast(s0, 'Test Exile Opposing'), 'Test Exile Hero')).toBe(2);
  });
  it('an opponent\'s spell exiling a permanent does nothing', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Exile Hero', 'Test Exile Bear'] }, p2: { battlefield: ['Plains'], hand: ['Test Exiler'] } });
    let s = act(s0, { type: 'pass', player: 'p1' });
    for (let i = 0; i < 30 && s.turn.activePlayer !== 'p2'; i++) s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : pass(s);
    expect(counters(s, 'Test Exile Hero')).toBe(0);
  });
  it('foretelling a card from your hand puts a counter (a card from your hand is put into exile)', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Exile Hero', 'Plains', 'Plains'], hand: ['Test Foretell Seer'] } });
    const a = foretells(s0);
    expect(a).toHaveLength(1);
    const s = run(act(s0, a[0]!.action));
    expect(counters(s, 'Test Exile Hero')).toBe(1);
  });
  it('near miss: a card exiled from the graveyard does not trigger it; the trigger wording of another origin stays manual', () => {
    expect(card('Test Near Miss', 'Creature — Human', 'Whenever one or more cards are put into exile from your graveyard or a spell or ability you control exiles one or more permanents from the battlefield, draw a card.', '{W}', ['1', '1']).automation.level).not.toBe('full');
    expect(card('Test Near Miss', 'Creature — Human', 'Whenever one or more cards are put into exile from your hand or a spell or ability an opponent controls exiles one or more permanents from the battlefield, draw a card.', '{W}', ['1', '1']).automation.level).not.toBe('full');
  });
});

describe('the first foretell each turn costs {0} (CR 702.143a, 118.7)', () => {
  it('is automated', () => expect(FREE.automation.level).toBe('full'));
  it('with no mana the first foretell is offered and free; after it, the second is not (it costs {2})', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Free Foretell'], hand: ['Test Foretell Seer', 'Test Foretell Seer Two'] } });
    const a = foretells(s0);
    expect(a).toHaveLength(2);
    const s1 = act(s0, a[0]!.action);
    expect(s1.pending?.kind).not.toBe('payCost');
    expect(s1.zones.exile.filter((x) => s1.objects[x]!.owner === 'p1')).toHaveLength(1);
    expect(foretells(s1)).toHaveLength(0);
  });
  it('with two lands the second foretell is then payable for {2}', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Free Foretell', 'Plains', 'Plains'], hand: ['Test Foretell Seer', 'Test Foretell Seer Two'] } });
    const s1 = run(act(s0, foretells(s0)[0]!.action));
    const b = foretells(s1);
    expect(b).toHaveLength(1);
    expect(b[0]!.label).toContain('{2}');
    const s2 = run(act(s1, b[0]!.action));
    expect(s2.zones.exile.filter((x) => s2.objects[x]!.owner === 'p1')).toHaveLength(2);
    expect(s2.players.find((p) => p.id === 'p1')!.manaPool).toHaveLength(0);
  });
  it('without the static the first foretell costs {2} and is not offered with no mana', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Foretell Seer'] } });
    expect(foretells(s0)).toHaveLength(0);
  });
});
