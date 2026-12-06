/**
 * CR 603.7: a delayed triggered ability on the stack says what it does (its instructions read by the renderer), not only whose it is, so a player can tell
 * what they respond to (mobilize: "Sacrifice it at the beginning of the next end step").
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { answer, find, pass, scenario } from '../m3/scenario';

describe('delayed triggered abilities carry their reading', () => {
  it("Dragonback Lancer's mobilize: the delayed sacrifice reads what it does on the stack", () => {
    let s: GameState = scenario(['Dragonback Lancer', 'Mountain'], { p1: { battlefield: [{ name: 'Dragonback Lancer', since: 0 }] } });
    const lancer = find(s, 'Dragonback Lancer', 'battlefield');
    let seen: string[] = [];
    for (let i = 0; i < 300 && s.turn.number < 2 && !s.result; i++) {
      for (const id of s.zones.stack) {
        const t = s.objects[id]!.stack?.inline?.text;
        if (t && t.startsWith('Delayed') && !seen.includes(t)) seen = [...seen, t];
      }
      const d = s.pending as any;
      if (d === null) break;
      if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: lancer, defender: 'p2' }] });
      else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else s = pass(s);
    }
    expect(seen.length, 'a delayed trigger went on the stack').toBeGreaterThan(0);
    expect(seen[0]).toMatch(/^Delayed triggered ability of Dragonback Lancer( \(for [^)]*\))?: /);
    expect(seen[0]!.toLowerCase()).toContain('sacrifice');
  });
});
