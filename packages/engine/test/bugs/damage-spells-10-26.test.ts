/**
 * Damage changed by replacement effects on a divided spell (CR 601.2d, 614.1a, 616.1): each recipient's damage is changed on its own, and each log line
 * names the source and the recipient, so the lines of one divided spell can be told apart.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, put, scenario } from '../m3/scenario';

const def = (c: Omit<OracleCard, 'layout'>): CardDef => compileCard({ layout: 'normal', ...c } as OracleCard);
const TORBRAN = def({ name: 'Torbran, Thane of Red Fell', mana_cost: '{1}{R}{R}{R}', type_line: 'Legendary Creature — Dwarf Noble', oracle_text: 'If a red source you control would deal damage to an opponent or a permanent an opponent controls, it deals that much damage plus 2 instead.', colors: ['R'], power: '2', toughness: '4' });
const UNICORN = def({ name: 'Benevolent Unicorn', mana_cost: '{1}{W}', type_line: 'Creature — Unicorn', oracle_text: 'If a spell would deal damage to a permanent or player, it deals that much damage minus 1 to that permanent or player instead.', colors: ['W'], power: '1', toughness: '2' });
const FORKED = def({ name: 'Forked Bolt', mana_cost: '{R}', type_line: 'Sorcery', oracle_text: 'Forked Bolt deals 2 damage divided as you choose among one or two targets.', colors: ['R'] });

function castSplit(withTorbran: boolean): { s: GameState; uni: string } {
  let s = scenario(['Mountain'], { defs: [TORBRAN, UNICORN, FORKED], p1: { hand: ['Forked Bolt'], battlefield: [...(withTorbran ? ['Torbran, Thane of Red Fell'] : []), 'Mountain'] }, p2: { battlefield: ['Benevolent Unicorn'] } });
  const uni = find(s, 'Benevolent Unicorn', 'battlefield', 'p2');
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Forked Bolt', 'hand', 'p1') });
  s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }, { kind: 'object', id: uni }] });
  if (s.pending?.kind === 'chooseDivision') s = answer(s, { kind: 'chooseDivision', amounts: [1, 1] });
  if (s.pending?.kind === 'payCost') s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } as never });
  for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = act(s, { type: 'pass', player: s.pending.player });
  return { s, uni };
}

describe('Forked Bolt divided 1 + 1 against Benevolent Unicorn', () => {
  it('each part loses 1, and each log line names the spell and who was spared', () => {
    const { s, uni } = castSplit(false);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(20);
    expect(s.objects[uni]!.damage ?? 0).toBe(0);
    const lines = s.log.map((l) => l.text);
    expect(lines).toContain('Benevolent Unicorn: Forked Bolt deals 0 damage to Bob instead of 1.');
    expect(lines).toContain('Benevolent Unicorn: Forked Bolt deals 0 damage to Benevolent Unicorn instead of 1.');
  }, 60000);

  it('with Torbran the affected player orders +2 and -1 for each part (CR 616.1): -1 first leaves no damage for Torbran to add to', () => {
    let { s, uni } = castSplit(true);
    for (let i = 0; i < 4 && s.pending?.kind === 'chooseReplacement'; i++) {
      const d = s.pending as unknown as { player: string; options: { id: string; label: string }[] };
      expect(d.player).toBe('p2');
      s = answer(s, { kind: 'chooseReplacement', id: d.options.find((o) => /^Benevolent Unicorn/.test(o.label))!.id });
    }
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(20);
    expect(s.objects[uni]!.damage ?? 0).toBe(0);
  }, 60000);
});

const PARIAH = def({ name: 'Pariah', mana_cost: '{2}{W}', type_line: 'Enchantment — Aura', oracle_text: 'Enchant creature\nAll damage that would be dealt to you is dealt to enchanted creature instead.', colors: ['W'] });
const GIANT = def({ name: 'Palisade Giant', mana_cost: '{4}{W}{W}', type_line: 'Creature — Giant Soldier', oracle_text: 'All damage that would be dealt to you and other permanents you control is dealt to this creature instead.', colors: ['W'], power: '2', toughness: '7' });
const BOLT = def({ name: 'Lightning Bolt', mana_cost: '{R}', type_line: 'Instant', oracle_text: 'Lightning Bolt deals 3 damage to any target.', colors: ['R'] });

describe('Pariah on an opponent\'s creature and Palisade Giant (CR 614.9, 616.1)', () => {
  it('the order question says which creature Pariah sends the damage to, and whose it is', () => {
    let s = scenario(['Mountain', 'Grizzly Bears'], { defs: [PARIAH, GIANT, BOLT], p1: { hand: ['Lightning Bolt'], battlefield: ['Palisade Giant', 'Mountain'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    const pariah = put(s, 'p1', 'battlefield', 'Pariah');
    (s.objects[pariah] as { attachedTo?: string }).attachedTo = bears;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
    if (s.pending?.kind === 'payCost') s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } as never });
    for (let i = 0; i < 4 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
    const d = s.pending as unknown as { kind: string; player: string; options: { id: string; label: string }[] };
    expect(d.kind).toBe('chooseReplacement');
    const labels = d.options.map((o) => o.label);
    expect(labels.find((l) => l.startsWith('Pariah'))).toMatch(/ It goes to Grizzly Bears \(Bob's\)\.$/);
    expect(labels.find((l) => l.startsWith('Palisade Giant'))).not.toMatch(/It goes to/);
    s = answer(s, { kind: 'chooseReplacement', id: d.options.find((o) => o.label.startsWith('Pariah'))!.id });
    expect(s.zones.battlefield.includes(bears)).toBe(false);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(20);
  }, 60000);
});
