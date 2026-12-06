/**
 * 10-70: the computer playing an instants-and-sorceries deck, from live games in the browser app. Engine scenarios of the decisions it got wrong there.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState, type ObjectId } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as string[]) ?? []) names.add(x);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice attacks with `attackers` on her turn 1 and otherwise passes (no blocks); the computer decides; until turn `turn` ends. */
function run(s: S, turn: number, attackers: ObjectId[] = []): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { s = bot1(s); continue; }
    if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: s.turn.number === 1 ? attackers.map((attacker) => ({ attacker, defender: 'p2' })) : [] });
    else if (k === 'declareBlockers') s = ans(s, { kind: k, blocks: [] });
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const tail = (s: GameState): string => logs(s).slice(-20).join(' | ');
const onP1 = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && (s.defs[s.objects[id]!.defId]?.name ?? '') === name);

describe('10-70: the computer playing spells', () => {
  it('Bolt before its attack kills the untapped creature that could block, not the one still tapped from attacking', () => {
    // Alice's Wind Drakes fly over the Hill Giant; the one that attacked on her turn is still tapped on Bob's (CR 502.3), the other can block the Giant
    let s = sc({ p1: { battlefield: ['Wind Drake', 'Wind Drake', 'Island', 'Island'] }, p2: { battlefield: ['Hill Giant', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], library: ['Lightning Bolt', ...(Array(8).fill('Mountain') as string[])] } });
    const [tappedBear, freeBear] = onP1(s, 'Wind Drake');
    s = run(s, 2, [tappedBear!]);
    expect(logs(s).some((l) => /Bob casts Lightning Bolt targeting Wind Drake/.test(l)), tail(s)).toBe(true);
    expect(s.zones.battlefield.includes(tappedBear!), tail(s)).toBe(true);
    expect(s.zones.battlefield.includes(freeBear!), tail(s)).toBe(false);
  });

  it('Opt is not held for a Talrand its lands cannot pay for next turn (one Island for {U}{U}); with two Young Pyromancers out it makes two Elementals now', () => {
    let s = sc({ p2: { hand: ['Talrand, Sky Summoner', 'Opt'], battlefield: ['Young Pyromancer', 'Young Pyromancer', 'Island', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], library: Array(8).fill('Mountain') as string[] } });
    s = run(s, 1);
    expect(logs(s).filter((l) => /Bob casts Opt/.test(l)).length, tail(s)).toBe(1);
    expect(logs(s).filter((l) => /creates an Elemental token/.test(l)).length, tail(s)).toBe(2);
  });

  it('no land in hand: a second Young Pyromancer goes before the Brainstorm that digs for a land, so Brainstorm makes two Elementals', () => {
    // Bob's turn 2: three lands, Young Pyromancer out, Brainstorm and Young Pyromancer in hand, no land; Brainstorm finds a Mountain
    let s = sc({ p2: { hand: ['Brainstorm', 'Young Pyromancer'], battlefield: ['Young Pyromancer', 'Island', 'Mountain', 'Mountain'], library: ['Opt', ...(Array(8).fill('Mountain') as string[])] } });
    s = run(s, 2);
    const l = logs(s);
    const pyro = l.findIndex((x) => /Bob casts Young Pyromancer/.test(x));
    const bs = l.findIndex((x) => /Bob casts Brainstorm/.test(x));
    expect(pyro >= 0 && bs > pyro, tail(s)).toBe(true);
    expect(l.slice(bs).filter((x) => /creates an Elemental token/.test(x)).length >= 2, tail(s)).toBe(true);
    expect(l.some((x) => /Bob plays Mountain/.test(x)), tail(s)).toBe(true);
  });

  /** Alice casts `spell` at Bob in her main phase (paid automatically); then both play on to the end of her turn. */
  function aliceCastsAtBob(s: S, spell: string): S {
    const card = s.zones.hand['p1']!.find((id) => s.defs[s.objects[id]!.defId]?.name === spell)!;
    s = step(s, { type: 'cast', player: 'p1', card });
    for (let g = 0; g < 6 && s.pending.player === 'p1' && s.pending.kind !== 'priority'; g++) {
      if (s.pending.kind === 'chooseTargets') s = ans(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (s.pending.kind === 'payCost') s = ans(s, { kind: 'payCost', auto: true });
      else break;
    }
    return run(s, 1);
  }
  it('in response to Mind Rot that would take both its cards, Lightning Bolt and Shock go at Alice instead of to the graveyard', () => {
    let s = sc({ p1: { hand: ['Mind Rot'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2: { hand: ['Lightning Bolt', 'Shock'], battlefield: ['Mountain', 'Mountain'], library: Array(8).fill('Mountain') as string[] } });
    s = aliceCastsAtBob(s, 'Mind Rot');
    expect(logs(s).some((l) => /Bob casts Lightning Bolt targeting Alice/.test(l)), tail(s)).toBe(true);
    expect(logs(s).some((l) => /Bob casts Shock targeting Alice/.test(l)), tail(s)).toBe(true);
    expect(s.players[0]!.life, tail(s)).toBe(15);
  });
  it('a bigger hand whose discards would take the Bolt (two Shivan Dragons on four lands): the Bolt goes at Alice first', () => {
    let s = sc({ p1: { hand: ['Mind Rot'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2: { hand: ['Mountain', 'Shivan Dragon', 'Shivan Dragon', 'Lightning Bolt'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'], library: Array(8).fill('Mountain') as string[] } });
    s = aliceCastsAtBob(s, 'Mind Rot');
    expect(logs(s).some((l) => /Bob casts Lightning Bolt targeting Alice/.test(l)), tail(s)).toBe(true);
  });
  it('a bigger hand: Mind Rot takes the two cards Bob would shed; the Bolt it keeps is not wasted at full life', () => {
    let s = sc({ p1: { hand: ['Mind Rot'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2: { hand: ['Lightning Bolt', 'Mountain', 'Mountain', 'Mountain'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], library: Array(8).fill('Mountain') as string[] } });
    s = aliceCastsAtBob(s, 'Mind Rot');
    expect(logs(s).some((l) => /Bob casts Lightning Bolt/.test(l)), tail(s)).toBe(false);
  });

  it('with an Island and a Mountain in hand, Consider still waits for the Young Pyromancer the Mountain lets it cast next turn', () => {
    let s = sc({ p2: { hand: ['Consider', 'Young Pyromancer', 'Island', 'Mountain'], battlefield: ['Island'], library: Array(8).fill('Mountain') as string[] } });
    s = run(s, 1);
    expect(logs(s).filter((l) => /Bob casts Consider/.test(l)).length, tail(s)).toBe(0);
  });

  it('four lands: a second Monastery Swiftspear does not take the mana of the Talrand cast after combat', () => {
    let s = sc({ p1: { battlefield: ['Forest'] }, p2: { hand: ['Talrand, Sky Summoner', 'Monastery Swiftspear', 'Island'], battlefield: ['Monastery Swiftspear', 'Island', 'Mountain', 'Island'], library: Array(8).fill('Mountain') as string[] } });
    s = run(s, 2);
    expect(logs(s).some((l) => /Bob casts Talrand/.test(l)), tail(s)).toBe(true);
    expect(logs(s).some((l) => /Bob attacks with Monastery Swiftspear/.test(l)), tail(s)).toBe(true);
  });
});
