/**
 * State-based actions name what left the battlefield or the game and why (CR 704.3, 704.5): lethal damage (704.5g), toughness 0 or less from a -X/-X
 * effect or a lost anthem (704.5f), deathtouch damage (704.5h), a planeswalker with 0 loyalty (704.5i), an Aura on an illegal object (704.5m), +1/+1 and
 * -1/-1 counters removed in pairs (704.5q), several creatures at once, and the player losses (704.5a-c) including a draw when both players lose together.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, castAuto, find, legal, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const DISFIGURE = card('Disfigure', 'Instant', 'Target creature gets -2/-2 until end of turn.');
const FLAME_RIFT = card('Flame Rift', 'Sorcery', 'Flame Rift deals 4 damage to each player.');
const PINGER = card('Test Pinger', 'Creature — Snake', 'Deathtouch\n{T}: This creature deals 1 damage to target creature.', { pt: ['1', '1'] });
const target = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id }] });
const resolve = (s: GameState): GameState => { for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s); return s; };
const lines = (s: GameState, from = 0): string[] => s.log.slice(from).map((l) => `${l.text} [${(l.rules ?? []).join(', ')}]`);

describe('state-based actions: the log says what died and why', () => {
  it('CR 704.5g: lethal damage, and the Aura on it follows (CR 704.5m)', () => {
    let s = scenario(['Lightning Bolt', 'Grizzly Bears', 'Pacifism', 'Mountain', 'Plains'], { p1: { hand: ['Lightning Bolt', 'Pacifism'], battlefield: ['Mountain', 'Plains', 'Plains'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = resolve(castAuto(s, 'Pacifism', { answers: [target(find(s, 'Grizzly Bears', 'battlefield'))] }));
    const n = s.log.length;
    s = resolve(castAuto(s, 'Lightning Bolt', { answers: [target(find(s, 'Grizzly Bears', 'battlefield'))] }));
    expect(lines(s, n)).toContain('Grizzly Bears is destroyed (lethal damage from Lightning Bolt). [CR 704.5g, CR 701.8a]');
    expect(lines(s, n)).toContain("Pacifism is put into its owner's graveyard (the permanent it was attached to left the battlefield). [CR 704.5m, CR 303.4c]");
  });
  it('CR 704.5f: toughness 0 from a -X/-X effect and from a lost anthem', () => {
    let s = scenario(['Grizzly Bears', 'Mountain'], { defs: [DISFIGURE], p1: { hand: ['Disfigure'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = resolve(castAuto(s, 'Disfigure', { answers: [target(find(s, 'Grizzly Bears', 'battlefield'))] }));
    expect(lines(s)).toContain("Grizzly Bears is put into its owner's graveyard (toughness 0 or less from Disfigure). [CR 704.5f]");
    s = scenario(['Grizzly Bears', 'Glorious Anthem', 'Disenchant', 'Plains'], { p1: { hand: ['Disenchant'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Glorious Anthem', { name: 'Grizzly Bears', counters: { '-1/-1': 2 } }] } });
    const n = s.log.length;
    s = resolve(castAuto(s, 'Disenchant', { answers: [target(find(s, 'Glorious Anthem', 'battlefield'))] }));
    expect(lines(s, n)).toContain("Grizzly Bears is put into its owner's graveyard (toughness 0 or less from -1/-1 counters). [CR 704.5f]");
  });
  it('CR 704.5h: one damage from a deathtouch source', () => {
    let s = scenario(['Grizzly Bears'], { defs: [PINGER], p1: { battlefield: ['Test Pinger'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const ping = legal(s, 'p1').find((a) => a.action.type === 'activate')!;
    s = resolve(answer(act(s, ping.action), target(find(s, 'Grizzly Bears', 'battlefield'))));
    expect(lines(s)).toContain('Grizzly Bears is destroyed (deathtouch damage from Test Pinger). [CR 704.5h, CR 701.8a]');
  });
  it('CR 704.5i: a planeswalker with 0 loyalty', () => {
    let s = scenario(['Jace Beleren', 'Lightning Bolt', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 3 } }] } });
    s = resolve(castAuto(s, 'Lightning Bolt', { answers: [target(find(s, 'Jace Beleren', 'battlefield'))] }));
    expect(lines(s)).toContain("Jace Beleren is put into its owner's graveyard (loyalty 0). [CR 704.5i]");
  });
  it('CR 704.5q: +1/+1 and -1/-1 counters removed in pairs', () => {
    const s = scenario(['Grizzly Bears'], { p1: { battlefield: [{ name: 'Grizzly Bears', counters: { '+1/+1': 2, '-1/-1': 1 } }] } });
    expect(lines(s)).toContain('Grizzly Bears loses 1 +1/+1 and 1 -1/-1 counters. [CR 704.5q]');
  });
  it('CR 704.3: creatures dying at once are each listed', () => {
    let s = scenario(['Grizzly Bears', 'Pyroclasm', 'Mountain'], { p1: { hand: ['Pyroclasm'], battlefield: ['Mountain', 'Mountain', 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } });
    s = resolve(castAuto(s, 'Pyroclasm'));
    // three objects of one name are told apart: "Grizzly Bears (Alice's)", "Grizzly Bears (Bob's, #1)", "Grizzly Bears (Bob's, #2)"
    expect(lines(s).filter((l) => /^Grizzly Bears \((Alice's|Bob's, #[12])\) is destroyed \(lethal damage from Pyroclasm\)\. \[CR 704\.5g, CR 701\.8a\]$/.test(l))).toHaveLength(3);
  });
  it('CR 704.5a-c, 104.4a: who lost and why; both losing at once is a draw with both losses listed', () => {
    let s = scenario(['Mountain'], { life: 4, defs: [FLAME_RIFT], p1: { hand: ['Flame Rift'] } });
    s = resolve(castAuto(s, 'Flame Rift'));
    expect(lines(s)).toEqual(expect.arrayContaining(['Alice loses the game: has 0 or less life. [CR 704.5a]', 'Bob loses the game: has 0 or less life. [CR 704.5a]', 'The game is a draw. [CR 104.4a]']));
    s = scenario(['Mountain']);
    s.players[1]!.poison = 10;
    s = pass(s);
    expect(lines(s)).toContain('Bob loses the game: has ten or more poison counters. [CR 704.5c]');
    s = scenario(['Mountain']);
    for (const id of s.zones.library.p2!) delete s.objects[id];
    s.zones.library.p2 = [];
    for (let i = 0; i < 40 && !s.result; i++) s = pass(s);
    expect(lines(s)).toContain('Bob loses the game: attempted to draw from an empty library. [CR 704.5b]');
  });
});

