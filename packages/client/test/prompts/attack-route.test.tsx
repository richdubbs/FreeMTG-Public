/** The way from the first main phase to combat, and what the attackers question says about the creatures it does not offer and about what comes next. */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { click, declareAttackers, declareBlockers, find, renderPrompt, scenario, toDeclareAttackers, toDeclareBlockers } from './harness';

const text = (cls: string): string | null => document.querySelector(`.${cls}`)?.textContent ?? null;

describe('getting to combat', () => {
  it('CR 117.4, 508.1: in the own first main phase with a creature that can attack, Pass priority is shown without the verbose attack route paragraph', () => {
    renderPrompt(scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } }));
    expect(screen.getByRole('button', { name: 'Pass priority' })).toBeTruthy();
    expect(text('prompt-attack-route')).toBeNull();
  });

  it('CR 302.6, 702.3b: no route line when no creature could attack (summoning sick, defender)', () => {
    renderPrompt(scenario(['Grizzly Bears', 'Wall of Stone'], { p1: { battlefield: [{ name: 'Grizzly Bears', since: 99 }, 'Wall of Stone'] } }));
    expect(text('prompt-attack-route')).toBeNull();
  });

  it('CR 508.1a: the attackers question lists the creatures that cannot attack with a short reason, and says what happens after the attack', async () => {
    const s = toDeclareAttackers(scenario(['Grizzly Bears', 'Wall of Stone'], { p1: { battlefield: ['Grizzly Bears', { name: 'Grizzly Bears', since: 99 }, 'Wall of Stone', 'Wall of Stone'] } }));
    const { conn } = renderPrompt(s);
    expect(text('prompt-cant-attack')).toBe("Can't attack now: Grizzly Bears (summoning sick), Wall of Stone ×2 (defender). Click one on the table to see why.");
    expect(text('prompt-attack-next')).toMatch(/^Click the creatures that attack, on the table or here \(click one again to take it back\), then press Attack\. Bob then chooses blockers, and combat damage is dealt\. No attacks skips combat this turn\.$/);
    await click('No attacks');
    expect(conn.lastAnswer()).toEqual({ kind: 'declareAttackers', attacks: [] });
  });

  it('no "can\'t attack" line when every creature can attack', () => {
    renderPrompt(toDeclareAttackers(scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } })));
    expect(text('prompt-cant-attack')).toBeNull();
    expect(text('prompt-attack-next')).not.toBeNull();
  });

  it('CR 509.1h: on your own turn after the blockers are declared, the prompt names which attackers were blocked and by what', () => {
    let s = scenario(['Grizzly Bears', 'Wall of Stone'], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Wall of Stone'] } });
    s = toDeclareAttackers(s);
    const bears = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
    s = declareAttackers(s, bears.map((b) => [b] as [string]));
    s = toDeclareBlockers(s);
    s = declareBlockers(s, [[find(s, 'Wall of Stone', 'battlefield', 'p2'), bears[0]!]]);
    expect(s.pending?.kind).toBe('priority');
    expect(s.pending?.player).toBe('p1');
    renderPrompt(s);
    expect(text('prompt-own-attack')).toBe('Your attack: Grizzly Bears (attacking Bob, blocked by Wall of Stone); 2 Grizzly Bears (attacking Bob, not blocked).');
    expect(text('prompt-attack-route')).toBeNull();
  });
});
