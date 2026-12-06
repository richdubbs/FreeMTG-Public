/**
 * Where the computer puts and moves its Equipment (CR 702.6a, 301.5c):
 *  - haste Equipment (Lightning Greaves, Swiftfoot Boots) goes on the summoning-sick creature it lets attack this turn (CR 302.6, 702.10b);
 *  - Skullclamp goes on an X/1, which dies for two cards (CR 704.5f);
 *  - Equipment already on a creature moves only when it is wasted there (a wall) or its haste is wanted by a new creature, and the log names both
 *    creatures; it does not move back and forth.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type Action, type GameState, type OracleCard } from '@openmtg/engine';
import { act, scenario, type PutOptions } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const C = (name: string, cost: string, type: string, text: string) => compileCard({ layout: 'normal', colors: [], name, mana_cost: cost, type_line: type, oracle_text: text } as OracleCard);
const DEFS = [
  C('Lightning Greaves', '{2}', 'Artifact — Equipment', 'Equipped creature has haste and shroud. (It can\'t be the target of spells or abilities.)\nEquip {0}'),
  C('Swiftfoot Boots', '{2}', 'Artifact — Equipment', 'Equipped creature has hexproof and haste. (It can\'t be the target of spells or abilities your opponents control. It can attack and {T} no matter when it came under your control.)\nEquip {1} ({1}: Attach to target creature you control. Equip only as a sorcery.)'),
  C('Skullclamp', '{1}', 'Artifact — Equipment', 'Equipped creature gets +1/-1.\nWhenever equipped creature dies, draw two cards.\nEquip {1}'),
];
const REAL = ['Grizzly Bears', 'Craw Wurm', 'Llanowar Elves', 'Wall of Stone', 'Bonesplitter', 'Mountain'];
const ai = (s: GameState): Action => { const v = viewFor(s, s.pending!.player); return chooseAction(v, v.pending!, 'scenario'); };
const nm = (s: GameState, id: string | undefined) => (id ? s.defs[s.objects[id]?.defId ?? '']?.name : undefined);

/** The computer (Alice) plays its first main phase; `attach` puts Equipment on a creature first. */
function play(battlefield: (string | PutOptions)[], attach: [string, string][] = []) {
  let s = scenario(REAL, { p1: { battlefield }, defs: DEFS });
  const find = (n: string) => s.zones.battlefield.find((id) => nm(s, id) === n)!;
  for (const [a, b] of attach) s.objects[find(a)]!.attachedTo = find(b);
  const n0 = s.log.length;
  for (let i = 0; i < 40 && s.pending && s.turn.number === 1 && s.turn.step === 'main1'; i++) s = act(s, ai(s));
  const on = (eq: string) => nm(s, s.objects[s.zones.battlefield.find((id) => nm(s, id) === eq)!]?.attachedTo);
  return { s, on, log: s.log.slice(n0).map((l) => (l as { text: string }).text) };
}

describe('the computer places its Equipment', () => {
  it('Lightning Greaves goes on the summoning-sick creature, which can then attack', () => {
    expect(play(['Lightning Greaves', 'Grizzly Bears', { name: 'Craw Wurm', since: 1 }]).on('Lightning Greaves')).toBe('Craw Wurm');
  });

  it('Swiftfoot Boots goes on the summoning-sick creature', () => {
    expect(play(['Swiftfoot Boots', 'Grizzly Bears', { name: 'Craw Wurm', since: 1 }, 'Mountain']).on('Swiftfoot Boots')).toBe('Craw Wurm');
  });

  it('Skullclamp goes on the 1/1 for two cards', () => {
    const r = play(['Skullclamp', 'Grizzly Bears', 'Llanowar Elves', 'Mountain']);
    expect(r.log).toContain('Skullclamp becomes attached to Llanowar Elves.');
    expect(r.log).toContain('The ability of Skullclamp resolves: Alice draws two cards.');
  });
});

describe('the computer moves its Equipment', () => {
  it('off a wall onto a creature that attacks, and the log names both', () => {
    const r = play(['Wall of Stone', 'Bonesplitter', 'Grizzly Bears', 'Mountain'], [['Bonesplitter', 'Wall of Stone']]);
    expect(r.on('Bonesplitter')).toBe('Grizzly Bears');
    expect(r.log).toContain('Bonesplitter becomes attached to Grizzly Bears (moved from Wall of Stone).');
  });

  it('Lightning Greaves onto a new creature that needs the haste', () => {
    expect(play(['Lightning Greaves', 'Grizzly Bears', { name: 'Craw Wurm', since: 1 }], [['Lightning Greaves', 'Grizzly Bears']]).on('Lightning Greaves')).toBe('Craw Wurm');
  });

  it('not back and forth: Equipment on an attacker, or haste already on the new creature, stays', () => {
    expect(play(['Wall of Stone', 'Bonesplitter', 'Grizzly Bears', 'Mountain'], [['Bonesplitter', 'Grizzly Bears']]).on('Bonesplitter')).toBe('Grizzly Bears');
    expect(play(['Lightning Greaves', 'Grizzly Bears', { name: 'Craw Wurm', since: 1 }], [['Lightning Greaves', 'Craw Wurm']]).on('Lightning Greaves')).toBe('Craw Wurm');
  });
});
