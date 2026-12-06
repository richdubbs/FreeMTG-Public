/**
 * Round edh-j-315: Giant Albatross played through the engine with synthetic cards (invented names, design 6.10). CR 120.1, 400.7, 603.10a, 118.12, 701.8a, 701.19c cited from memory (unverified).
 * Scryfall rulings of Giant Albatross (2004-10-04, unverified from memory): only creatures that dealt damage to it this turn are affected; each of their controllers decides whether to pay 2 life.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, lands, pass as passPriority, scenario } from '../../m6/dfc/support';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';
const BIRD = card('Test Frail Bird', 'Creature — Bird', "When this creature dies, you may pay {1}{U}. If you do, for each creature that dealt damage to this creature this turn, destroy that creature unless its controller pays 2 life. A creature destroyed this way can't be regenerated.", { pt: ['1', '1'] });
const PINGER = card('Test Pin Imp', 'Creature — Imp', '{T}: ~ deals 1 damage to target creature.', { pt: ['1', '1'] });
const BYSTANDER = card('Test Idle Ox', 'Creature — Ox', '', { pt: ['2', '2'] });
const onBf = (s: GameState, name: string): string[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name);
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;

/** Answer the decisions up to priority; `payLife` answers the yes/no of the life payment, the first yes/no (the optional {1}{U}) is `payMana`. */
function run(s0: GameState, o: { payMana: boolean; payLife: boolean }): GameState {
  let s = s0;
  const yes = [o.payMana, o.payLife, o.payLife];
  for (let i = 0; i < 80 && s.pending && s.pending.kind !== 'priority'; i++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: yes.shift() ?? false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function pass(s0: GameState, o: { payMana: boolean; payLife: boolean }): GameState {
  let s = run(s0, o);
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = run(passPriority(s), o);
  return s;
}
function ping(s: GameState, imp: string, bird: string): GameState {
  const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && !x.isMana && x.object === imp);
  expect(a, 'the imp can ping').toBeDefined();
  let t = act(s, a!.action);
  if (t.pending?.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bird }] });
  return t;
}
const board = (extra: string[] = []): GameState => scenario(lands('Island', 2), { defs: [BIRD, PINGER, BYSTANDER], p1: { battlefield: ['Test Frail Bird', 'Test Pin Imp', 'Island', 'Island', ...extra] }, p2: { battlefield: [] } });

describe('Giant Albatross: destroy each creature that dealt damage to it this turn unless its controller pays 2 life (CR 120.1, 118.12, 701.19c)', () => {
  it('is fully automated', () => expect(full(BIRD), JSON.stringify(BIRD.automation)).toBe(true));
  it('the damager is destroyed when its controller does not pay 2 life', () => {
    const s0 = board(['Test Idle Ox']);
    const bird = find(s0, 'Test Frail Bird', 'battlefield', 'p1'), imp = find(s0, 'Test Pin Imp', 'battlefield', 'p1');
    const s = pass(ping(s0, imp, bird), { payMana: true, payLife: false });
    expect(onBf(s, 'Test Frail Bird')).toHaveLength(0);
    expect(onBf(s, 'Test Pin Imp')).toHaveLength(0);
    expect(onBf(s, 'Test Idle Ox')).toHaveLength(1); // negative: it never damaged the bird
    expect(life(s, 'p1')).toBe(20);
  });
  it('paying 2 life keeps the damager', () => {
    const s0 = board();
    const bird = find(s0, 'Test Frail Bird', 'battlefield', 'p1'), imp = find(s0, 'Test Pin Imp', 'battlefield', 'p1');
    const s = pass(ping(s0, imp, bird), { payMana: true, payLife: true });
    expect(onBf(s, 'Test Frail Bird')).toHaveLength(0);
    expect(onBf(s, 'Test Pin Imp')).toHaveLength(1);
    expect(life(s, 'p1')).toBe(18);
  });
  it('negative: not paying {1}{U} destroys nothing', () => {
    const s0 = board();
    const bird = find(s0, 'Test Frail Bird', 'battlefield', 'p1'), imp = find(s0, 'Test Pin Imp', 'battlefield', 'p1');
    const s = pass(ping(s0, imp, bird), { payMana: false, payLife: false });
    expect(onBf(s, 'Test Frail Bird')).toHaveLength(0);
    expect(onBf(s, 'Test Pin Imp')).toHaveLength(1);
    expect(life(s, 'p1')).toBe(20);
  });
});
