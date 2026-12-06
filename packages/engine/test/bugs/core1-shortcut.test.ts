import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, legalActions, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';
import { activate, cast, target } from '../m5/cr-examples/helpers';

const card = (c: Partial<OracleCard>) => compileCard({ layout: 'normal', ...c } as OracleCard);

const acceptAll = (s: GameState): GameState => {
  let t = s;
  while (t.pending?.kind === 'shortcut') t = applyAction(t, { type: 'answer', player: t.pending.player, decisionId: t.pending.id, answer: { kind: 'shortcut' } }).state;
  return t;
};

describe('a loop shortcut repeats a loop that asks to order two simultaneous triggers (CR 733.1-733.2, 603.3b)', () => {
  const defs = [
    card({ name: 'Intruder Alarm', mana_cost: '{2}{U}', type_line: 'Enchantment', colors: ['U'], oracle_text: "Creatures don't untap during their controllers' untap steps.\nWhenever a creature enters, untap all creatures." }),
    card({ name: 'Midnight Guard', mana_cost: '{2}{W}', type_line: 'Creature — Human Soldier', power: '2', toughness: '3', colors: ['W'], oracle_text: 'Whenever another creature enters, untap this creature.' }),
    card({ name: 'Presence of Gond', mana_cost: '{2}{G}', type_line: 'Enchantment — Aura', colors: ['G'], oracle_text: 'Enchant creature\nEnchanted creature has "{T}: Create a 1/1 green Elf Warrior creature token."' }),
  ];
  it('Intruder Alarm + Midnight Guard + Presence of Gond: five more passes, the same order each time', () => {
    let s = scenario(['Plains', 'Forest'], { defs, p1: { battlefield: ['Intruder Alarm', 'Midnight Guard', 'Forest', 'Forest', 'Plains'], hand: ['Presence of Gond'] } });
    const guard = find(s, 'Midnight Guard', 'battlefield');
    s = cast(s, 'Presence of Gond', [target(guard)]);
    s = pass(pass(s));
    let asked = 0;
    for (let i = 0; i < 3; i++) {
      s = activate(s, guard);
      s = pass(s); s = pass(s);
      if (s.pending!.kind === 'order') { asked++; s = answer(s, { kind: 'order', ids: [...s.pending!.items.map((x) => x.id)].reverse() }); }
      while (s.zones.stack.length) s = pass(pass(s));
    }
    expect(asked).toBe(3);
    const elves = (t: GameState) => t.zones.battlefield.filter((id) => t.objects[id]!.kind === 'token').length;
    const before = elves(s);
    const t = acceptAll(applyAction(s, { type: 'shortcut', player: 'p1', steps: 4, times: 5 }).state);
    expect(t.log.some((e) => /Put every item in order|no longer goes the same way/.test(e.text))).toBe(false);
    expect(elves(t)).toBe(before + 5);
  });

  it('an order answer that names other items than the ones offered is still refused outside a shortcut', () => {
    let s = scenario(['Plains', 'Forest'], { defs, p1: { battlefield: ['Intruder Alarm', 'Midnight Guard', 'Forest', 'Forest', 'Plains'], hand: ['Presence of Gond'] } });
    const guard = find(s, 'Midnight Guard', 'battlefield');
    s = cast(s, 'Presence of Gond', [target(guard)]);
    s = pass(pass(s));
    s = activate(s, guard);
    s = pass(s); s = pass(s);
    expect(s.pending!.kind).toBe('order');
    const d = s.pending!;
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'order', ids: ['t900', 't901'] } });
    expect(r.error?.message).toMatch(/Put every item in order/);
    expect(r.state).toBe(s);
  });
});

describe('a loop shortcut does not replay an order of cards on other cards (CR 733.2)', () => {
  it('putting the top two cards on the bottom in any order: the second pass asks again', () => {
    const SORTER = card({ name: 'Test Bottom Sorter', mana_cost: '{1}', type_line: 'Artifact', oracle_text: '{0}: Look at the top two cards of your library, then put them on the bottom of your library in any order.' });
    let s = scenario(['Plains', 'Forest', 'Island', 'Swamp', 'Mountain'], { defs: [SORTER], p1: { battlefield: ['Test Bottom Sorter'], library: ['Plains', 'Forest', 'Island', 'Swamp', 'Mountain', 'Plains', 'Forest', 'Island'] } });
    const src = find(s, 'Test Bottom Sorter', 'battlefield', 'p1');
    s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === src)!.action);
    s = pass(pass(s));
    const d = s.pending!;
    if (d.kind !== 'order') throw new Error(`expected an order decision, got ${d.kind}`);
    s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id).reverse() });
    while (s.zones.stack.length) s = pass(pass(s));
    const t = acceptAll(applyAction(s, { type: 'shortcut', player: 'p1', steps: 2, times: 3 }).state);
    expect(t.log.some((e) => /no longer goes the same way/.test(e.text))).toBe(true);
  });
});

describe('a loop shortcut of 1,000 passes that makes a token each pass finishes in reasonable time', () => {
  it('a {0} token maker, 1,000 passes', () => {
    const MAKER = card({ name: 'Soldier Maker', mana_cost: '{1}', type_line: 'Artifact', oracle_text: '{0}: Create a 1/1 white Soldier creature token.' });
    let s = scenario([], { defs: [MAKER], p1: { battlefield: ['Soldier Maker'] } });
    const src = find(s, 'Soldier Maker', 'battlefield', 'p1');
    s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === src)!.action);
    s = act(act(s, { type: 'pass', player: 'p1' }), { type: 'pass', player: 'p2' });
    const t0 = Date.now();
    s = answer(act(s, { type: 'shortcut', player: 'p1', steps: 2, times: 1000 }), { kind: 'shortcut' });
    const ms = Date.now() - t0;
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token').length).toBe(250); // a player controls at most 250 tokens (core/zones.ts MAX_TOKENS_PER_PLAYER): the later passes make none
    expect(ms).toBeLessThan(30_000);
  }, 300_000);
});
