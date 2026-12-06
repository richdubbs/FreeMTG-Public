/**
 * In a multiplayer game creatures of the same name fight each other: the block line and the combat damage lines say whose each one is
 * ("Grizzly Bears (Carol's) blocks Grizzly Bears (Alice's)."), and say nothing extra when the names differ (CR 509.1, 510.1).
 */
import { describe, expect, it } from 'vitest';
import { answer, find, mpScenario, pass, passUntil } from './helpers';

describe('combat log lines name the controller of same-named creatures', () => {
  it('a block and the damage between two Grizzly Bears of two players say whose each one is', () => {
    let s = mpScenario({ cards: ['Grizzly Bears'], zones: { p1: { battlefield: ['Grizzly Bears'] }, p3: { battlefield: ['Grizzly Bears'] } } });
    s = passUntil(s, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
    const alices = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: alices, defender: 'p3' }] });
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'the block');
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: find(s, 'Grizzly Bears', 'battlefield', 'p3'), attacker: alices }] });
    for (let i = 0; i < 12 && !s.log.some((l) => /combat damage to/.test(l.text)); i++) s = s.pending?.kind === 'priority' ? pass(s) : s;
    const text = s.log.map((l) => l.text);
    expect(text).toContain("Carol blocks: Grizzly Bears (Carol's) blocks Grizzly Bears (Alice's).");
    expect(text).toContain("Grizzly Bears (Alice's) deals 2 combat damage to Grizzly Bears (Carol's).");
    expect(text).toContain("Grizzly Bears (Carol's) deals 2 combat damage to Grizzly Bears (Alice's).");
  });

  it('different names: the lines are as before', () => {
    let s = mpScenario({ cards: ['Grizzly Bears', 'Hill Giant'], zones: { p1: { battlefield: ['Grizzly Bears'] }, p3: { battlefield: ['Hill Giant'] } } });
    s = passUntil(s, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bears, defender: 'p3' }] });
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'the block');
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: find(s, 'Hill Giant', 'battlefield', 'p3'), attacker: bears }] });
    for (let i = 0; i < 12 && !s.log.some((l) => /combat damage to/.test(l.text)); i++) s = s.pending?.kind === 'priority' ? pass(s) : s;
    const text = s.log.map((l) => l.text);
    expect(text).toContain('Carol blocks: Hill Giant blocks Grizzly Bears.');
    expect(text).toContain('Grizzly Bears deals 2 combat damage to Hill Giant.');
  });
});
