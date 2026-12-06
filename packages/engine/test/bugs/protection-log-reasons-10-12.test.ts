/**
 * The log says why protection-like effects changed a result: "can't cause you to sacrifice" (Tajuru Preserver, CR 701.21a, 101.2) names what was not
 * sacrificed and why, and a regeneration shield that "can't be regenerated" leaves unused (Wrath of God, CR 701.19c) is named. Real wordings: Diabolic
 * Edict, Tajuru Preserver, Wrath of God, Drudge Skeletons, Grizzly Bears.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Diabolic Edict', 'Instant', 'Target player sacrifices a creature of their choice.'),
  card('Wrath of God', 'Sorcery', "Destroy all creatures. They can't be regenerated."),
  card('Tajuru Preserver', 'Creature — Elf Shaman', "Spells and abilities your opponents control can't cause you to sacrifice permanents.", { pt: ['2', '1'] }),
  card('Drudge Skeletons', 'Creature — Skeleton', '{B}: Regenerate this creature.', { pt: ['1', '1'] }),
];
const texts = (s: GameState): string[] => s.log.map((l) => l.text);
function resolveAll(s: GameState): GameState {
  for (let i = 0; i < 20 && s.pending; i++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (s.pending.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return s;
}

describe('the log names what protection-like effects changed', () => {
  it('Diabolic Edict against Tajuru Preserver and Grizzly Bears: nothing is sacrificed, and the log says why', () => {
    let s = scenario(['Grizzly Bears'], { p1: { hand: ['Diabolic Edict'] }, p2: { battlefield: ['Tajuru Preserver', 'Grizzly Bears'] }, defs: DEFS });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Diabolic Edict', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    s = resolveAll(s);
    expect(find(s, 'Grizzly Bears', 'battlefield', 'p2')).toBeDefined();
    expect(texts(s)).toContain('Diabolic Edict resolves: Bob can\'t sacrifice Tajuru Preserver, Grizzly Bears: "Spells and abilities your opponents control can\'t cause you to sacrifice permanents." (Tajuru Preserver).');
  });
  it('Wrath of God against Drudge Skeletons with a regeneration shield: destroyed, and the log says the shield did nothing', () => {
    let s = scenario(['Swamp'], { p1: { hand: ['Wrath of God'] }, p2: { battlefield: ['Drudge Skeletons', 'Swamp'] }, defs: DEFS });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Wrath of God', 'hand', 'p1') });
    s = act(s, { type: 'pass', player: 'p1' });
    const sk = find(s, 'Drudge Skeletons', 'battlefield', 'p2');
    s = act(s, { type: 'activate', player: 'p2', source: sk, ability: 'p:0:0' } as never);
    s = resolveAll(s);
    expect(texts(s)).toContain("Wrath of God resolves: Drudge Skeletons is destroyed. It can't be regenerated, so its regeneration shield does nothing.");
  });
});
