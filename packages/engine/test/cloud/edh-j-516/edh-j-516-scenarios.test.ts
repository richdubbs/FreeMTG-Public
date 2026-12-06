/**
 * Round edh-j-516 (Commander group B/D, worker J): Remove Enchantments' wording ("Return to your hand all enchantments you both own and control, all Auras you own attached to permanents you control,
 * and all Auras you own attached to attacking creatures your opponents control. Then destroy all other enchantments you control, all other Auras attached to permanents you control, and all other
 * Auras attached to attacking creatures your opponents control."), played by the engine with synthetic cards (invented names, design 6.10) compiled by the game's default compiler, in four-player
 * games, with the negative cases. The caster is p2; p1 is the active player and attacks p2. CR cites from memory, unverified: 400.7, 303.4, 506.4, 109.5.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
function settle(s0: GameState): GameState {
  let s = s0;
  for (let g = 0; g < 200 && s.pending; g++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const SWEEP = card('Test Sweep', 'Instant', 'Return to your hand all enchantments you both own and control, all Auras you own attached to permanents you control, and all Auras you own attached to attacking creatures your opponents control. Then destroy all other enchantments you control, all other Auras attached to permanents you control, and all other Auras attached to attacking creatures your opponents control.');
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const SHRINE = card('Test Shrine', 'Enchantment', '');
const BOON = card('Test Boon', 'Enchantment — Aura', 'Enchant creature');
const defs = [SWEEP, BEAR, SHRINE, BOON];
const on = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]?.name === name);

/**
 * p2 (the caster) owns S1 (Shrine), Bear b1 and four Boons A1..A4; p1 (active) owns Bear b2, Boon B1 and Shrine S2; p3 owns Bear b3 and Boons B2, B3.
 * Controllers: A2, A3, A4 are controlled by p1 (owner p2); S2 is controlled by p2 (owner p1).
 * Attachments: A1 -> b1, A2 -> b1, A3 -> b2, A4 -> b3, B1 -> b1, B2 -> b2, B3 -> b3. When `attacking`, b2 attacks p2 and p2 casts in the declare attackers step.
 */
function board(attacking: boolean): GameState {
  const id: Record<string, ObjectId> = {};
  let s = mpScenario({
    players: 4, defs,
    zones: {
      p2: { hand: ['Test Sweep'], battlefield: ['Test Shrine', 'Test Bear', 'Test Boon', 'Test Boon', 'Test Boon', 'Test Boon'] },
      p1: { battlefield: ['Test Bear', 'Test Boon', 'Test Shrine'] },
      p3: { battlefield: ['Test Bear', 'Test Boon', 'Test Boon'] },
    },
    setup: (x) => {
      const own = (p: PlayerId, name: string): ObjectId[] => on(x, name).filter((o) => x.objects[o]!.owner === p);
      const [A1, A2, A3, A4] = own('p2', 'Test Boon');
      const [B1] = own('p1', 'Test Boon');
      const [B2, B3] = own('p3', 'Test Boon');
      Object.assign(id, { S1: own('p2', 'Test Shrine')[0]!, S2: own('p1', 'Test Shrine')[0]!, b1: own('p2', 'Test Bear')[0]!, b2: own('p1', 'Test Bear')[0]!, b3: own('p3', 'Test Bear')[0]!, A1: A1!, A2: A2!, A3: A3!, A4: A4!, B1: B1!, B2: B2!, B3: B3! });
      for (const [a, h] of [['A1', 'b1'], ['A2', 'b1'], ['A3', 'b2'], ['A4', 'b3'], ['B1', 'b1'], ['B2', 'b2'], ['B3', 'b3']] as const) x.objects[id[a]!]!.attachedTo = id[h]!;
      for (const a of ['A2', 'A3', 'A4']) x.objects[id[a]!]!.controller = 'p1';
      x.objects[id.S2!]!.controller = 'p2';
    },
  });
  if (attacking) {
    for (let guard = 0; guard < 40 && s.pending?.kind !== 'declareAttackers'; guard++) s = act(s, { type: 'pass', player: s.pending!.player });
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: id.b2!, defender: 'p2' }] } as never);
  }
  while (s.pending?.kind === 'priority' && s.pending.player !== 'p2') s = pass(s);
  return s;
}
const cast = (s: GameState): GameState => settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Sweep', 'hand', 'p2') }));
/** What each zone holds, by name and owner (a card that changes zone is a new object, CR 400.7). */
const holds = (s: GameState): Record<string, string[]> => {
  const nm = (id: ObjectId): string => `${s.defs[s.objects[id]!.defId]!.name.replace('Test ', '')}@${s.objects[id]!.owner}`;
  const out: Record<string, string[]> = { hand: s.zones.hand.p2!.map(nm).filter((x) => !x.startsWith('Plains')).sort(), bf: s.zones.battlefield.map(nm).sort() };
  for (const p of ['p1', 'p2', 'p3'] as PlayerId[]) out[`gy${p}`] = s.zones.graveyard[p]!.map(nm).sort();
  return out;
};

describe('Remove Enchantments: return to hand, then destroy the rest (CR 400.7, 303.4, 506.4)', () => {
  it('compiles to a full card', () => {
    expect(SWEEP.automation.level).toBe('full');
  });
  it('returns what you own (enchantments you control, Auras on your permanents, Auras on attacking opposing creatures) and destroys the other enchantments and Auras of those places', () => {
    const h = holds(cast(board(true)));
    expect(h.hand).toEqual(['Boon@p2', 'Boon@p2', 'Boon@p2', 'Shrine@p2']); // S1, A1, A2, A3: yours (A2 and A3 are controlled by p1, owned by you)
    expect(h.gyp1).toEqual(['Boon@p1', 'Shrine@p1']); // B1 (another player's Aura on your creature) and S2 (an enchantment you control but do not own)
    expect(h.gyp3).toEqual(['Boon@p3']); // B2 (on an attacking creature an opponent controls)
    expect(h.bf).toEqual(['Bear@p1', 'Bear@p2', 'Bear@p3', 'Boon@p2', 'Boon@p3']); // A4 and B3 stay: on p3's creature, which is not attacking and not yours
  });
  it('negative: with no attacking creature the Auras on opposing creatures stay', () => {
    const h = holds(cast(board(false)));
    expect(h.hand).toEqual(['Boon@p2', 'Boon@p2', 'Shrine@p2']); // S1, A1, A2 only
    expect(h.gyp1).toEqual(['Boon@p1', 'Shrine@p1']);
    expect(h.gyp3).toEqual([]); // B2 stays
    expect(h.bf).toEqual(['Bear@p1', 'Bear@p2', 'Bear@p3', 'Boon@p2', 'Boon@p2', 'Boon@p3', 'Boon@p3']); // A3, A4, B2, B3
  });
  it('negative: no creature is ever touched, and only the spell itself is in the caster\'s graveyard', () => {
    const h = holds(cast(board(true)));
    expect(h.bf!.filter((x) => x.startsWith('Bear'))).toHaveLength(3);
    expect(h.gyp2).toEqual(['Sweep@p2']);
  });
});
