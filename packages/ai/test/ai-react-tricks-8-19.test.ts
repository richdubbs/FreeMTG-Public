/**
 * The computer answering the opponent's combat tricks and Auras: removal on the pumped creature in response, so the pump does nothing (CR 608.2b) and the
 * computer's blocker or attacker lives; a counterspell on a pump that would turn a fight; removal in response to a helpful Aura on a creature it can
 * kill (CR 303.4a). Guards: no card spent when the pumped creature dies in combat anyway, nor when the removal can't kill it; removal is preferred to
 * a counterspell (two cards for one); its own pump back is still cast.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { compileCard, viewFor, type GameState } from '@openmtg/engine';
import { compiledDefs } from '../../engine/test/fixtures';
const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const inFix = (n: string) => { try { compiledDefs([n]); return true; } catch { return false; } };
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
type Z = { battlefield?: string[]; hand?: string[] };
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, player: string, answer: unknown): S => step(s, { type: 'answer', player, decisionId: s.pending.id, answer });
const bot = (s: S, p: string): S => { const v = viewFor(s, p as never); return step(s, chooseAction(v, v.pending!, 'seed')); };
const F = (n: number, l = 'Forest') => Array(n).fill(l);
/** Alice (p1) attacks on turn 1 or the computer (p2) on turn 2; blocks fixed by the test; Alice casts `cast` at her own creature at her first priority in `castStep` (default: declare blockers). */
interface Plan { attacker: 'p1' | 'p2'; blocks?: [string, string][]; cast?: [string, string, 'p1' | 'p2']; castStep?: string; bobLife?: number }
function play(p1: Z, p2: Z, plan: Plan): S {
  const names = new Set<string>();
  for (const z of [p1, p2]) for (const l of Object.values(z)) for (const n of l ?? []) names.add(n);
  const fx = [...names].filter(inFix); const ex = [...names].filter((n) => !inFix(n));
  let s = scenario(fx, { defs: ex.map(indexCard) as never, stops: AI_STOPS, p1: p1 as never, p2: p2 as never }) as S;
  if (plan.bobLife !== undefined) s.players[1]!.life = plan.bobLife;
  const turn = plan.attacker === 'p1' ? 1 : 2;
  let cast = plan.cast;
  const cstep = plan.castStep ?? 'declareBlockers';
  for (let i = 0; i < 600 && !s.result && s.turn.number <= turn; i++) {
    const d = s.pending as S['pending'] & { candidates?: { id: string }[] };
    const mine = s.turn.number === turn;
    if (d.kind === 'declareAttackers') {
      s = ans(s, d.player, { kind: d.kind, attacks: mine && d.player === plan.attacker ? d.candidates!.map((c) => ({ attacker: c.id, defender: plan.attacker === 'p1' ? 'p2' : 'p1' })) : [] });
    } else if (d.kind === 'declareBlockers' && mine && (plan.blocks || d.player === 'p1')) {
      const other = d.player === 'p1' ? 'p2' : 'p1';
      s = ans(s, d.player, { kind: d.kind, blocks: (plan.blocks ?? []).map(([b, a]) => ({ blocker: find(s, b, 'battlefield', d.player), attacker: find(s, a, 'battlefield', other) })) });
    } else if (d.player === 'p2') s = bot(s, 'p2');
    else if (cast && mine && d.kind === 'priority' && s.turn.step === cstep && s.zones.stack.length === 0) {
      s = step(s, { type: 'cast', player: 'p1', card: find(s, cast[0], 'hand', 'p1') });
      while (s.pending.player === 'p1' && s.pending.kind !== 'priority') {
        const k = s.pending.kind;
        s = ans(s, 'p1', k === 'chooseTargets' ? { kind: k, targets: [{ kind: 'object', id: find(s, cast[1], 'battlefield', cast[2]) }] } : k === 'payCost' ? { kind: 'payCost', auto: true } : (bot(s, 'p1'), undefined));
      }
      cast = undefined;
    } else s = d.kind === 'priority' ? step(s, { type: 'pass', player: 'p1' }) : bot(s, 'p1');
  }
  return s;
}
const bobCasts = (s: GameState, name: string): number => s.log.filter((e) => e.text.startsWith(`Bob casts ${name}`)).length;
const zones = (s: GameState, name: string, owner: string): string[] =>
  Object.values(s.objects).filter((o) => s.defs[o.defId]!.name === name && o.owner === owner).map((o) => o.zone).sort();
const bearsGrow = (blocker: string): [Z, Plan] => [{ battlefield: ['Forest', 'Grizzly Bears'], hand: ['Giant Growth'] }, { attacker: 'p1', blocks: [[blocker, 'Grizzly Bears']], cast: ['Giant Growth', 'Grizzly Bears', 'p1'] }];

describe('answering a pump on the creature its blocker fights', () => {
  it('Giant Growth on the Bears blocked by Hill Giant: Shock in response, the Giant lives', () => {
    const [p1, plan] = bearsGrow('Hill Giant');
    const s = play(p1, { battlefield: ['Mountain', 'Mountain', 'Hill Giant'], hand: ['Shock'] }, plan);
    expect(bobCasts(s, 'Shock')).toBe(1);
    expect(zones(s, 'Hill Giant', 'p2')).toEqual(['battlefield']);
    expect(zones(s, 'Grizzly Bears', 'p1')).toEqual(['graveyard']);
  });
  it('the same with Doom Blade: the Bears are destroyed before the pump resolves', () => {
    const [p1, plan] = bearsGrow('Hill Giant');
    const s = play(p1, { battlefield: ['Swamp', 'Swamp', 'Hill Giant'], hand: ['Doom Blade'] }, plan);
    expect(bobCasts(s, 'Doom Blade')).toBe(1);
    expect(zones(s, 'Hill Giant', 'p2')).toEqual(['battlefield']);
  });
  it('Craw Wurm blocks: the pumped Bears would trade with it, Shock in response keeps the Wurm', () => {
    const [p1, plan] = bearsGrow('Craw Wurm');
    const s = play(p1, { battlefield: ['Mountain', 'Mountain', 'Craw Wurm'], hand: ['Shock'] }, plan);
    expect(bobCasts(s, 'Shock')).toBe(1);
    expect(zones(s, 'Craw Wurm', 'p2')).toEqual(['battlefield']);
  });
  it('Counterspell on the Giant Growth that would kill its Hill Giant', () => {
    const [p1, plan] = bearsGrow('Hill Giant');
    const s = play(p1, { battlefield: ['Island', 'Island', 'Hill Giant'], hand: ['Counterspell'] }, plan);
    expect(bobCasts(s, 'Counterspell')).toBe(1);
    expect(zones(s, 'Hill Giant', 'p2')).toEqual(['battlefield']);
    expect(zones(s, 'Grizzly Bears', 'p1')).toEqual(['graveyard']);
  });
  it('with both Shock and Counterspell it Shocks (two cards for one) and keeps the Counterspell', () => {
    const [p1, plan] = bearsGrow('Hill Giant');
    const s = play(p1, { battlefield: ['Island', 'Island', 'Mountain', 'Hill Giant'], hand: ['Counterspell', 'Shock'] }, plan);
    expect(bobCasts(s, 'Shock')).toBe(1);
    expect(zones(s, 'Counterspell', 'p2')).toEqual(['hand']);
    expect(zones(s, 'Hill Giant', 'p2')).toEqual(['battlefield']);
  });
  it('its own Giant Growth back still wins the fight (already right)', () => {
    const [p1, plan] = bearsGrow('Hill Giant');
    const s = play(p1, { battlefield: ['Forest', 'Forest', 'Hill Giant'], hand: ['Giant Growth'] }, plan);
    expect(bobCasts(s, 'Giant Growth')).toBe(1);
    expect(zones(s, 'Hill Giant', 'p2')).toEqual(['battlefield']);
  });
});

describe('no card spent when the trick changes nothing', () => {
  for (const [card, lands] of [['Shock', ['Mountain', 'Mountain']], ['Counterspell', ['Island', 'Island']], ['Giant Growth', ['Forest', 'Forest']]] as const) {
    it(`Giant Growth on the Bears blocked by Colossal Dreadmaw (they die anyway): ${card} kept`, () => {
      const [p1, plan] = bearsGrow('Colossal Dreadmaw');
      const s = play(p1, { battlefield: [...lands, 'Colossal Dreadmaw'], hand: [card] }, plan);
      expect(bobCasts(s, card)).toBe(0);
      expect(zones(s, 'Grizzly Bears', 'p1')).toEqual(['graveyard']);
    });
  }
});

describe('answering an Aura', () => {
  it('Holy Strength cast on Grizzly Bears: Shock in response, the Aura goes to the graveyard', () => {
    const s = play({ battlefield: ['Plains', 'Grizzly Bears'], hand: ['Holy Strength'] }, { battlefield: ['Mountain', 'Mountain'], hand: ['Shock'] },
      { attacker: 'p1', cast: ['Holy Strength', 'Grizzly Bears', 'p1'], castStep: 'main1' });
    expect(bobCasts(s, 'Shock')).toBe(1);
    expect(zones(s, 'Holy Strength', 'p1')).toEqual(['graveyard']);
    expect(s.players[1]!.life).toBe(20);
  });
  it('Holy Strength on Hill Giant: Shock can\'t kill it, kept', () => {
    const s = play({ battlefield: ['Plains', 'Hill Giant'], hand: ['Holy Strength'] }, { battlefield: ['Mountain', 'Mountain'], hand: ['Shock'] },
      { attacker: 'p1', cast: ['Holy Strength', 'Hill Giant', 'p1'], castStep: 'main1' });
    expect(bobCasts(s, 'Shock')).toBe(0);
  });
});
