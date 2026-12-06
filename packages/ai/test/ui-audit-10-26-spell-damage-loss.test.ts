/**
 * The computer's burn against "If a spell would deal damage to a permanent or player, it deals that much damage minus 1 ... instead" (Benevolent Unicorn,
 * CR 614.1a, 616.1): each recipient's part comes 1 smaller, so a 2-damage spell no longer kills the 1/2 Unicorn and a split must leave room for the loss.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, put, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
const card = (name: string, type_line: string, oracle_text: string, mana_cost: string, colors: string[], pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', type_line, oracle_text, mana_cost, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
const DEFS: CardDef[] = [
  card('Benevolent Unicorn', 'Creature — Unicorn', 'If a spell would deal damage to a permanent or player, it deals that much damage minus 1 to that permanent or player instead.', '{1}{W}', ['W'], ['1', '2']),
  card('Savannah Lions', 'Creature — Cat', '', '{W}', ['W'], ['2', '1']),
  card('Forked Bolt', 'Sorcery', 'Forked Bolt deals 2 damage divided as you choose among one or two targets.', '{R}', ['R']),
  card('Arc Lightning', 'Sorcery', 'Arc Lightning deals 3 damage divided as you choose among one, two, or three targets.', '{2}{R}', ['R']),
  card('Shock', 'Instant', 'Shock deals 2 damage to any target.', '{R}', ['R']),
  card('Lightning Bolt', 'Instant', 'Lightning Bolt deals 3 damage to any target.', '{R}', ['R']),
  card('Palisade Giant', 'Creature — Giant Soldier', 'All damage that would be dealt to you and other permanents you control is dealt to this creature instead.', '{4}{W}{W}', ['W'], ['2', '7']),
  card('Pariah', 'Enchantment — Aura', 'Enchant creature\nAll damage that would be dealt to you is dealt to enchanted creature instead.', '{2}{W}', ['W']),
];
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number): S {
  for (let i = 0; i < 800 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    if (k === 'chooseReplacement') { const d = s.pending as unknown as { options: { id: string; label: string }[] }; s = ans(s, { kind: k, id: (d.options.find((o) => /^Benevolent/.test(o.label)) ?? d.options[0]!).id }); continue; }
    s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const names = (s: GameState, who: string): string[] => s.zones.battlefield.filter((x) => s.objects[x]!.controller === who).map((x) => s.defs[s.objects[x]!.defId]!.name);
const casts = (s: GameState): string[] => s.log.map((l) => l.text).filter((t) => /^Bob casts /.test(t));
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const sc = (opts: NonNullable<Parameters<typeof scenario>[1]>): S => scenario(['Mountain', 'Plains'], { ...opts, defs: DEFS }) as S;

describe('the computer\'s burn against Benevolent Unicorn', () => {
  it('Shock is not spent on the 1/2 Unicorn: 2 minus 1 does not kill it', () => {
    const s = run(sc({ p1: { battlefield: ['Benevolent Unicorn'] }, p2: { battlefield: ['Mountain'], hand: ['Shock'] } }), 2);
    expect(casts(s).some((t) => /Shock targeting Benevolent Unicorn/.test(t))).toBe(false);
    expect(names(s, 'p1')).toContain('Benevolent Unicorn');
  });

  it('Forked Bolt is not aimed at the Unicorn', () => {
    const s = run(sc({ p1: { battlefield: ['Benevolent Unicorn'] }, p2: { battlefield: ['Mountain'], hand: ['Forked Bolt'] } }), 2);
    expect(casts(s).some((t) => /Forked Bolt targeting .*Benevolent Unicorn/.test(t))).toBe(false);
  });

  it('Arc Lightning against the Unicorn and Savannah Lions kills one of them (each part loses 1), not 2 + 1 that kills neither', () => {
    const s = run(sc({ p1: { battlefield: ['Benevolent Unicorn', 'Savannah Lions'] }, p2: { battlefield: ['Mountain', 'Mountain', 'Mountain'], hand: ['Arc Lightning'] } }), 2);
    expect(casts(s).some((t) => /Arc Lightning/.test(t))).toBe(true);
    expect(names(s, 'p1').filter((n) => n === 'Benevolent Unicorn' || n === 'Savannah Lions')).toHaveLength(1);
  });
});

describe('the computer\'s burn against a player whose damage goes elsewhere (CR 614.9)', () => {
  it('Palisade Giant: Lightning Bolt is not fired at the face of a player at 3 life (it would hit the Giant)', () => {
    const s = run(sc({ life: 3, p1: { battlefield: ['Palisade Giant'] }, p2: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] } }), 2);
    expect(casts(s).some((t) => /Lightning Bolt targeting Alice/.test(t))).toBe(false);
  });

  it('Pariah on Savannah Lions: Lightning Bolt kills the Lions rather than going at the face of a player at 3 life', () => {
    const s0 = sc({ life: 3, p1: { battlefield: ['Savannah Lions'] }, p2: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] } });
    const lions = s0.zones.battlefield.find((x) => s0.defs[s0.objects[x]!.defId]!.name === 'Savannah Lions')!;
    const pariah = put(s0, 'p1', 'battlefield', 'Pariah');
    (s0.objects[pariah] as { attachedTo?: string }).attachedTo = lions;
    const s = run(s0, 2);
    expect(casts(s).some((t) => /Lightning Bolt targeting Alice/.test(t))).toBe(false);
    expect(names(s, 'p1')).not.toContain('Savannah Lions');
  });

  it('without a redirection the same Bolt goes at the face for the win', () => {
    const s = run(sc({ life: 3, p1: { battlefield: ['Savannah Lions'] }, p2: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] } }), 2);
    expect(lifeOf(s, 'p1')).toBeLessThanOrEqual(0);
  });
});
