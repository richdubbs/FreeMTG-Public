/**
 * Commander group E, worker K=7, round edh-n-52: scenarios with synthetic cards (invented names, design 6.10), compiled by the default compiler.
 * CR cites are from memory (listed as unverified in the round record).
 *
 *   CR 509.1h, 701.8a, 608.2c, 400.7  "Destroy all creatures that were blocked by target Wall this turn. ... put a creature card from the graveyard of the player who controlled that creature the last time it became blocked by that Wall onto the battlefield under its owner's control."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type Color, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; colors?: Color[] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [],
    ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}),
  } as OracleCard);
}
const noManual = (d: CardDef): string[] => d.faces.flatMap((f) => f.abilities.filter((a) => a.kind === 'manual').map((a) => a.text));

const GLYPH = card('Test Glyph', 'Instant', 'Destroy all creatures that were blocked by target Wall this turn. They can\'t be regenerated. For each creature that died this way, put a creature card from the graveyard of the player who controlled that creature the last time it became blocked by that Wall onto the battlefield under its owner\'s control.', { colors: ['W'] });
const WALL = card('Test Wall', 'Creature — Wall', 'Defender', { pt: ['0', '6'] });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const OTHER = card('Test Other', 'Creature — Cat', '', { pt: ['2', '2'] });
const ZOMBIE = card('Test Zombie', 'Creature — Zombie', '', { pt: ['1', '1'] });
const GHOUL = card('Test Ghoul', 'Creature — Zombie', '', { pt: ['1', '1'] });
const defs = [GLYPH, WALL, BEAR, OTHER, ZOMBIE, GHOUL];
const names = (s: GameState, zone: 'graveyard' | 'battlefield', p: 'p1' | 'p2'): string[] =>
  (zone === 'graveyard' ? s.zones.graveyard[p]! : s.zones.battlefield.filter((id) => s.objects[id]!.controller === p)).map((id) => s.defs[s.objects[id]!.defId]?.name ?? '?').sort();

/** p1 attacks with `attackers`; p2's Wall blocks the first one; p2 casts Test Glyph on the Wall once the blocks are declared. */
function play(attackers: string[], castGlyph = true): GameState {
  let s = scenario([], { defs, p1: { battlefield: ['Test Bear', 'Test Other'], graveyard: ['Test Zombie'] }, p2: { battlefield: ['Test Wall'], hand: ['Test Glyph'], graveyard: ['Test Ghoul'] } });
  for (let g = 0; g < 40 && s.pending?.kind !== 'declareAttackers'; g++) s = pass(s);
  s = answer(s, { kind: 'declareAttackers', attacks: attackers.map((n) => ({ attacker: find(s, n, 'battlefield', 'p1'), defender: 'p2' })) } as never);
  for (let g = 0; g < 10 && s.pending?.kind !== 'declareBlockers'; g++) s = pass(s);
  s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: find(s, 'Test Wall', 'battlefield', 'p2'), attacker: find(s, 'Test Bear', 'battlefield', 'p1') }] } as never);
  if (!castGlyph) return s;
  for (let g = 0; g < 4 && s.pending?.player !== 'p2'; g++) s = pass(s);
  s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Glyph', 'hand', 'p2') });
  for (let g = 0; g < 10 && s.pending && s.pending.kind !== 'priority'; g++) {
    const d = s.pending;
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Wall', 'battlefield', 'p2') }] } as never);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [(d as unknown as { options: string[] }).options[0]!] } as never);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  for (let g = 0; g < 10 && s.zones.stack.length > 0; g++) {
    s = pass(s);
    while (s.pending && s.pending.kind !== 'priority') {
      const d = s.pending;
      s = d.kind === 'chooseObjects' ? answer(s, { kind: 'chooseObjects', ids: [(d as unknown as { options: string[] }).options[0]!] } as never) : answer(s, { kind: 'payCost', auto: true });
    }
  }
  return s;
}

describe('Glyph of Reincarnation (CR 509.1h, 701.8a, 608.2c, 400.7)', () => {
  it('is automated', () => expect(noManual(GLYPH)).toEqual([]));
  it('the blocked creature is destroyed and a creature card from its last controller\'s graveyard returns under its owner\'s control; the other graveyard is untouched', () => {
    const s = play(['Test Bear', 'Test Other']);
    expect(names(s, 'battlefield', 'p1')).toEqual(['Test Other', 'Test Zombie']);
    expect(names(s, 'graveyard', 'p1')).toEqual(['Test Bear']);
    expect(names(s, 'graveyard', 'p2')).toEqual(['Test Ghoul', 'Test Glyph']);
  });
  it('a creature that was not blocked by the Wall is not destroyed (the negative case)', () => {
    const s = play(['Test Bear', 'Test Other']);
    expect(names(s, 'battlefield', 'p1')).toContain('Test Other');
  });
});
