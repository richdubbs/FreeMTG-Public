/**
 * Rise of the Eldrazi play-through (CR 702.88a Rebound, 702.87a Level up, 614.6, 601.2g-h): the log line of the rebound replacement says what happens instead
 * (the spell is exiled), level up is offered only as a sorcery, and Auto pay keeps a Plains for a white card in hand when it pays {4}{R} from Plains and Mountains.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, advanceTo, answer, find, legal, pass, scenario } from '../m3/scenario';

const WANT = new Set(['Staggershock', 'Student of Warfare', "Emrakul's Hatcher"]);
const indexed: CardDef[] = fs.readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n')
  .filter((l) => l !== '' && [...WANT].some((w) => l.includes(`"name":"${w}"`))).map((l) => JSON.parse(l) as OracleCard).filter((c) => WANT.has(c.name)).map((c) => compileCard(c));
const payAll = (s: GameState): GameState => { while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true }); return s; };
const logText = (s: GameState): string => s.log.map((l) => l.text).join('\n');
const levelUps = (s: GameState): number => legal(s, 'p1').filter((a) => /level up/i.test(a.label)).length;

describe('Rise of the Eldrazi: rebound log and level-up timing', () => {
  it('CR 702.88a, 614.6: Staggershock cast from the hand is exiled as it resolves, and the log says so', () => {
    let s = scenario(['Mountain'], { defs: indexed, p1: { battlefield: ['Mountain', 'Mountain', 'Mountain'], hand: ['Staggershock'] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Staggershock', 'hand', 'p1') });
    for (let i = 0; i < 4 && s.pending?.kind === 'chooseTargets'; i++) s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
    s = payAll(s); s = pass(s); s = pass(s);
    expect(s.zones.exile.map((id) => s.objects[id]!.defId)).toContain('Staggershock');
    expect(logText(s)).not.toMatch(/something else happens instead/);
    expect(logText(s)).toMatch(/Staggershock: Staggershock would be put into a graveyard; Staggershock is exiled instead \(rebound\)\./);
  });

  it('CR 702.87a: level up is offered in the main phase with an empty stack, not on the other player\'s turn', () => {
    let s = scenario(['Plains'], { defs: indexed, p1: { battlefield: ['Student of Warfare', 'Plains', 'Plains'] }, p2: {} });
    expect(levelUps(s)).toBe(1);
    s = advanceTo(s, 2, 'upkeep');
    for (let i = 0; i < 4 && s.pending?.player !== 'p1'; i++) s = pass(s);
    expect(s.pending?.player).toBe('p1');
    expect(levelUps(s)).toBe(0);
  });

  it('CR 601.2g-h: Auto pay for Emrakul\'s Hatcher with three Plains and three Mountains leaves a Plains for Student of Warfare in hand', () => {
    let s = scenario(['Plains', 'Mountain'], { defs: indexed, p1: { battlefield: ['Plains', 'Plains', 'Plains', 'Mountain', 'Mountain', 'Mountain'], hand: ["Emrakul's Hatcher", 'Student of Warfare'] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, "Emrakul's Hatcher", 'hand', 'p1') });
    s = payAll(s);
    const untapped = s.zones.battlefield.filter((id) => !s.objects[id]!.tapped && /Plains|Mountain/.test(s.objects[id]!.defId)).map((id) => s.objects[id]!.defId);
    expect(untapped).toEqual(['Plains']);
  });
});
