/**
 * Live artifact games: the log says why an Equipment or Aura comes off when its creature dies (CR 704.5m, 704.5n), and a library search of a spell cast
 * with X names the number chosen (CR 107.3a, 701.23a).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, castAuto, find, pass, scenario } from '../m3/scenario';

function card(name: string, cost: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const WHIR = card('Test Whir', '{X}{U}{U}{U}', 'Instant', 'Search your library for an artifact card with mana value X or less, put it onto the battlefield, then shuffle.');
const SMALL = card('Test Gizmo', '{1}', 'Artifact', '');
const BIG = card('Test Engine', '{5}', 'Artifact', '');
const target = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id }] });
const resolve = (s: GameState): GameState => { for (let i = 0; i < 6 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = pass(s); return s; };
const texts = (s: GameState, from = 0): string[] => s.log.slice(from).map((l) => l.text);

describe('Equipment and Auras whose creature left the battlefield', () => {
  it('an Equipment on a creature that dies: "the permanent it was attached to left the battlefield"', () => {
    let s = scenario(['Lightning Bolt', 'Grizzly Bears', 'Bonesplitter', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Grizzly Bears', 'Bonesplitter'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s.objects[find(s, 'Bonesplitter', 'battlefield')]!.attachedTo = bears;
    const n = s.log.length;
    s = resolve(castAuto(s, 'Lightning Bolt', { answers: [target(bears)] }));
    expect(texts(s, n)).toContain('Bonesplitter becomes unattached (the permanent it was attached to left the battlefield).');
    expect(texts(s, n).join('\n')).not.toContain('illegal permanent');
  });

  it('an Equipment still on the battlefield but no longer on a creature keeps the old reason', () => {
    let s = scenario(['Grizzly Bears', 'Bonesplitter', 'Plains'], { p1: { battlefield: ['Plains', 'Bonesplitter'] }, p2: { battlefield: ['Grizzly Bears'] } });
    // attached to a land: illegal (CR 301.5c), and the land is on the battlefield
    s.objects[find(s, 'Bonesplitter', 'battlefield')]!.attachedTo = find(s, 'Plains', 'battlefield');
    s = pass(pass(act(s, { type: 'pass', player: 'p1' }))); // any action runs the state-based actions
    expect(texts(s)).toContain('Bonesplitter becomes unattached (attached to an illegal permanent).');
  });
});

describe('a search with X names the X chosen', () => {
  it('a Whir of Invention-like search with X = 1: "an artifact card with mana value 1 or less"', () => {
    let s = scenario(['Island'], { defs: [WHIR, SMALL, BIG], p1: { hand: ['Test Whir'], battlefield: ['Island', 'Island', 'Island', 'Island'], library: ['Test Gizmo', 'Test Engine'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Whir', 'hand') });
    for (let i = 0; i < 8 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 1 } as DecisionAnswer);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [] });
      else break;
    }
    for (let i = 0; i < 4 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    const prompt = (s.pending as { prompt?: string }).prompt ?? '';
    expect(prompt).toContain('mana value 1 or less');
    expect(prompt).not.toMatch(/\bX\b/);
  });
});
