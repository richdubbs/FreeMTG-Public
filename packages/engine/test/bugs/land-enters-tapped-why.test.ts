/**
 * Lands that "enter tapped unless" (CR 614.1c, 305.1, 305.2): the log line says which condition wasn't met, in the card's own words. Checked with a check land
 * (Drowned Catacomb), a fast land (Darkslick Shores), a shock land (Watery Grave), a landfall creature (Steppe Lynx), extra land plays (Oracle of Mul Daya)
 * and lands played from the graveyard (Crucible of Worlds) and from the top of the library (Oracle of Mul Daya).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, find, legal, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Drowned Catacomb', 'Land', 'This land enters tapped unless you control an Island or a Swamp.\n{T}: Add {U} or {B}.'),
  card('Darkslick Shores', 'Land', 'This land enters tapped unless you control two or fewer other lands.\n{T}: Add {U} or {B}.'),
  card('Watery Grave', 'Land — Island Swamp', "({T}: Add {U} or {B}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped."),
  card('Steppe Lynx', 'Creature — Cat', 'Landfall — Whenever a land you control enters, Steppe Lynx gets +2/+2 until end of turn.', { pt: ['0', '1'], cost: '{W}' }),
  card('Oracle of Mul Daya', 'Creature — Elf Shaman', 'You may play an additional land on each of your turns.\nPlay with the top card of your library revealed.\nYou may play lands from the top of your library.', { pt: ['2', '2'], cost: '{3}{G}' }),
  card('Crucible of Worlds', 'Artifact', 'You may play lands from your graveyard.', { cost: '{3}' }),
  card('Test Plains', 'Basic Land — Plains', '({T}: Add {W}.)'),
];

function start(p1: { battlefield: string[]; hand?: string[]; graveyard?: string[]; library?: string[] }): GameState {
  let s = scenario([], { p1, defs: DEFS });
  for (let i = 0; i < 10 && s.turn.step !== 'main1'; i++) s = pass(s);
  return s;
}
function play(s: GameState, name: string, zone: 'hand' | 'graveyard' | 'library' = 'hand'): GameState {
  const id = find(s, name, zone, 'p1');
  const a = legal(s, 'p1').find((x) => x.kind === 'playLand' && x.object === id);
  expect(a, `play ${name} from ${zone}`).toBeDefined();
  s = act(s, a!.action);
  for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}
const logSince = (s: GameState, n: number): string[] => s.log.slice(n).map((l) => l.text);

describe('a land that enters tapped says why', () => {
  it('CR 614.1c: a check land with no Island or Swamp names the unmet condition', () => {
    let s = start({ battlefield: ['Test Plains'], hand: ['Drowned Catacomb'] });
    const n = s.log.length;
    s = play(s, 'Drowned Catacomb');
    expect(s.objects[find(s, 'Drowned Catacomb', 'battlefield', 'p1')]!.tapped).toBe(true);
    expect(logSince(s, n)).toContain('Drowned Catacomb enters tapped: the condition "unless you control an Island or a Swamp" isn\'t met.');
  });
  it('CR 614.1c: a fast land with three other lands names the unmet condition; with two it enters untapped and nothing is said', () => {
    let s = start({ battlefield: ['Test Plains', 'Test Plains', 'Test Plains'], hand: ['Darkslick Shores'] });
    let n = s.log.length;
    s = play(s, 'Darkslick Shores');
    expect(logSince(s, n)).toContain('Darkslick Shores enters tapped: the condition "unless you control two or fewer other lands" isn\'t met.');
    s = start({ battlefield: ['Test Plains', 'Test Plains'], hand: ['Darkslick Shores'] });
    n = s.log.length;
    s = play(s, 'Darkslick Shores');
    expect(s.objects[find(s, 'Darkslick Shores', 'battlefield', 'p1')]!.tapped).toBe(false);
    expect(logSince(s, n).some((t) => /enters tapped/.test(t))).toBe(false);
  });
  it('CR 614.12a: a shock land asks before it enters, with the choice spelled out', () => {
    let s = start({ battlefield: [], hand: ['Watery Grave'] });
    const id = find(s, 'Watery Grave', 'hand', 'p1');
    s = act(s, legal(s, 'p1').find((x) => x.kind === 'playLand' && x.object === id)!.action);
    expect(s.pending?.kind).toBe('yesNo');
    expect((s.pending as { prompt: string }).prompt).toBe("As Watery Grave enters, you may pay 2 life. If you don't, it enters tapped.");
  });
  it('CR 305.2, 305.1: landfall names its source; extra land plays are counted; lands from the graveyard and the library top are labelled', () => {
    let s = start({ battlefield: ['Oracle of Mul Daya', 'Crucible of Worlds', 'Steppe Lynx'], hand: ['Test Plains'], graveyard: ['Test Plains'], library: ['Test Plains'] });
    const labels = legal(s, 'p1').filter((a) => a.kind === 'playLand').map((a) => a.label);
    expect(labels).toEqual(expect.arrayContaining(['Play Test Plains', 'Play Test Plains from graveyard']));
    expect(labels.some((l) => /from (the top of )?(your )?library/i.test(l))).toBe(true);
    const n = s.log.length;
    s = play(s, 'Test Plains', 'graveyard');
    expect(logSince(s, n)).toContain("Alice's Steppe Lynx triggers: Whenever a land you control enters, Steppe Lynx gets +2/+2 until end of turn.");
    expect(viewFor(s, 'p1').players.find((p) => p.id === 'p1')!.landsPlayedThisTurn).toBe(1);
    s = play(s, 'Test Plains');
    expect(legal(s, 'p1').filter((a) => a.kind === 'playLand')).toEqual([]);
  });
});
