/**
 * edh-k-1004: "Whenever you discard one or more cards at random, select one or more targets at random, choose one or more modes at random, flip one or more coins, or roll one or more dice"
 * played through the engine with synthetic cards (invented names), four-player games. CR cites from memory.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type PlayerId } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
function drive(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (p.options as string[]).slice(0, p.min) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
function settle(s0: GameState): GameState {
  let s = drive(s0);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }));
  return s;
}
const cast = (s: GameState, name: string, player: PlayerId = 'p1'): GameState => settle(drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) })));

const WATCHER = card('Test Chance Watcher', 'Legendary Creature — Goblin', 'Whenever you discard one or more cards at random, select one or more targets at random, choose one or more modes at random, flip one or more coins, or roll one or more dice, put a +1/+1 counter on this creature and create a tapped Treasure token.', { pt: ['1', '1'] });
const ROLL = card('Test Roll', 'Instant', 'Roll a d6.');
const ROLL2 = card('Test Roll Two', 'Instant', 'Roll two six-sided dice.');
const FLIP = card('Test Flip', 'Instant', 'Flip a coin.');
const DISCARD = card('Test Random Discard', 'Instant', 'Discard a card at random.');
const MODAL = card('Test Random Mode', 'Instant', 'Choose one at random —\n• You gain 1 life.\n• Draw a card.');
const FODDER = card('Test Fodder', 'Sorcery', '');
const DRAW = card('Test Draw', 'Instant', 'Draw a card.');
const DEFS = [MODAL, WATCHER, ROLL, ROLL2, FLIP, DISCARD, FODDER, DRAW];

const setup = (p1hand: string[], p2hand: string[] = []): GameState => mpScenario({ defs: DEFS, zones: { p1: { hand: p1hand, battlefield: ['Test Chance Watcher'], library: ['Test Fodder', 'Test Fodder'] }, p2: { hand: p2hand } } });
const treasures = (s: GameState): number => s.zones.battlefield.filter((id) => nameOf(s, id) === 'Treasure Token').length;
const counters = (s: GameState): number => { const id = s.zones.battlefield.find((x) => nameOf(s, x) === 'Test Chance Watcher')!; return s.objects[id]!.counters?.['+1/+1'] ?? 0; };

describe('CR 705.1, 706.1, 701.9b, 603.2c (Chira, All In): any use of chance by you triggers it once for each instruction', () => {
  it('is automated', () => expect(full(WATCHER)).toBe(true));
  it('rolling a die triggers it', () => { const s = cast(setup(['Test Roll']), 'Test Roll'); expect(counters(s)).toBe(1); expect(treasures(s)).toBe(1); });
  it('rolling two dice at once is one occurrence', () => { const s = cast(setup(['Test Roll Two']), 'Test Roll Two'); expect(counters(s)).toBe(1); expect(treasures(s)).toBe(1); });
  it('flipping a coin (nobody calls it) triggers it', () => { const s = cast(setup(['Test Flip']), 'Test Flip'); expect(counters(s)).toBe(1); expect(treasures(s)).toBe(1); });
  it('discarding a card at random triggers it', () => { const s = cast(setup(['Test Random Discard', 'Test Fodder', 'Test Fodder']), 'Test Random Discard'); expect(counters(s)).toBe(1); expect(treasures(s)).toBe(1); });
  it('choosing a mode at random triggers it', () => { expect(full(MODAL)).toBe(true); const s = cast(setup(['Test Random Mode']), 'Test Random Mode'); expect(counters(s)).toBe(1); expect(treasures(s)).toBe(1); });
  it('negative: drawing a card is no use of chance', () => { const s = cast(setup(['Test Draw']), 'Test Draw'); expect(counters(s)).toBe(0); expect(treasures(s)).toBe(0); });
});
