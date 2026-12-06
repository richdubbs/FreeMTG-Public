/**
 * edh-k-10: played through applyAction with synthetic cards compiled by the default compiler (invented names, design 6.10).
 *
 *   CR 301.5, 303.4, 603.2   "Whenever this Equipment becomes attached to a creature, ..." and "another target creature you control" (not the creature it became attached to)
 *   CR 707.2, 613.1a, 611.2a "for as long as ~ remains attached to it, you may have that creature become a copy of ..."
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, passBoth, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const manual = (d: CardDef): boolean => JSON.stringify(d.faces.map((f) => f.abilities)).includes('"kind":"manual"') || JSON.stringify(d.faces.map((f) => f.abilities)).includes('"op":"manual"');

const BLADE = card('Test Shared Blade', 'Artifact — Equipment', 'Whenever this Equipment becomes attached to a creature, for as long as this Equipment remains attached to it, you may have that creature become a copy of another target creature you control.\nEquip {0}');
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2']);
const GIANT = card('Test Big Giant', 'Creature — Giant', '', ['6', '6']);

const stat = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.names[0]} ${c.power}/${c.toughness}`; };
const equip = (s0: GameState, target: ObjectId, other = 'Test Big Giant'): GameState => {
  const blade = find(s0, 'Test Shared Blade', 'battlefield', 'p1');
  const eq = activatedAbilities(s0, s0.objects[blade]!)[0]!;
  let s = act(s0, { type: 'activate', player: 'p1', source: blade, ability: eq.key });
  for (let i = 0; i < 12 && ((s.pending && s.pending.kind !== 'priority') || s.zones.stack.length > 0); i++) {
    const p = s.pending;
    if (p?.kind === 'chooseTargets') {
      const opts = p as unknown as { prompt: string };
      const want = /another/.test(opts.prompt) ? find(s, other, 'battlefield', 'p1') : target;
      s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: want }] });
    } else if (p?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (p?.kind === 'priority') s = passBoth(s);
    else break;
  }
  return s;
};

describe('edh-k-10: Blade of Shared Souls (CR 301.5, 603.2, 707.2, 613.1a, 611.2a)', () => {
  const base = (): GameState => scenario([], { defs: [BLADE, BEAR, GIANT], p1: { battlefield: ['Test Shared Blade', 'Test Plain Bear', 'Test Big Giant'] } });
  it('the card is understood', () => expect(manual(BLADE)).toBe(false));

  it('equipped creature becomes a copy of the other creature you chose, for as long as the Equipment stays attached', () => {
    const s0 = base();
    const bear = find(s0, 'Test Plain Bear', 'battlefield', 'p1');
    const s = equip(s0, bear);
    expect(stat(s, bear)).toBe('Test Big Giant 6/6');
    expect(stat(s, find(s, 'Test Big Giant', 'battlefield', 'p1'))).toBe('Test Big Giant 6/6');
  });

  it('negative: once the Equipment is attached elsewhere the first creature is itself again', () => {
    const s0 = base();
    const bear = find(s0, 'Test Plain Bear', 'battlefield', 'p1');
    const giant = find(s0, 'Test Big Giant', 'battlefield', 'p1');
    let s = equip(s0, bear);
    expect(stat(s, bear)).toBe('Test Big Giant 6/6');
    s = equip(s, giant, 'Test Plain Bear'); // (the Giant itself is not a legal "another" target of its own attachment)
    expect(stat(s, bear)).toBe('Test Plain Bear 2/2');
    expect(stat(s, giant)).toBe('Test Plain Bear 2/2'); // and the Giant now copies the Bear
  });
});
