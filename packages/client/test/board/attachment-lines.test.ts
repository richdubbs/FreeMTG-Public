/**
 * The zoom names both sides of an attachment (CR 301.5, 303.4): an Aura or Equipment says what it is attached to, and the host lists what is attached to it,
 * each with whose it is, for both players: Pacifism cast by Alice on Bob's Grizzly Bears, and Bonesplitter equipped to Alice's own Grizzly Bears.
 */
import { describe, expect, it } from 'vitest';
import { viewFor } from '@openmtg/engine';
import { attachmentLines } from '../../src/cards/objectStatus';
import { find, findAll, scenario, tweak } from '../prompts/harness';
import { put } from '../../../engine/test/m3/scenario';

function board() {
  const s0 = scenario(['Pacifism', 'Bonesplitter', 'Grizzly Bears'], {
    p1: { battlefield: ['Bonesplitter', 'Grizzly Bears'] },
    p2: { battlefield: ['Grizzly Bears'] },
  });
  const [mine, theirs] = [findAll(s0, 'Grizzly Bears', 'battlefield').find((b) => s0.objects[b]!.controller === 'p1')!, findAll(s0, 'Grizzly Bears', 'battlefield').find((b) => s0.objects[b]!.controller === 'p2')!];
  const bonesplitter = find(s0, 'Bonesplitter', 'battlefield');
  let pacifism = '';
  const s = tweak(s0, (t) => {
    // an Aura put straight onto the battlefield, already attached (the state-based check for an unattached Aura does not run here)
    pacifism = put(t, 'p1', 'battlefield', 'Pacifism');
    t.objects[pacifism]!.attachedTo = theirs;
    t.objects[bonesplitter]!.attachedTo = mine;
  });
  return { s, mine, theirs, pacifism, bonesplitter };
}
const texts = (v: ReturnType<typeof viewFor>, id: string) => attachmentLines(v, v.objects[id]!).map((l) => l.text);

describe('CR 301.5, 303.4: the zoom names what is attached to what, and whose it is', () => {
  it('for the Aura and Equipment controller', () => {
    const { s, mine, theirs, pacifism, bonesplitter } = board();
    const v = viewFor(s, 'p1');
    expect(texts(v, pacifism)).toEqual(["Enchanting Grizzly Bears (Bob's)"]);
    expect(texts(v, theirs)).toEqual(['Enchanted by Pacifism (yours)']);
    expect(texts(v, bonesplitter)).toEqual(['Equipping Grizzly Bears (yours)']);
    expect(texts(v, mine)).toEqual(['Equipped with Bonesplitter (yours)']);
  });
  it('for the other player', () => {
    const { s, theirs, pacifism } = board();
    const v = viewFor(s, 'p2');
    expect(texts(v, pacifism)).toEqual(['Enchanting Grizzly Bears (yours)']);
    expect(texts(v, theirs)).toEqual(["Enchanted by Pacifism (Alice's)"]);
  });
  it('a permanent with nothing attached has no line', () => {
    const s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } });
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Grizzly Bears', 'battlefield'))).toEqual([]);
  });
});
