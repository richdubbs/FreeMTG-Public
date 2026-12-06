/**
 * The bot's "one big threat" plays (CR 303.4, 702.11b, 704.5m): a lasting Aura goes on the creature the opponent can't target (hexproof), where one
 * removal spell can't take the creature and its Auras together, and more Auras pile onto it; Equipment, which stays when its creature dies (CR 301.5c),
 * still goes on the best attacker, a trade in combat loses only the creature (an equipped 1-drop attacks into a 2/2), and a free attach (Kor Outfitter)
 * takes the Equipment with the dearest equip cost (CR 702.6a). "Can't be the target of spells or abilities your opponents control" (Vines of Vastwood)
 * is read as hexproof and saves the creature from removal on the stack (CR 608.2b).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type Action, type GameState, type OracleCard } from '@openmtg/engine';
import { act, find, scenario, type Zones } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const card = (o: Partial<OracleCard>) => compileCard({ layout: 'normal', colors: [], ...o } as OracleCard);
const cr = (name: string, p: number, t: number, kws: string[] = []) => card({ name, mana_cost: '{1}{G}', type_line: 'Creature — Beast', power: String(p), toughness: String(t), colors: ['G'], keywords: kws, oracle_text: kws.join('\n') });
const aura = (name: string, text: string) => card({ name, mana_cost: '{G}', type_line: 'Enchantment — Aura', colors: ['G'], oracle_text: 'Enchant creature\n' + text });
const DEFS = [
  cr('T Bogle', 1, 1, ['Hexproof']), cr('T Giant', 3, 3), cr('T Bear', 2, 2), cr('T Hexbear', 2, 2, ['Hexproof']),
  aura('A Rancor', 'Enchanted creature gets +2/+0 and has trample.'), aura('A Armor', 'Enchanted creature gets +2/+2.'),
  card({ name: 'E Blade', mana_cost: '{1}', type_line: 'Artifact — Equipment', oracle_text: 'Equipped creature gets +2/+0.\nEquip {1}' }),
  card({ name: 'E Hammer', mana_cost: '{3}', type_line: 'Artifact — Equipment', oracle_text: 'Equipped creature gets +3/+0 and has lifelink and trample.\nEquip {3}' }),
  card({ name: 'T Guard', mana_cost: '{W}', type_line: 'Creature — Human Cleric', power: '1', toughness: '1', colors: ['W'], oracle_text: 'Sacrifice this creature: Target creature you control gains protection from the color of your choice until end of turn.' }),
  card({ name: 'T Outfitter', mana_cost: '{W}{W}', type_line: 'Creature — Kor Soldier', power: '2', toughness: '2', colors: ['W'], oracle_text: 'When this creature enters, you may attach target Equipment you control to target creature you control.' }),
];
const CARDS = ['Forest', 'Plains', 'Swamp', 'Grizzly Bears', 'Elite Vanguard', 'Murder', 'Vines of Vastwood'];

const ai = (s: GameState): Action => { const v = viewFor(s, s.pending!.player); return chooseAction(v, v.pending!, 'scenario'); };
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;

/** The bot's (p1's) plays in its first turn up to the declaration of its attackers: "cast X", "activate X", "target Y", "attack Z". */
function plays(p1: Zones, p2: Zones = {}, fix?: (s: GameState) => void): string[] {
  let s = scenario(CARDS, { p1, p2, defs: DEFS });
  fix?.(s);
  const out: string[] = [];
  for (let i = 0; i < 40 && s.pending && s.turn.number === 1 && !['declareBlockers', 'combatDamage', 'endCombat', 'main2'].includes(s.turn.step); i++) {
    const a = ai(s);
    if (s.pending.player === 'p1') {
      if (a.type === 'cast') out.push('cast ' + nameOf(s, a.card));
      else if (a.type === 'activate') out.push('activate ' + nameOf(s, a.source));
      else if (a.type === 'answer' && s.pending.kind === 'chooseTargets') out.push('target ' + ((a.answer as { targets: { id: string }[] }).targets.map((t) => nameOf(s, t.id)).join(',')));
      else if (a.type === 'answer' && s.pending.kind === 'declareAttackers') { out.push(...(a.answer as { attacks: { attacker: string }[] }).attacks.map((x) => 'attack ' + nameOf(s, x.attacker))); break; }
    }
    s = act(s, a);
  }
  return out;
}
/** The bot's Aura `name` (from its hand) already on its creature `host`. */
const on = (name: string, host: string) => (s: GameState): void => {
  const a = find(s, name, 'hand', 'p1');
  s.zones.hand.p1 = s.zones.hand.p1!.filter((id) => id !== a);
  s.zones.battlefield.push(a);
  Object.assign(s.objects[a]!, { zone: 'battlefield', attachedTo: find(s, host, 'battlefield', 'p1') });
};
const opp = { battlefield: ['Grizzly Bears'] };

describe('Auras go on the creature the opponent cannot target', () => {
  it('a +2/+2 Aura goes on the hexproof 1/1, not on a bigger plain 3/3', () => {
    expect(plays({ hand: ['A Armor'], battlefield: ['T Bogle', 'T Giant', 'Forest'] }, opp).slice(0, 2)).toEqual(['cast A Armor', 'target T Bogle']);
  });
  it('a second Aura joins the first on the hexproof creature instead of spreading to a plain one', () => {
    expect(plays({ hand: ['A Armor', 'A Rancor'], battlefield: ['T Hexbear', 'T Bear', 'Forest'] }, opp, on('A Rancor', 'T Hexbear')).slice(0, 2)).toEqual(['cast A Armor', 'target T Hexbear']);
  });
  it('Equipment, which stays when its creature dies, still goes on the bigger attacker', () => {
    expect(plays({ battlefield: ['E Blade', 'T Bogle', 'T Giant', 'Forest'] }, opp).slice(0, 2)).toEqual(['activate E Blade', 'target T Giant']);
  });
});

describe('Equipment stays when its creature dies', () => {
  const equip = (s: GameState, eq: string, host: string): void => { s.objects[find(s, eq, 'battlefield', 'p1')]!.attachedTo = find(s, host, 'battlefield', 'p1'); };
  it('an Elite Vanguard with a +2/+0 Equipment (4/1) attacks into an untapped 2/2: a trade costs only the 1-drop', () => {
    expect(plays({ battlefield: ['Elite Vanguard', 'E Blade', 'Plains'] }, { battlefield: ['Grizzly Bears'] }, (s) => equip(s, 'E Blade', 'Elite Vanguard'))).toContain('attack Elite Vanguard');
  });
  it('a 7/1 trample lifelink Vanguard attacks into two untapped 2/2s', () => {
    expect(plays({ battlefield: ['Elite Vanguard', 'E Blade', 'E Hammer', 'Plains'] }, { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, (s) => { equip(s, 'E Blade', 'Elite Vanguard'); equip(s, 'E Hammer', 'Elite Vanguard'); })).toContain('attack Elite Vanguard');
  });
  it('Kor Outfitter attaches the Equipment with equip {3}, not the one with equip {1}', () => {
    expect(plays({ hand: ['T Outfitter'], battlefield: ['E Blade', 'E Hammer', 'Plains', 'Plains'] }, opp).slice(0, 3)).toEqual(['cast T Outfitter', 'target E Hammer', 'target T Outfitter']);
  });
});

describe('answers to removal aimed at the suited-up creature', () => {
  type S = GameState & { pending: NonNullable<GameState['pending']> };
  const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
  const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
  /** p1 (a person) casts Murder at the bot's (p2's) `target`; the bot answers until the stack is empty. */
  function murdered(p2: Zones, target = 'Grizzly Bears', fix?: (s: GameState) => void): S {
    let s = scenario(CARDS, { p1: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2, defs: DEFS }) as S;
    s.players[1]!.stops = { ...AI_STOPS };
    fix?.(s);
    s = step(s, { type: 'cast', player: 'p1', card: find(s, 'Murder', 'hand', 'p1') });
    for (let i = 0; i < 10 && s.pending.player === 'p1' && s.pending.kind !== 'priority'; i++) {
      s = s.pending.kind === 'chooseTargets' ? ans(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, target, 'battlefield', 'p2') }] }) : ans(s, { kind: 'payCost', auto: true });
    }
    s = step(s, { type: 'pass', player: 'p1' });
    for (let i = 0; i < 40 && !(s.zones.stack.length === 0 && s.pending.player === 'p1'); i++) s = s.pending.player === 'p2' ? step(s, ai(s)) : step(s, { type: 'pass', player: 'p1' });
    return s;
  }
  const alive = (s: GameState, name = 'Grizzly Bears'): boolean => Object.values(s.objects).some((o) => s.defs[o.defId]?.name === name && o.zone === 'battlefield');
  const said = (s: GameState, re: RegExp): boolean => s.log.map((e) => e.text).some((t) => re.test(t));
  it('Vines of Vastwood answers Murder on the Bears, and Murder does nothing', () => {
    const s = murdered({ hand: ['Vines of Vastwood'], battlefield: ['Grizzly Bears', 'Forest', 'Forest'] });
    expect(s.log.map((e) => e.text).some((t) => /casts Vines of Vastwood/.test(t))).toBe(true);
    expect(alive(s)).toBe(true);
  });
  it('Benevolent Bodyguard is sacrificed to save the 3/3 wearing Rancor from Murder (protection from black)', () => {
    const s = murdered({ hand: ['A Rancor'], battlefield: ['T Giant', 'T Guard'] }, 'T Giant', (g) => {
      const a = find(g, 'A Rancor', 'hand', 'p2');
      g.zones.hand.p2 = g.zones.hand.p2!.filter((id) => id !== a);
      g.zones.battlefield.push(a);
      Object.assign(g.objects[a]!, { zone: 'battlefield', attachedTo: find(g, 'T Giant', 'battlefield', 'p2') });
    });
    expect(said(s, /activates T Guard targeting T Giant/)).toBe(true);
    expect(alive(s, 'T Giant')).toBe(true);
  });
  it('Benevolent Bodyguard is kept when Murder aims at a creature worth no more than it', () => {
    const s = murdered({ battlefield: ['Elite Vanguard', 'T Guard'] }, 'Elite Vanguard');
    expect(said(s, /activates T Guard/)).toBe(false);
  });
});
