/**
 * Spare mana on the computer's permanents: a creature's sorcery-speed {T} ability (outlast, CR 702.107a, 602.5d) is used in the postcombat main phase when
 * the creature stayed home and is not needed as a blocker (CR 509.1a); a repeatable "{B}: ~ gets +1/+1 until end of turn" is activated as many times as it
 * takes to save the creature from burn on the stack (CR 608.2, 611.2, 704.5g), and not when the mana can't buy enough.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario, castAuto } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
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

const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes, never attacks, and blocks the first attacker with `blocker` when given; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number, blocker?: string): S {
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    if (k === 'declareBlockers') {
      const att = s.combat?.attackers[0]?.id;
      s = ans(s, { kind: k, blocks: blocker && att ? [{ blocker: find(s, blocker, 'battlefield', 'p1'), attacker: att }] : [] });
    } else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: [] });
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const activations = (s: GameState, name: string): number => s.log.filter((e) => e.text.startsWith(`Bob activates ${name}`)).length;
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

/** Alice casts `spell` at the computer's creature on her turn 1; the computer answers until the spell resolves. */
function burn(spell: string, target: string, swamps: number): S {
  const s0 = sc({ p1: { hand: [spell], battlefield: lands(2, 'Mountain') }, p2: { battlefield: [target, ...lands(swamps, 'Swamp')] } });
  let t = castAuto(s0, spell, { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s0, target, 'battlefield', 'p2') }] } as never] }) as S;
  for (let i = 0; i < 80 && !t.log.some((e) => e.text === `${spell} resolves.`); i++) {
    if (t.pending.player === 'p2') { const v = viewFor(t, 'p2'); t = step(t, chooseAction(v, v.pending!, 'seed')); } else t = step(t, { type: 'pass', player: 'p1' });
  }
  return t;
}

describe('7-66 computer spare mana', () => {
  it('Ainok Bond-Kin outlasts after combat when attacking into Craw Wurm is unsafe', () => {
    const s = run(sc({ p1: { battlefield: ['Craw Wurm', ...lands(2, 'Forest')] }, p2: { battlefield: ['Ainok Bond-Kin', ...lands(3, 'Plains')] } }), 2);
    expect(activations(s, 'Ainok Bond-Kin')).toBe(1);
    expect(s.objects[find(s, 'Ainok Bond-Kin', 'battlefield', 'p2')]!.counters['+1/+1']).toBe(1);
  });
  it('Ainok Bond-Kin stays untapped to block when the Wurm would otherwise be lethal', () => {
    const s = run(sc({ life: 5, p1: { battlefield: ['Craw Wurm', ...lands(2, 'Forest')] }, p2: { battlefield: ['Ainok Bond-Kin', ...lands(3, 'Plains')] } }), 2);
    expect(activations(s, 'Ainok Bond-Kin')).toBe(0);
  });
  it('Ainok Bond-Kin still attacks an empty board instead', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { battlefield: ['Ainok Bond-Kin', ...lands(3, 'Plains')] } }), 2);
    expect(s.log.some((e) => /^Bob attacks .*with Ainok Bond-Kin/.test(e.text))).toBe(true);
  });
  it('Frozen Shade pumps three times to survive Lightning Bolt', () => {
    const s = burn('Lightning Bolt', 'Frozen Shade', 6);
    expect(activations(s, 'Frozen Shade')).toBe(3);
    expect(zone(s, 'Frozen Shade')).toBe('battlefield');
  });
  it('Frozen Shade pumps exactly twice against Shock', () => {
    expect(activations(burn('Shock', 'Frozen Shade', 6), 'Frozen Shade')).toBe(2);
  });
  it('Frozen Shade does not waste mana when two Swamps cannot save it from Lightning Bolt', () => {
    const s = burn('Lightning Bolt', 'Frozen Shade', 2);
    expect(activations(s, 'Frozen Shade')).toBe(0);
    expect(zone(s, 'Frozen Shade')).toBe('graveyard');
  });
});
