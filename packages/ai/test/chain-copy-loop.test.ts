/**
 * CR 707.10, 707.10c, 608.2d, 118.12 (the chain spells: "That player may copy this spell and may choose a new target for that copy."): the copy keeps the
 * original's targets unless its controller changes them. The AI keeps the targets, so a copy of a spell that targets the AI itself only comes back on
 * the AI (Chain of Smog: answering "yes" every time is a loop that never ends), and a copy whose target is gone does nothing (CR 400.7, 608.2b). The AI
 * declines such a copy and the payment or optional part that leads to it, and the game goes on.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type GameState, type OracleCard } from '@openmtg/engine';
import { scenario, find } from '../../engine/test/m3/scenario';
import { chooseAction, AI_STOPS } from '../src/index';

const LEYLINE = compileCard({ name: 'Leyline of Sanctity', layout: 'normal', mana_cost: '{2}{W}{W}', type_line: 'Enchantment', colors: ['W'],
  oracle_text: 'If Leyline of Sanctity is in your opening hand, you may begin the game with it on the battlefield.\nYou have hexproof.' } as OracleCard);

type Run = { s: GameState; steps: number; aiYesNo: number };

/** p1 (a scripted human) casts `spell` at `target`; p2 is the AI. Runs until the stack is empty or 200 steps. */
function run(s: GameState, spell: string, target: () => { kind: 'player' | 'object'; id: string }): Run {
  const step = (a: Action): void => { const r = applyAction(s, a); if (r.error) throw new Error(r.error.message); s = r.state; };
  step({ type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  let aiYesNo = 0;
  let n = 0;
  for (; n < 200 && s.pending; n++) {
    const d: any = s.pending;
    if (d.player === 'p1') {
      if (d.kind === 'chooseTargets') step({ type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseTargets', targets: [target()] } } as any);
      else if (d.kind === 'payCost') step({ type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'payCost', auto: true } } as any);
      else if (s.zones.stack.length === 0) break;
      else step({ type: 'pass', player: 'p1' });
    } else {
      if (d.kind === 'yesNo') aiYesNo++;
      const v: any = viewFor(s, 'p2');
      step(chooseAction(v, v.pending, 'k' + n));
    }
  }
  return { s, steps: n, aiYesNo };
}

const onBattlefield = (s: GameState, name: string, p: string): number => s.zones.battlefield.filter((id) => s.objects[id]?.controller === p && s.defs[s.objects[id]!.defId]?.name === name).length;

describe('CR 707.10c: the AI does not copy a chain spell back onto itself', () => {
  it('a human casts Chain of Smog at the AI: the AI declines the copy once and the stack empties', () => {
    const s0 = scenario(['Chain of Smog', 'Swamp', 'Grizzly Bears'], { stops: AI_STOPS, p1: { hand: ['Chain of Smog'], battlefield: ['Swamp', 'Swamp'] }, p2: { hand: ['Grizzly Bears', 'Grizzly Bears'] } });
    const r = run(s0, 'Chain of Smog', () => ({ kind: 'player', id: 'p2' }));
    expect(r.steps).toBeLessThan(200);
    expect(r.s.zones.stack).toHaveLength(0);
    expect(r.aiYesNo).toBe(1); // the optional copy, answered no; never "Choose new targets"
  });

  it('Chain Lightning at the AI: the AI pays {R}{R} and its copy, with a new target, hits the caster (CR 707.10c), never itself', () => {
    const s0 = scenario(['Chain Lightning', 'Mountain'], { stops: AI_STOPS, p1: { hand: ['Chain Lightning'], battlefield: ['Mountain'] }, p2: { battlefield: ['Mountain', 'Mountain'] } });
    const r = run(s0, 'Chain Lightning', () => ({ kind: 'player', id: 'p2' }));
    expect(r.s.zones.stack).toHaveLength(0);
    expect(r.s.log.some((e: any) => /Bob pays \{R\}\{R\}/.test(e.text))).toBe(true);
    expect(r.s.players.find((p) => p.id === 'p2')!.life).toBe(17); // the original's 3 damage only
    expect(r.s.players.find((p) => p.id === 'p1')!.life).toBe(17); // the copy's 3, at the caster
  });

  it('Chain Lightning at the AI while the caster has hexproof (Leyline of Sanctity) and no creatures: no copy, the AI never burns itself', () => {
    const s0 = scenario(['Chain Lightning', 'Mountain'], { stops: AI_STOPS, defs: [LEYLINE], p1: { hand: ['Chain Lightning'], battlefield: ['Mountain', 'Leyline of Sanctity'] }, p2: { battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] } });
    const r = run(s0, 'Chain Lightning', () => ({ kind: 'player', id: 'p2' }));
    expect(r.s.zones.stack).toHaveLength(0);
    expect(r.s.players.find((p) => p.id === 'p2')!.life).toBe(17);
  });

  it('Chain Lightning at the AI without {R}{R} to pay: no copy', () => {
    const s0 = scenario(['Chain Lightning', 'Mountain', 'Forest'], { stops: AI_STOPS, p1: { hand: ['Chain Lightning'], battlefield: ['Mountain'] }, p2: { battlefield: ['Mountain', 'Forest'] } });
    const r = run(s0, 'Chain Lightning', () => ({ kind: 'player', id: 'p2' }));
    expect(r.s.zones.stack).toHaveLength(0);
    expect(r.s.players.find((p) => p.id === 'p1')!.life).toBe(20);
  });

  it('Chain of Vapor on the AI\'s creature: the AI does not sacrifice a land for a copy whose target is gone', () => {
    const s0 = scenario(['Chain of Vapor', 'Island', 'Grizzly Bears'], { stops: AI_STOPS, p1: { hand: ['Chain of Vapor'], battlefield: ['Island'] }, p2: { battlefield: ['Island', 'Island', 'Grizzly Bears'] } });
    const bears = find(s0, 'Grizzly Bears', 'battlefield', 'p2');
    const r = run(s0, 'Chain of Vapor', () => ({ kind: 'object', id: bears }));
    expect(r.s.zones.stack).toHaveLength(0);
    expect(onBattlefield(r.s, 'Island', 'p2')).toBe(2);
  });
});
