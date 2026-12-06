/**
 * Helpful Auras and Equipment on the bot's own creatures (CR 303.4, 702.6, 702.151): a keyword-only Aura goes on a creature that lacks the keyword,
 * added power on a creature the opponent's untapped creatures can't block (CR 702.9b), not onto or left on a creature an opponent's Aura holds
 * (Pacifism), and reconfigure is not undone right after it was paid for.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type Action, type GameState, type OracleCard } from '@openmtg/engine';
import { act, find, scenario, type Zones } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard>) => compileCard({ layout: 'normal', colors: [], ...o } as OracleCard);
const cr = (name: string, p: number, t: number, kws: string[] = []) => card({ name, mana_cost: '{1}{G}', type_line: 'Creature — Beast', power: String(p), toughness: String(t), colors: ['G'], keywords: kws, oracle_text: kws.join('\n') });
const aura = (name: string, text: string) => card({ name, mana_cost: '{G}', type_line: 'Enchantment — Aura', colors: ['G'], oracle_text: 'Enchant creature\n' + text });
const DEFS = [
  cr('T Drake', 2, 2, ['Flying']), cr('T Giant', 3, 3), cr('T Bear', 2, 2), cr('T Wall', 0, 8, ['Defender']), cr('T Lifer', 2, 2, ['Lifelink']),
  aura('A Rancor', 'Enchanted creature gets +2/+0 and has trample.'), aura('A Flight', 'Enchanted creature has flying.'), aura('A Link', 'Enchanted creature has lifelink.'),
  card({ name: 'E Blade', mana_cost: '{1}', type_line: 'Artifact — Equipment', oracle_text: 'Equipped creature gets +2/+0.\nEquip {1}' }),
];
const CARDS = ['Forest', 'Mountain', 'Pacifism', 'Lizard Blades'];

const ai = (s: GameState): Action => { const v = viewFor(s, s.pending!.player); return chooseAction(v, v.pending!, 'scenario'); };
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;

/** The bot's plays in its first main phase until it passes: "cast X", "activate X", "target Y". */
function plays(p1: Zones, p2: Zones = {}, fix?: (s: GameState) => void): string[] {
  let s = scenario(CARDS, { p1, p2, defs: DEFS });
  fix?.(s);
  const out: string[] = [];
  for (let i = 0; i < 12 && s.pending && s.turn.step === 'main1'; i++) {
    const a = ai(s);
    if (a.type === 'cast') out.push('cast ' + nameOf(s, a.card));
    else if (a.type === 'activate') out.push('activate ' + nameOf(s, a.source));
    else if (a.type === 'answer' && s.pending.kind === 'chooseTargets') out.push('target ' + ((a.answer as { targets: { id: string }[] }).targets.map((t) => nameOf(s, t.id)).join(',')));
    else if (a.type === 'pass' && s.zones.stack.length === 0) break;
    s = act(s, a);
  }
  return out;
}

/** An opponent's Pacifism on the bot's creature `carrier`, and `eq` (if given) attached to it too. */
const pacified = (carrier: string, eq?: string) => (s: GameState): void => {
  const c = find(s, carrier, 'battlefield', 'p1');
  if (eq) s.objects[find(s, eq, 'battlefield', 'p1')]!.attachedTo = c;
  const p = find(s, 'Pacifism', 'hand', 'p2');
  s.zones.hand.p2 = s.zones.hand.p2!.filter((id) => id !== p);
  s.zones.battlefield.push(p);
  Object.assign(s.objects[p]!, { zone: 'battlefield', attachedTo: c });
};
const lands = (n: number, l = 'Forest') => Array(n).fill(l) as string[];

describe('keyword-only Auras', () => {
  it('"has flying" goes on the ground creature, not on the flier', () => {
    expect(plays({ hand: ['A Flight'], battlefield: ['T Drake', 'T Bear', ...lands(2)] })).toContain('target T Bear');
  });
  it('"has lifelink" goes on a creature without lifelink', () => {
    expect(plays({ hand: ['A Link'], battlefield: ['T Lifer', 'T Bear', ...lands(2)] })).toContain('target T Bear');
  });
  it('is not cast when its only creature already has the keyword', () => {
    expect(plays({ hand: ['A Flight'], battlefield: ['T Drake', ...lands(2)] })).not.toContain('cast A Flight');
  });
});

describe('added power where it gets through', () => {
  it('Rancor on the flier when the opponent has a wall that stops the ground creature', () => {
    expect(plays({ hand: ['A Rancor'], battlefield: ['T Giant', 'T Drake', ...lands(2)] }, { battlefield: ['T Wall'] })).toContain('target T Drake');
  });
  it('+2/+0 Equipment on the flier past the wall', () => {
    expect(plays({ battlefield: ['E Blade', 'T Giant', 'T Drake', ...lands(2)] }, { battlefield: ['T Wall'] })).toContain('target T Drake');
  });
  it('with nothing to block either, the bigger creature still gets Rancor', () => {
    expect(plays({ hand: ['A Rancor'], battlefield: ['T Giant', 'T Drake', ...lands(2)] })).toContain('target T Giant');
  });
});

describe('Pacified creatures', () => {
  it('Equipment moves off a Pacified creature to one that can attack', () => {
    expect(plays({ battlefield: ['E Blade', 'T Bear', 'T Giant', ...lands(2)] }, { hand: ['Pacifism'] }, pacified('T Bear', 'E Blade'))).toEqual(['activate E Blade', 'target T Giant']);
  });
  it('a helpful Aura is not cast on the only creature, which is Pacified', () => {
    expect(plays({ hand: ['A Rancor'], battlefield: ['T Bear', ...lands(2)] }, { hand: ['Pacifism'] }, pacified('T Bear'))).not.toContain('cast A Rancor');
  });
});

describe('reconfigure (CR 702.151a)', () => {
  it('attaches once and does not pay to unattach again', () => {
    expect(plays({ battlefield: ['Lizard Blades', 'T Giant', ...lands(4, 'Mountain')] })).toEqual(['activate Lizard Blades', 'target T Giant']);
  });
  it('comes off a Pacified creature and is not put back on it', () => {
    expect(plays({ battlefield: ['Lizard Blades', 'T Bear', ...lands(4, 'Mountain')] }, { hand: ['Pacifism'] }, pacified('T Bear', 'Lizard Blades'))).toEqual(['activate Lizard Blades']);
  });
});
