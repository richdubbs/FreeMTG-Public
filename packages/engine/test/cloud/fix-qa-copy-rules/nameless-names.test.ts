/**
 * CR 708.2a, 707.2: a face-down permanent and a token copy of one have no name; the ability button and the log name them by what they are, never by an empty
 * string (": {T}: ...", "The ability of  resolves.", " deals 2 combat damage").
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, pass, putFaceDown, resolveTop, scenario, tweak } from '../../m6/face-down/support';

const TWIN = compileCard({
  name: 'Splinter Twin', layout: 'normal', mana_cost: '{2}{R}{R}', type_line: 'Enchantment — Aura', colors: ['R'],
  oracle_text: 'Enchant creature\nEnchanted creature has "{T}: Create a token that\'s a copy of this creature, except it has haste. Exile it at the beginning of the next end step."',
} as OracleCard);

describe('names of nameless objects', () => {
  it('a face-down creature with Splinter Twin: the button, the resolution and the token copy all have a name', () => {
    let s: GameState = scenario(['Grizzly Bears'], { defs: [TWIN], p1: { battlefield: [] } });
    let fd = '';
    [s, fd] = putFaceDown(s, 'p1', 'Grizzly Bears');
    s = tweak(s, (x) => {
      x.objects[fd]!.controlledSinceTurn = 0;
      const id = `o${x.counters.object++}`;
      x.objects[id] = { ...x.objects[fd]!, id, cardId: `c${x.counters.card++}`, defId: 'Splinter Twin', faceDown: false, attachedTo: fd, timestamp: x.counters.timestamp++ } as any;
      delete (x.objects[id] as any).faceDownInfo;
      x.zones.battlefield.push(id);
    });
    const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === fd);
    expect(a).toBeDefined();
    expect(a!.label.startsWith(':')).toBe(false);
    expect(a!.label).toMatch(/^Face-down permanent: \{T\}: Create a token/);
    s = act(s, a!.action);
    if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = resolveTop(s);
    const texts = s.log.map((l) => l.text);
    expect(texts.some((t) => /The ability of +resolves/.test(t))).toBe(false);
    expect(texts.some((t) => /The ability of a face-down card resolves/.test(t))).toBe(true);
    const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
    expect(token).toBeDefined();
    // the hasty token attacks, deals combat damage and is exiled at the end step: each log line names it
    for (let i = 0; i < 60 && s.zones.battlefield.includes(token); i++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: token, defender: 'p2' }] } as any);
      else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] } as any);
      else s = pass(s);
    }
    const all = s.log.map((l) => l.text);
    expect(all.some((t) => /a nameless token deals 2 combat damage/i.test(t))).toBe(true);
    expect(all.filter((t) => /^ |\(damage from \)|\w {2}\w|of {2}/.test(t))).toEqual([]);
  });
});
