/**
 * Two permanents of one name in different states read apart: a Class at another level (CR 716.2b), a Case solved or not (CR 719.3b), a Room with other
 * doors unlocked (CR 709.5c). The table does not pile them together (a pile shows only its top card), and a target list names the state of each
 * ("Bard Class (Bob's, level 2)") instead of only numbering them ("#1", "#2"), so Confiscate takes the level 2 one knowingly.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { permanentInfo, pileKey } from '../../src/board/model';
import { distinctLabels } from '../../src/prompts/names';
import { findAll, scenario } from '../prompts/harness';

const POOL = compileCard({"name":"Bottomless Pool // Locker Room","layout":"split","mana_cost":"{U} // {4}{U}","cmc":6,"type_line":"Enchantment — Room // Enchantment — Room","colors":["U"],"color_identity":["U"],"keywords":[],"oracle_id":"b9ac4856-5cdb-479f-b0f5-7fa0b232a5ff","card_faces":[{"name":"Bottomless Pool","mana_cost":"{U}","type_line":"Enchantment — Room","oracle_text":"When you unlock this door, return up to one target creature to its owner's hand.\n(You may cast either half. That door unlocks on the battlefield. As a sorcery, you may pay the mana cost of a locked door to unlock it.)"},{"name":"Locker Room","mana_cost":"{4}{U}","type_line":"Enchantment — Room","oracle_text":"Whenever one or more creatures you control deal combat damage to a player, draw a card.\n(You may cast either half. That door unlocks on the battlefield. As a sorcery, you may pay the mana cost of a locked door to unlock it.)"}]} as unknown as OracleCard);

function two(name: string, set: (o: Record<string, unknown>, i: number) => void, defs = [] as ReturnType<typeof compileCard>[]): { s: GameState; ids: string[] } {
  const s = scenario(defs.length ? [] : [name], { p2: { battlefield: [name, name] }, defs });
  const ids = findAll(s, name, 'battlefield');
  ids.forEach((id, i) => set(s.objects[id] as unknown as Record<string, unknown>, i));
  return { s, ids };
}
const piles = ({ s, ids }: { s: GameState; ids: string[] }) => { const v = viewFor(s, 'p1'); return ids.map((id) => pileKey(permanentInfo(v, v.objects[id]!))); };
const labels = ({ s, ids }: { s: GameState; ids: string[] }) => { const v = viewFor(s, 'p1'); const l = distinctLabels(v, ids); return ids.map((id) => l[id]); };

describe('same-named Classes, Cases and Rooms in different states', () => {
  it('Bard Class at level 1 and level 2: not one pile, and the target list says the level', () => {
    const t = two('Bard Class', (o, i) => { o.classLevel = i + 1; });
    const [a, b] = piles(t);
    expect(a).not.toBe(b);
    expect(labels(t)).toEqual(["Bard Class (Bob's, level 1)", "Bard Class (Bob's, level 2)"]);
  });

  it('two Bard Classes at level 1: still one pile and numbered', () => {
    const t = two('Bard Class', () => {});
    const [a, b] = piles(t);
    expect(a).toBe(b);
    expect(labels(t)).toEqual(["Bard Class (Bob's) #1", "Bard Class (Bob's) #2"]);
  });

  it('Case of the Locked Hothouse solved and not solved', () => {
    const t = two('Case of the Locked Hothouse', (o, i) => { if (i === 1) o.solved = true; });
    const [a, b] = piles(t);
    expect(a).not.toBe(b);
    expect(labels(t)).toEqual(["Case of the Locked Hothouse (Bob's, not solved)", "Case of the Locked Hothouse (Bob's, solved)"]);
  });

  it('two Bottomless Pool // Locker Room Rooms with different doors unlocked', () => {
    const t = two(POOL.id, (o, i) => { o.unlocked = i === 0 ? [0] : [0, 1]; }, [POOL]);
    const [a, b] = piles(t);
    expect(a).not.toBe(b);
  });
});
