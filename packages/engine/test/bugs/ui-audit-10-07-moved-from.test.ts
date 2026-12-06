/**
 * The log line of an Equipment moving between two creatures of the same name says which one it left (CR 701.3a): "another Grizzly Bears", or the other
 * player's when the creature it leaves is controlled by someone else.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState } from '../../src/index';
import { act, findAll, legal, scenario } from '../m3/scenario';
import { card, resolveAll, settle } from '../cloud/cmd3/helpers';

const BONESPLITTER = card('Test Splitter', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {1}', undefined, '{1}');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DEFS: CardDef[] = [BONESPLITTER, BEAR];

describe('moving Equipment between two creatures of one name', () => {
  it('names the creature it left as "another Test Bear"', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Test Splitter', 'Test Bear', 'Test Bear', 'Plains', 'Plains'] }, defs: DEFS });
    const [a, b] = findAll(s, 'Test Bear', 'battlefield', 'p1');
    const eq = findAll(s, 'Test Splitter', 'battlefield', 'p1')[0]!;
    (s.objects[eq] as { attachedTo?: string }).attachedTo = a!;
    const equip = legal(s, 'p1').map((x) => x.action).find((x) => x.type === 'activate' && x.source === eq)!;
    expect(equip).toBeDefined();
    s = resolveAll(settle(act(s, equip), { targets: [{ kind: 'object', id: b! }] }));
    expect(s.objects[eq]!.attachedTo).toBe(b);
    expect(s.log.map((l) => (l as { text: string }).text)).toContain('Test Splitter becomes attached to Test Bear (moved from another Test Bear).');
  });
});
