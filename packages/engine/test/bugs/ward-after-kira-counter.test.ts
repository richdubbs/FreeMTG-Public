/**
 * CR 118.12a, 701.6a, 603.3b: Shock at a ward {2} creature that also has Kira, Great Glass-Spinner's "counter the first spell or ability that targets it each
 * turn". When its controller puts the ward trigger on the stack first, Kira's trigger resolves first and counters Shock; the ward trigger then has nothing to
 * counter, so Shock's caster is not asked to pay {2}. In the other order the ward question is asked as usual.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

const card = (name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; keywords?: string[]; colors?: string[] } = {}): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: o.keywords ?? [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
const DEFS = [
  card('Shock', 'Instant', 'Shock deals 2 damage to any target.', { cost: '{R}', colors: ['R'] }),
  card('Waterfall Aerialist', 'Creature — Djinn Wizard', 'Flying\nWard {2}', { pt: ['3', '1'], cost: '{3}{U}', keywords: ['Flying', 'Ward'] }),
  card('Kira, Great Glass-Spinner', 'Legendary Creature — Spirit', 'Flying\nCreatures you control have "Whenever this creature becomes the target of a spell or ability for the first time each turn, counter that spell or ability."', { pt: ['2', '2'], cost: '{1}{U}{U}', keywords: ['Flying'] }),
];

/** Shock at the Aerialist; Bob orders his two triggers (`kiraFirst`: Kira's on top, so it resolves first); then everything resolves. Returns the questions asked. */
function play(kiraFirst: boolean): { s: GameState; asked: string[] } {
  let s: GameState = scenario(['Mountain', 'Island'], { p1: { hand: ['Shock'], battlefield: ['Mountain', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Kira, Great Glass-Spinner', 'Waterfall Aerialist'] }, defs: DEFS });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Shock', 'hand', 'p1') });
  s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Waterfall Aerialist', 'battlefield', 'p2') }] });
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  const asked: string[] = [];
  for (let i = 0; i < 20 && s.pending; i++) {
    const d = s.pending as { kind: string; prompt?: string; items?: { id: string; label: string }[] };
    if (d.kind === 'order') {
      const ids = d.items!.map((x) => x.id);
      const ward = d.items!.find((x) => /unless that player pays/.test(x.label))!.id;
      const order = kiraFirst ? [ward, ...ids.filter((x) => x !== ward)] : [...ids.filter((x) => x !== ward), ward];
      s = answer(s, { kind: 'order', ids: order });
    } else if (d.kind === 'yesNo') {
      asked.push(d.prompt ?? '');
      s = answer(s, { kind: 'yesNo', yes: true } as never);
    } else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return { s, asked };
}

describe('ward after the spell was already countered', () => {
  it("Kira's trigger counters Shock first: no ward question, no mana spent, the log says why", () => {
    const { s, asked } = play(true);
    expect(asked).toEqual([]);
    const log = s.log.map((l) => l.text);
    expect(log).toContain('The ability of Waterfall Aerialist resolves: Shock is countered.');
    expect(log).toContain("Shock is no longer on the stack: Alice isn't asked to pay {2} for Waterfall Aerialist.");
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.objects[id]!.tapped).length).toBe(1);
  });
  it('ward resolves first: the question is asked as before and paying leaves Shock for Kira to counter', () => {
    const { s, asked } = play(false);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatch(/^Waterfall Aerialist: pay \{2\}\? If you don't, Shock is countered\./);
    expect(s.log.map((l) => l.text)).toContain('The ability of Waterfall Aerialist resolves: Shock is countered.');
  });
});
