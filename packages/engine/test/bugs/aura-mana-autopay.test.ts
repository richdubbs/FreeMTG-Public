import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, pool, put, scenario } from '../m3/scenario';

const oc = (name: string, mana_cost: string, type_line: string, oracle_text: string) => compileCard({ name, layout: 'normal', mana_cost, type_line, oracle_text, colors: [], keywords: [] } as unknown as OracleCard);
const WILD_GROWTH = oc('Wild Growth', '{G}', 'Enchantment — Aura', 'Enchant land\nWhenever enchanted land is tapped for mana, its controller adds an additional {G}.');
const BLUE_GROWTH = oc('Test Blue Growth', '{G}', 'Enchantment — Aura', 'Enchant land\nWhenever enchanted land is tapped for mana, its controller adds an additional {U}.');
const SPRAWL = oc('Utopia Sprawl', '{G}', 'Enchantment — Aura', 'Enchant Forest\nAs this Aura enters, choose a color.\nWhenever enchanted Forest is tapped for mana, its controller adds an additional one mana of the chosen color.');
const POOLS = oc('Calciform Pools', '', 'Land', '{T}: Add {C}.\n{1}, {T}: Put a storage counter on this land.\n{1}, Remove X storage counters from this land: Add X mana in any combination of {W} and/or {U}.');
const DRUID = oc('Test Druid', '{2}{G}', 'Creature — Elf Druid', '');

function castAuto(s0: GameState, name: string): GameState {
  const id = find(s0, name, 'hand', 'p1');
  const a = legalActions(s0, 'p1').find((x) => x.object === id && /^Cast/.test(x.label));
  if (!a) throw new Error('not castable: ' + legalActions(s0, 'p1').map((x) => x.label).join(' | '));
  let s = act(s0, a.action);
  for (let i = 0; i < 6 && s.pending && s.pending.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true } as never);
  return s;
}

describe('auto pay counts the extra mana of an aura on a land', () => {
  it('Wild Growth on a Forest pays {1}{G} by itself', () => {
    const s = scenario(['Grizzly Bears', 'Forest'], { p1: { battlefield: ['Forest', 'Plains'], hand: ['Grizzly Bears'] }, defs: [WILD_GROWTH] } as never);
    const forest = find(s, 'Forest', 'battlefield', 'p1');
    s.objects[put(s, 'p1', 'battlefield', 'Wild Growth')]!.attachedTo = forest;
    const t = castAuto(s, 'Grizzly Bears');
    expect(t.objects[forest]!.tapped).toBe(true);
    expect(t.objects[find(t, 'Plains', 'battlefield', 'p1')]!.tapped).toBe(false);
    expect(pool(t, 'p1')).toBe('');
  });

  it('two auras on one Forest and a floating {U} pay {2}{G} without tapping another land', () => {
    const s = scenario(['Forest'], { p1: { battlefield: ['Forest', 'Plains'], hand: ['Test Druid'] }, defs: [WILD_GROWTH, BLUE_GROWTH, DRUID, POOLS] } as never);
    const forest = find(s, 'Forest', 'battlefield', 'p1');
    s.objects[put(s, 'p1', 'battlefield', 'Wild Growth')]!.attachedTo = forest;
    s.objects[put(s, 'p1', 'battlefield', 'Test Blue Growth')]!.attachedTo = forest;
    s.players[0]!.manaPool.push({ type: 'U' } as never);
    const t = castAuto(s, 'Test Druid');
    expect(t.objects[forest]!.tapped).toBe(true);
    expect(t.objects[find(t, 'Plains', 'battlefield', 'p1')]!.tapped).toBe(false);
  });

  it('two Utopia Sprawls (green and blue) on one Forest, {C} floating and another Forest: {2}{G} taps only the enchanted Forest', () => {
    let s = scenario(['Forest'], { p1: { battlefield: ['Forest', 'Forest'], hand: ['Utopia Sprawl', 'Utopia Sprawl', 'Test Druid'] }, defs: [SPRAWL, DRUID] } as never);
    const [host, other] = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
    for (const color of ['G', 'U']) {
      s.players[0]!.manaPool.push({ type: 'G' } as never);
      s = act(s, legalActions(s, 'p1').find((x) => /^Cast Utopia Sprawl/.test(x.label))!.action);
      for (let i = 0; i < 30 && s.pending && !(s.pending.kind === 'priority' && s.zones.stack.length === 0); i++) {
        const k = s.pending.kind;
        s = k === 'priority' ? act(s, { type: 'pass', player: s.pending.player } as never)
          : answer(s, (k === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: host }] } : k === 'chooseColor' ? { kind: 'chooseColor', color } : { kind: 'payCost', auto: true }) as never);
      }
    }
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.attachedTo === host)).toHaveLength(2);
    expect(s.objects[host!]!.tapped || s.objects[other!]!.tapped).toBe(false);
    s.players[0]!.manaPool.push({ type: 'C' } as never);
    const t = castAuto(s, 'Test Druid');
    expect(t.objects[host!]!.tapped).toBe(true);
    expect(t.objects[other!]!.tapped).toBe(false);
  });
});

describe('a storage land emptied of one counter asks the plain colour question', () => {
  it('Calciform Pools, X = 1: no "(mana 1 of 1)"', () => {
    const s0 = scenario(['Forest'], { p1: { battlefield: [{ name: 'Calciform Pools', counters: { storage: 1 } }, 'Forest'] }, defs: [POOLS] } as never);
    const pools = find(s0, 'Calciform Pools', 'battlefield', 'p1');
    let s = act(s0, legalActions(s0, 'p1').find((a) => a.object === pools && /Remove X/.test(a.label))!.action);
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'chooseColor' && s.pending.kind !== 'priority'; i++) s = answer(s, (s.pending.kind === 'chooseNumber' ? { kind: 'chooseNumber', n: 1 } : { kind: 'payCost', auto: true }) as never);
    expect(s.pending?.kind).toBe('chooseColor');
    expect((s.pending as { prompt: string }).prompt).toBe('Choose the type of mana to add ({W} or {U}).');
    s = answer(s, { kind: 'chooseColor', color: 'U' } as never);
    expect(pool(s, 'p1')).toBe('U');
  });
});
