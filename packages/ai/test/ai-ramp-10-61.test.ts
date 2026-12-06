/**
 * 10-61: the computer playing a ramp deck over whole games. A spell that harms none of the opponents' permanents (Explosive Vegetation, Divination, a
 * Fireball at the player) is not cast before combat when its mana would leave too little for a creature the computer holds for its second main phase
 * (CR 505.1) that is worth more, an X creature (Hydroid Krasis) counted at the X its mana pays now (CR 107.3a).
 * Sakura-Tribe Elder is sacrificed for its land in response to Swords to Plowshares (the 1 life Swords gives back is worth less; CR 608.2b). A trampler
 * blocked by a 4/4 still loses 4 of its damage to the blocker (CR 702.19b): Fireball is sized for the rest, not for an unblocked attack. Sakura-Tribe Elder
 * blocks an attacker without trample and is sacrificed for its land before damage: the attacker stays blocked (CR 506.4, 509.1h).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type CardDef, type GameState } from '@openmtg/engine';
import { act, castAuto, pass, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const bf = (s: GameState, p: string) => Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === p).map((o) => s.defs[o.defId]!.name);
const casts = (s: GameState) => s.log.map((e) => e.text).filter((t) => /Bob casts|Bob plays/.test(t));

const lands = (n: Record<string, number>) => Object.entries(n).flatMap(([k, v]) => Array<string>(v).fill(k));

describe('10-61 ramp spell before combat', () => {
  it('seven lands and a Forest to play: Primeval Titan or Inferno Titan after combat, not Explosive Vegetation before it', () => {
    let s = sc({ p1: { battlefield: ['Plains', 'Plains', 'Island', 'Island'] }, p2: { hand: ['Primeval Titan', 'Inferno Titan', 'Explosive Vegetation'], battlefield: [...lands({ Forest: 4, Mountain: 2, Island: 1 }), 'Wood Elves'], library: ['Forest', 'Island', 'Mountain', 'Forest', 'Forest', 'Island'] } });
    s = run(s, 2);
    const c = casts(s).filter((t) => /casts/.test(t));
    expect(c).not.toContain('Bob casts Explosive Vegetation.');
    expect(c.some((t) => /Titan/.test(t))).toBe(true);
  });
  it('the same with Divination: the Titan, not the draw spell', () => {
    let s = sc({ p2: { hand: ['Primeval Titan', 'Divination'], battlefield: lands({ Forest: 4, Island: 2 }), library: ['Forest', 'Island', 'Forest', 'Forest'] } });
    s = run(s, 2);
    expect(bf(s, 'p2')).toContain('Primeval Titan');
  });
  it('six lands and Llanowar Elves, Alice at 20 with no creatures: Hydroid Krasis after combat, not Fireball at her or Cultivate before it', () => {
    let s = sc({ p1: { battlefield: ['Plains', 'Plains', 'Island'] }, p2: { hand: ['Fireball', 'Hydroid Krasis', 'Cultivate'], battlefield: ['Mountain', 'Forest', 'Island', 'Island', 'Forest', 'Llanowar Elves'], library: ['Island', 'Island', 'Mountain', 'Forest', 'Forest', 'Island'] } });
    s = run(s, 2);
    const c = casts(s).filter((t) => /casts/.test(t));
    expect(c).toHaveLength(1);
    expect(c[0]).toMatch(/^Bob casts Hydroid Krasis with X = [4-5]\.$/);
  });
  it('mana for both: Explosive Vegetation and the Titan the same turn', () => {
    let s = sc({ p2: { hand: ['Primeval Titan', 'Explosive Vegetation'], battlefield: lands({ Forest: 7, Mountain: 2 }), library: ['Forest', 'Island', 'Mountain', 'Forest', 'Forest', 'Island'] } });
    s = run(s, 2);
    const c = casts(s).filter((t) => /casts/.test(t));
    expect(c).toEqual(expect.arrayContaining(['Bob casts Explosive Vegetation.', 'Bob casts Primeval Titan.']));
  });
});

describe('10-61 Sakura-Tribe Elder against removal', () => {
  function removal(spell: string, lands: string[]): GameState {
    let s: GameState = sc({ p1: { hand: [spell], battlefield: lands }, p2: { battlefield: ['Sakura-Tribe Elder', 'Forest'], library: Array<string>(5).fill('Forest') } });
    const elder = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Sakura-Tribe Elder')!;
    const aim = { kind: 'chooseTargets', targets: [{ kind: 'object', id: elder }] } as never;
    s = castAuto(s, spell, { answers: [aim] });
    for (let n = 0; n < 200 && !s.result; n++) {
      const d = s.pending!;
      let a: Action;
      if (d.player === 'p1' && d.kind === 'chooseTargets') a = { type: 'answer', player: 'p1', decisionId: d.id, answer: aim } as Action;
      else if (d.player === 'p1' && d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; } else { const view = viewFor(s, d.player); a = chooseAction(view, view.pending!, 'k'); }
      const r = applyAction(s, a);
      if (r.error) throw new Error(r.error.message);
      s = r.state;
    }
    return s;
  }
  it('Swords to Plowshares: sacrificed in response for a Forest, Swords has no target and gives no life', () => {
    const s = removal('Swords to Plowshares', ['Plains']);
    expect(s.log.some((l) => l.text === "Bob sacrifices Sakura-Tribe Elder (cost of Sakura-Tribe Elder's ability).")).toBe(true);
    expect(bf(s, 'p2').filter((n) => n === 'Forest')).toHaveLength(2);
    expect(s.players[1]!.life).toBe(20);
  });
  it('Doom Blade: sacrificed in response too (unchanged)', () => {
    const s = removal('Doom Blade', ['Swamp', 'Swamp']);
    expect(bf(s, 'p2').filter((n) => n === 'Forest')).toHaveLength(2);
  });
});

describe('10-61 Fireball with a blocked trampler', () => {
  it('Alice at 8 with Serra Angel untapped, Bob with Primeval Titan and eight lands: Fireball for 7, lethal through the block', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel', 'Plains', 'Island'] }, p2: { hand: ['Fireball', 'Thragtusk'], battlefield: ['Primeval Titan', 'Island', 'Island', 'Forest', 'Forest', 'Mountain', 'Forest', 'Island'], library: ['Forest', 'Island', 'Mountain', 'Forest', 'Forest', 'Island'] } });
    s.players[0]!.life = 8;
    for (let i = 0; i < 400 && !s.result && s.turn.number <= 2; i++) {
      const k = s.pending.kind;
      if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
      else if (k === 'declareBlockers') {
        const att = s.combat?.attackers?.[0]?.id;
        const angel = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Serra Angel');
        s = ans(s, { kind: k, blocks: att && angel ? [{ blocker: angel, attacker: att }] : [] });
      } else s = k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
    }
    expect(casts(s)).toContain('Bob casts Fireball with X = 7 targeting Alice.');
    expect(s.log.some((l) => l.text === 'Bob wins the game.')).toBe(true);
  });
});

describe('10-61 Sakura-Tribe Elder blocks, then is sacrificed', () => {
  function attacked(attackers: string[]): S {
    let s = sc({ p1: { battlefield: [...attackers, 'Mountain', 'Mountain'] }, p2: { hand: ['Explore'], battlefield: ['Forest', 'Forest', 'Sakura-Tribe Elder'], library: Array<string>(5).fill('Forest') } });
    for (let i = 0; i < 400 && !s.result && s.turn.number <= 1; i++) {
      if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
      else if (s.pending.kind === 'declareAttackers') {
        const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.defs[s.objects[id]!.defId]!.name !== 'Mountain');
        s = ans(s, { kind: 'declareAttackers', attacks: mine.map((id) => ({ attacker: id, defender: 'p2' })) });
      } else s = pass1(s);
    }
    return s;
  }
  it('Goblin Guide and Monastery Swiftspear attack: the Elder blocks the Guide and goes for a Forest; only the Swiftspear hits', () => {
    const s = attacked(['Goblin Guide', 'Monastery Swiftspear']);
    expect(s.log.some((l) => l.text === 'Bob blocks: Sakura-Tribe Elder blocks Goblin Guide.')).toBe(true);
    expect(s.players[1]!.life).toBe(19);
    expect(bf(s, 'p2').filter((n) => n === 'Forest')).toHaveLength(3);
  });
  it('Colossal Dreadmaw (trample) would deal all its damage once the Elder is gone: no block at 20 life', () => {
    const s = attacked(['Colossal Dreadmaw']);
    expect(s.log.some((l) => /^Bob blocks: Sakura-Tribe Elder/.test(l.text))).toBe(false);
  });
});
