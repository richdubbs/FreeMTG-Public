/**
 * "You may move a +1/+1 counter from ~ onto that creature" (graft, CR 702.58a) and The Ozolith's "you may move all counters from ~ onto target creature":
 * the question names the creature the counters would go onto. A move under Hardened Scales (CR 122.5, 614.1a) logs how many left the source and how many
 * were put on the creature.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard } from '../../src/index';
import { act, answer, castAuto, find, scenario } from '../m3/scenario';

const card = (o: Partial<OracleCard>) => compileCard({ layout: 'normal', colors: [], ...o } as OracleCard);
const INITIATE = card({ name: 'Simic Initiate', mana_cost: '{G}', type_line: 'Creature — Human Mutant', power: '0', toughness: '0', oracle_text: 'Graft 1 (This creature enters with a +1/+1 counter on it. Whenever another creature enters, you may move a +1/+1 counter from this creature onto it.)' });
const SCALES = card({ name: 'Hardened Scales', mana_cost: '{G}', type_line: 'Enchantment', oracle_text: 'If one or more +1/+1 counters would be put on a creature you control, that many plus one +1/+1 counters are put on it instead.' });
const OZOLITH = card({ name: 'The Ozolith', mana_cost: '{1}', type_line: 'Legendary Artifact', oracle_text: 'Whenever a creature you control leaves the battlefield, if it had counters on it, put those counters on The Ozolith.\nAt the beginning of combat on your turn, if The Ozolith has counters on it, you may move all counters from The Ozolith onto target creature.' });

describe('moving counters: the question and the log', () => {
  it('graft under Hardened Scales: the question names the creature; the log says 1 moved, 2 put', () => {
    let s: GameState = scenario(['Forest', 'Grizzly Bears'], { defs: [INITIATE, SCALES], p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest', 'Hardened Scales', { name: 'Simic Initiate', counters: { '+1/+1': 2 } }] } });
    s = castAuto(s, 'Grizzly Bears');
    for (let i = 0; i < 20 && s.pending?.kind !== 'yesNo'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    const q: any = viewFor(s, 'p1').pending;
    expect(q.prompt).toMatch(/onto that creature\. \(onto: Grizzly Bears\) Do you\?/);
    const before = s.log.length;
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(s.log.slice(before).map((l) => l.text)).toContain('1 +1/+1 counter moved from Simic Initiate onto Grizzly Bears: 2 are put on it.');
    expect(s.objects[find(s, 'Simic Initiate', 'battlefield')]!.counters['+1/+1']).toBe(1);
    expect(s.objects[find(s, 'Grizzly Bears', 'battlefield')]!.counters['+1/+1']).toBe(2);
  });
  it("The Ozolith: the question names the target creature", () => {
    let s: GameState = scenario(['Grizzly Bears'], { defs: [OZOLITH], p1: { battlefield: [{ name: 'The Ozolith', counters: { '-1/-1': 2 } }] }, p2: { battlefield: ['Grizzly Bears'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    for (let i = 0; i < 30 && s.pending?.kind !== 'yesNo'; i++) {
      const d = s.pending!;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] });
      else s = act(s, { type: 'pass', player: d.player });
    }
    const q: any = viewFor(s, 'p1').pending;
    expect(q.prompt).toMatch(/onto target creature\. \(onto: Grizzly Bears\) Do you\?/);
  });
});
