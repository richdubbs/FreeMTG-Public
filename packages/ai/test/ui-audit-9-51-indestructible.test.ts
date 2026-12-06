/**
 * Creatures that survive a destruction: a creature its controller can regenerate with open mana (River Boa, Drudge Skeletons; CR 701.19a) is no target
 * for Murder or Day of Judgment, though it is for Terminate and Wrath of God ("can't be regenerated", CR 701.19c); the bot regenerates its own against
 * a board wipe; and a blocker with undying comes back bigger when it dies (CR 702.93a), so blocking with it costs nothing.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { battlefieldNames, castAuto, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { applyAction, compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Zones = Parameters<typeof scenario>[1];
function sc(names: string[], opts: Zones = {}): GameState {
  const fixture = names.filter((n) => FIXTURE.has(n));
  const index = [...new Set(names.filter((n) => !FIXTURE.has(n)))].map(indexCard);
  return scenario(fixture, { ...opts, defs: [...index, ...(opts?.defs ?? [])] });
}

/**
 * `bot` plays with `chooseAction`; the other player passes and, on its turn, attacks with `attacks` (by name). p2 answers its other questions with
 * `chooseAction` too (the regeneration of its own creatures). Until turn `until` begins.
 */
function play(s: GameState, opts: { bot: 'p1' | 'p2'; attacks?: string[]; until: number }): GameState {
  for (let n = 0; n < 900 && !s.result && s.pending && s.turn.number < opts.until; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const other = d.player !== opts.bot;
    const a = !other ? chooseAction(v, v.pending!, 'k' + n)
      : d.kind === 'declareAttackers' ? { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: (opts.attacks ?? []).map((x) => ({ attacker: find(s, x, 'battlefield', d.player), defender: opts.bot })) } }
      : d.kind === 'priority' ? { type: 'pass', player: d.player } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

const SWAMPS = ['Swamp', 'Swamp', 'Swamp'];
const PLAINS = ['Plains', 'Plains', 'Plains', 'Plains'];

describe('removal against creatures that regenerate', () => {
  it('Murder with River Boa (green mana open) and Grizzly Bears out: the Bears, not the Boa that regenerates', () => {
    const s = play(sc(['Murder', 'River Boa', 'Grizzly Bears', 'Swamp', 'Forest'], { p1: { hand: ['Murder'], battlefield: SWAMPS }, p2: { battlefield: ['River Boa', 'Grizzly Bears', 'Forest'] } }), { bot: 'p1', until: 2 });
    expect(battlefieldNames(s, 'p2')).not.toContain('Grizzly Bears');
    expect(battlefieldNames(s, 'p2')).toContain('River Boa');
  }, 60000);
  it('Terminate ("can\'t be regenerated") still takes River Boa', () => {
    const s = play(sc(['Terminate', 'River Boa', 'Grizzly Bears', 'Swamp', 'Mountain', 'Forest'], { p1: { hand: ['Terminate'], battlefield: ['Swamp', 'Mountain', 'Swamp'] }, p2: { battlefield: ['River Boa', 'Grizzly Bears', 'Forest'] } }), { bot: 'p1', until: 2 });
    expect(battlefieldNames(s, 'p2')).not.toContain('River Boa');
  }, 60000);
  it('Day of Judgment is kept when every creature of the opponent\'s can regenerate; Wrath of God is cast', () => {
    const board = { battlefield: ['River Boa', 'Drudge Skeletons', 'Forest', 'Swamp'] };
    const day = play(sc(['Day of Judgment', 'River Boa', 'Drudge Skeletons', 'Plains', 'Forest', 'Swamp'], { p1: { hand: ['Day of Judgment'], battlefield: PLAINS }, p2: board }), { bot: 'p1', until: 2 });
    expect(day.zones.hand.p1!.map((id) => day.objects[id]!.defId)).toContain('Day of Judgment');
    const wrath = play(sc(['Wrath of God', 'River Boa', 'Drudge Skeletons', 'Plains', 'Forest', 'Swamp'], { p1: { hand: ['Wrath of God'], battlefield: PLAINS }, p2: board }), { bot: 'p1', until: 2 });
    expect(battlefieldNames(wrath, 'p2')).not.toContain('River Boa');
    expect(battlefieldNames(wrath, 'p2')).not.toContain('Drudge Skeletons');
  }, 90000);
  it('the bot regenerates its own creatures against the opponent\'s Day of Judgment', () => {
    let s = sc(['Day of Judgment', 'River Boa', 'Drudge Skeletons', 'Plains', 'Forest', 'Swamp'], { p1: { hand: ['Day of Judgment'], battlefield: PLAINS }, p2: { battlefield: ['River Boa', 'Drudge Skeletons', 'Forest', 'Swamp'] } });
    s = castAuto(s, 'Day of Judgment');
    s = play(s, { bot: 'p2', until: 2 });
    expect(battlefieldNames(s, 'p2')).toEqual(expect.arrayContaining(['River Boa', 'Drudge Skeletons']));
  }, 60000);
});

describe('blocking with a creature that comes back', () => {
  it('Young Wolf (undying, no +1/+1 counter) blocks the attacking Grizzly Bears and comes back', () => {
    const s = play(sc(['Young Wolf', 'Grizzly Bears'], { p1: { battlefield: ['Young Wolf'] }, p2: { battlefield: ['Grizzly Bears'] } }), { bot: 'p1', attacks: ['Grizzly Bears'], until: 3 });
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(20);
    expect(battlefieldNames(s, 'p1')).toContain('Young Wolf');
  }, 60000);
  it('with its +1/+1 counter already on it, it does not chump the Bears', () => {
    const s = play(sc(['Young Wolf', 'Grizzly Bears'], { p1: { battlefield: [{ name: 'Young Wolf', counters: { '+1/+1': 1 } }] }, p2: { battlefield: ['Grizzly Bears'] } }), { bot: 'p1', attacks: ['Grizzly Bears'], until: 3 });
    expect(battlefieldNames(s, 'p1')).toContain('Young Wolf');
  }, 60000);
});
