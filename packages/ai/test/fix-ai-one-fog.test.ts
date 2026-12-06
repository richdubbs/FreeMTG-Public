/**
 * The computer casts one Fog a combat: once all combat damage this turn is prevented (CR 615.1, 615.3), by a Fog of its own already resolved or still on
 * the stack, a second "Prevent all combat damage that would be dealt this turn" prevents nothing more and is kept.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, findAll, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

/** A card from the card index, for one the fixture lacks. */
const indexCard = (name: string): CardDef => {
  const line = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').find((l) => l.length > 0 && (JSON.parse(l) as { name: string }).name === name);
  return compileCard(JSON.parse(line!));
};

type S = GameState & { pending: NonNullable<GameState['pending']> };
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const bot = (s: S): S => { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); };
const casts = (s: GameState, name: string): number => s.log.filter((e) => new RegExp(`^Bob casts ${name}\\b`).test(e.text)).length;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

/** Alice (p1) attacks Bob (p2, the computer) with everything; `during` may act once at Alice's first priority after the attack; the turn then plays out. */
function attackAll(s: S, during?: (s: S) => S): S {
  s = step(s, { type: 'pass', player: 'p1' });
  const d = s.pending;
  if (d.kind !== 'declareAttackers') throw new Error(`expected the attack, got ${d.kind}`);
  s = step(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: d.candidates.map((c) => ({ attacker: c.id, defender: 'p2' })) } });
  let hook = during;
  for (let i = 0; i < 80 && !s.result && s.turn.number === 1; i++) {
    if (s.pending.player === 'p1' && s.pending.kind === 'priority' && hook) { s = hook(s); hook = undefined; continue; }
    s = s.pending.player === 'p2' ? bot(s) : s.pending.kind === 'priority' ? step(s, { type: 'pass', player: 'p1' }) : step(s, (() => { const v = viewFor(s, 'p1'); return chooseAction(v, v.pending!, 'seed'); })());
  }
  return s;
}

const SETUP = { life: 6, stops: AI_STOPS, p1: { battlefield: ['Grizzly Bears', 'Serra Angel'] }, p2: { battlefield: ['Grizzly Bears', 'Forest', 'Forest'], hand: ['Fog', 'Fog'] } };

describe('one Fog a combat', () => {
  it('at 6 life against Grizzly Bears and Serra Angel, the computer casts one of its two Fogs and keeps the other', () => {
    const s = attackAll(scenario(['Grizzly Bears', 'Serra Angel', 'Forest', 'Fog'], SETUP) as S);
    expect(s.result ?? null).toBeNull();
    expect(casts(s, 'Fog')).toBe(1);
    expect(lifeOf(s, 'p2')).toBe(6);
    expect(findAll(s, 'Fog', 'hand', 'p2')).toHaveLength(1);
  });

  it('with its own Fog already resolved this combat, the computer does not cast the second one', () => {
    const s = attackAll(scenario(['Grizzly Bears', 'Serra Angel', 'Forest', 'Fog'], SETUP) as S, (s) => {
      // Alice passes in the declare attackers step; Bob casts a Fog by hand, and it resolves before the computer decides anything more
      s = step(s, { type: 'pass', player: 'p1' });
      if (s.pending.player !== 'p2' || s.pending.kind !== 'priority') throw new Error('expected Bob\'s priority');
      s = step(s, { type: 'cast', player: 'p2', card: findAll(s, 'Fog', 'hand', 'p2')[0]! });
      for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) {
        s = s.pending.kind === 'priority' ? step(s, { type: 'pass', player: s.pending.player }) : bot(s); // the cast's own questions (its mana) answered as the computer would
      }
      expect(s.log.some((e) => /^Fog's effect begins/.test(e.text))).toBe(true);
      return s;
    });
    expect(s.result ?? null).toBeNull();
    expect(casts(s, 'Fog')).toBe(1);
    expect(lifeOf(s, 'p2')).toBe(6);
    expect(find(s, 'Fog', 'hand', 'p2')).toBeDefined();
  });

  it('its Grizzly Bears blocking Basilisk Collar\'s deathtouch Bears: still one Fog, the other kept', () => {
    const fixture = new Set(fixtureCardNames());
    const index = ['Basilisk Collar', 'Serra Angel', 'Grizzly Bears', 'Forest', 'Fog'].filter((n) => !fixture.has(n)).map(indexCard);
    let s = scenario(['Grizzly Bears', 'Serra Angel', 'Forest', 'Fog', 'Basilisk Collar'].filter((n) => fixture.has(n)),
      { ...SETUP, defs: index, p1: { battlefield: ['Grizzly Bears', 'Serra Angel', 'Basilisk Collar'] } }) as S;
    Object.assign(s.objects[find(s, 'Basilisk Collar', 'battlefield', 'p1')]!, { attachedTo: find(s, 'Grizzly Bears', 'battlefield', 'p1') });
    s = attackAll(s);
    expect(s.result ?? null).toBeNull();
    expect(casts(s, 'Fog')).toBe(1);
    expect(findAll(s, 'Fog', 'hand', 'p2')).toHaveLength(1);
  });
});
