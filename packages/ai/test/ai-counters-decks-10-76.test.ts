/**
 * 10-76: the computer playing a +1/+1 counters deck. Adapt (CR 701.46a) does nothing to a creature that already has a +1/+1 counter, so the computer
 * does not pay for it again (Basking Broodscale, real wording). Walking Ballista shooting in answer to a sweep (Pyroclasm) counts the sweep's damage: a
 * ping plus the sweep kills a 3/3 (CR 120.3, 608.2, 704.5g), so it is not thrown at the opponent's face; lost anyway to -1/-1 counters (Skinrender), it shoots
 * every counter it has at a creature first. Felidar Retreat's landfall mode (CR 700.2): a counter on each of two or more creatures beats one 2/2 token.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
const card = (name: string, type_line: string, oracle_text: string, mana_cost: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', type_line, oracle_text, mana_cost, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
const DEFS: CardDef[] = [
  card('Basking Broodscale', 'Creature — Eldrazi Lizard', '{1}{G}: Adapt 1. (If this creature has no +1/+1 counters on it, put a +1/+1 counter on it.)\nWhenever one or more +1/+1 counters are put on this creature, you may create a 0/1 colorless Eldrazi Spawn creature token with "Sacrifice this token: Add {C}."', '{1}{G}', ['2', '2']),
  card('Walking Ballista', 'Artifact Creature — Construct', 'This creature enters with X +1/+1 counters on it.\n{4}: Put a +1/+1 counter on this creature.\nRemove a +1/+1 counter from this creature: It deals 1 damage to any target.', '{X}{X}', ['0', '0']),
  card('Pyroclasm', 'Sorcery', 'Pyroclasm deals 2 damage to each creature.', '{1}{R}'),
  card('Test Ogre', 'Creature — Ogre', '', '{2}{R}', ['3', '3']),
  card('Test Kavu', 'Creature — Kavu', '', '{3}{R}', ['4', '2']),
  card('Felidar Retreat', 'Enchantment', 'Landfall — Whenever a land you control enters, choose one —\n• Create a 2/2 white Cat Beast creature token.\n• Put a +1/+1 counter on each creature you control. Those creatures gain vigilance until end of turn.', '{3}{W}'),
  card('Skinrender', 'Creature — Phyrexian Zombie', 'When this creature enters, put three -1/-1 counters on target creature.', '{2}{B}{B}', ['3', '3']),
];
const defNames = new Set(DEFS.map((d) => d.name));
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: NonNullable<Parameters<typeof scenario>[1]>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) if (!defNames.has(nameOf(x))) names.add(nameOf(x));
  const s = scenario([...names], { ...opts, defs: DEFS }) as S;
  s.players[1]!.stops = { ...AI_STOPS };
  return s;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
function bot(s: S): S {
  for (let i = 0; i < 40 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number): S {
  for (let i = 0; i < 800 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
function cast(s: S, name: string): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') s = ans(s, { kind: 'payCost', auto: true });
  return s;
}
/** Alice passes and answers her trigger's target with `target` until the stack is empty. */
function resolveAll(s: S, target?: string): S {
  for (let i = 0; i < 40 && !s.result; i++) {
    if (s.pending.player === 'p2') { s = bot(s); continue; }
    if (s.pending.kind === 'chooseTargets') { s = ans(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, target!, 'battlefield', 'p2') }] }); continue; }
    if (s.pending.kind !== 'priority') break;
    if (s.zones.stack.length === 0 && i > 0) break;
    s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lines = (s: GameState): string[] => s.log.map((l) => (l as { text?: string }).text ?? String(l));
const adapts = (s: GameState): number => lines(s).filter((t) => /activates Basking Broodscale/.test(t)).length;

describe('10-76: the computer with a counters deck', () => {
  it('does not adapt Basking Broodscale again once it has a +1/+1 counter (it would do nothing), nor sacrifice its Spawn to pay', () => {
    const s = run(sc({ p1: {}, p2: { battlefield: [{ name: 'Basking Broodscale', counters: { '+1/+1': 2 } }, 'Forest', 'Forest'] } }), 1);
    expect(adapts(s)).toBe(0);
  });
  it('still adapts it when it has no +1/+1 counter', () => {
    const s = run(sc({ p1: {}, p2: { battlefield: ['Basking Broodscale', 'Forest', 'Forest'] } }), 1);
    expect(adapts(s)).toBeGreaterThan(0);
    expect(lines(s)).toContain('A +1/+1 counter is put on Basking Broodscale.');
    // the Spawn's own ability names the token, not Basking Broodscale (CR 111.4)
    expect(lines(s).some((t) => t.includes('chooses to: create a 0/1 colorless Eldrazi Spawn creature token with "Sacrifice this token: Add {C}'))).toBe(true);
  });
  it('Walking Ballista answering Pyroclasm shoots the 3/3 the sweep leaves at 1 toughness, not the face', () => {
    let s = sc({ p1: { battlefield: ['Test Ogre', 'Mountain', 'Mountain'], hand: ['Pyroclasm'] }, p2: { battlefield: [{ name: 'Walking Ballista', counters: { '+1/+1': 2 } }] } });
    s = bot(step(cast(s, 'Pyroclasm'), { type: 'pass', player: 'p1' }));
    for (let i = 0; i < 20 && !s.result && s.zones.stack.length > 0; i++) s = s.pending.player === 'p2' ? bot(s) : step(s, { type: 'pass', player: 'p1' });
    expect(lines(s), lines(s).slice(-12).join(' | ')).toContain('Walking Ballista deals 1 damage to Test Ogre.');
    expect(lines(s).some((t) => t.startsWith('Test Ogre is destroyed')), lines(s).slice(-12).join(' | ')).toBe(true);
  });
  it('Walking Ballista shoots its counters at a creature in answer to Skinrender\'s three -1/-1 counters, which kill it anyway', () => {
    let s = sc({ p1: { battlefield: ['Test Kavu', 'Swamp', 'Swamp', 'Swamp', 'Swamp'], hand: ['Skinrender'] }, p2: { battlefield: [{ name: 'Walking Ballista', counters: { '+1/+1': 3 } }] } });
    s = resolveAll(cast(s, 'Skinrender'), 'Walking Ballista');
    const shots = lines(s).filter((t) => /^Walking Ballista deals 1 damage/.test(t));
    expect(shots.length, lines(s).slice(-14).join(' | ')).toBeGreaterThanOrEqual(2);
    // the shots kill a creature (Skinrender with all three, or Test Kavu with two), they are not all thrown at Alice
    expect(lines(s).some((t) => /^(Skinrender|Test Kavu) is destroyed \(lethal damage from Walking Ballista\)/.test(t)), lines(s).slice(-14).join(' | ')).toBe(true);
  });
  it('Felidar Retreat: a +1/+1 counter on each of its creatures when it has two or more, the 2/2 Cat Beast with only one', () => {
    const mode = (n: number): string | undefined => {
      const s = run(sc({ p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Felidar Retreat', ...Array<string>(n).fill('Grizzly Bears')], hand: ['Plains'] } }), 2);
      return /\(mode: ([^)]*)\)/.exec(lines(s).find((t) => /Felidar Retreat triggers/.test(t)) ?? '')?.[1];
    };
    expect(mode(1)).toMatch(/^Create a 2\/2 white Cat Beast/);
    expect(mode(3)).toMatch(/^Put a \+1\/\+1 counter on each creature you control/);
  });
});
