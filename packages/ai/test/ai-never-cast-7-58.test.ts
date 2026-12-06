/**
 * Spells the computer used to hold forever on a plain board:
 *  - burn that can only hit a player or planeswalker (Skullcrack, Flames of the Blood Hand) waits for nothing better: the end of the opponent's turn;
 *  - Auras for an opponent's creature: "+3/-3" kills it (Boon of Emrakul), "prevent all damage dealt by enchanted creature" (Muzzle);
 *  - a card of its own graveyard put back on top of its library is help (Treason of Isengard);
 *  - modes that only name the target of shared steps (Call Damage Control);
 *  - a boost to the creature whose power sets the damage (Assert Perfection, Clear Shot), and "2 or the greatest power, whichever is greater" (Triumphant Chomp).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; through turn `turn`. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const zoneOf = (s: GameState, name: string, owner: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === owner)?.zone;
const show = (s: GameState): string => logs(s).slice(-30).join('\n');
const OPP = { battlefield: ['Grizzly Bears', 'Hill Giant', 'Island'], library: L(20, 'Island') };
function go(card: string, land: string | string[], mine: string[] = ['Grizzly Bears'], graveyard: string[] = []): S {
  const lands = typeof land === 'string' ? L(6, land) : land;
  return run(sc({ p1: OPP, p2: { hand: [card], battlefield: [...lands, ...mine], graveyard, library: L(20, lands[0]!) } }), 3);
}
const cast = (s: GameState, re: RegExp): boolean => logs(s).some((t) => re.test(t));

describe('ai-never-cast-7-58: burn that only hits players', () => {
  it('Skullcrack goes at the opponent at the end of their turn', () => {
    const s = go('Skullcrack', 'Mountain');
    expect(cast(s, /casts Skullcrack targeting Alice/), show(s)).toBe(true);
    expect(s.players[0]!.life).toBe(17);
  });
  it('Flames of the Blood Hand goes at the opponent at the end of their turn', () => {
    const s = go('Flames of the Blood Hand', 'Mountain');
    expect(cast(s, /casts Flames of the Blood Hand targeting Alice/), show(s)).toBe(true);
  });
  it('Lightning Bolt still goes at a creature it kills, not the face', () => {
    const s = go('Lightning Bolt', 'Mountain');
    expect(cast(s, /casts Lightning Bolt targeting Alice/), show(s)).toBe(false);
  });
});

describe('ai-never-cast-7-58: Auras for the opponent\'s creature', () => {
  it('Boon of Emrakul goes on an opponent\'s creature and kills it', () => {
    const s = go('Boon of Emrakul', 'Swamp');
    expect(cast(s, /casts Boon of Emrakul/), show(s)).toBe(true);
    expect(Object.values(s.objects).filter((o) => o.owner === 'p1' && o.zone === 'graveyard' && /Grizzly Bears|Hill Giant/.test(s.defs[o.defId]!.name)).length).toBe(1);
  });
  it('Muzzle goes on an opponent\'s creature', () => {
    const s = go('Muzzle', 'Plains');
    const muzzle = Object.values(s.objects).find((o) => s.defs[o.defId]?.name === 'Muzzle')!;
    expect(muzzle.zone, show(s)).toBe('battlefield');
    expect(s.objects[(muzzle as { attachedTo?: string }).attachedTo!]?.owner).toBe('p1');
  });
});

describe('ai-never-cast-7-58: its own graveyard', () => {
  it('Treason of Isengard puts Shock back on top of its library and amasses', () => {
    const s = go('Treason of Isengard', 'Island', ['Grizzly Bears'], ['Shock']);
    expect(cast(s, /casts Treason of Isengard targeting Shock/), show(s)).toBe(true);
  });
  it('Call Damage Control returns Hill Giant to its hand', () => {
    const s = go('Call Damage Control', 'Forest', ['Grizzly Bears'], ['Hill Giant']);
    expect(cast(s, /casts Call Damage Control/), show(s)).toBe(true);
    expect(['hand', 'battlefield']).toContain(zoneOf(s, 'Hill Giant', 'p2'));
  });
});

describe('ai-never-cast-7-58: damage sized by a boost or a greater-of', () => {
  it('Assert Perfection has its 3/2 Grizzly Bears kill Hill Giant', () => {
    const s = go('Assert Perfection', 'Forest');
    expect(cast(s, /casts Assert Perfection targeting Grizzly Bears \(Bob's\), Hill Giant/), show(s)).toBe(true);
    expect(zoneOf(s, 'Hill Giant', 'p1')).toBe('graveyard');
  });
  it('Clear Shot has its 3/3 Grizzly Bears kill Hill Giant', () => {
    const s = go('Clear Shot', 'Forest');
    expect(cast(s, /casts Clear Shot targeting Grizzly Bears \(Bob's\), Hill Giant/), show(s)).toBe(true);
    expect(zoneOf(s, 'Hill Giant', 'p1')).toBe('graveyard');
  });
  it('Assert Perfection is still not cast with no creature of its own', () => {
    const s = go('Assert Perfection', 'Forest', []);
    expect(cast(s, /casts Assert Perfection/), show(s)).toBe(false);
  });
  it('Triumphant Chomp deals 2 damage and kills Grizzly Bears', () => {
    const s = go('Triumphant Chomp', 'Mountain');
    expect(cast(s, /casts Triumphant Chomp targeting Grizzly Bears/), show(s)).toBe(true);
    expect(zoneOf(s, 'Grizzly Bears', 'p1')).toBe('graveyard');
  });
});
