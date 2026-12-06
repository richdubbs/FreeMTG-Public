/**
 * Bug R-2b: a spell cast while an effect resolves whose total cost can't be paid with any targets it may choose is not cast: the casting is reversed, the card
 * stays where it was, and the resolution goes on (CR 601.2, 601.2f-h, 608.2g; the reversal of an illegal cast).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../src/index';
import { advanceTo, answer, find, pass, scenario } from '../m3/scenario';

const KILL = compileCard({ name: 'Test Kill', layout: 'normal', mana_cost: '{1}{B}', type_line: 'Instant', oracle_text: 'Destroy target creature.', colors: ['B'] } as OracleCard);

describe('R-2b: a free cast with no payable set of targets', () => {
  it('is not cast; the card stays in hand and the game goes on', () => {
    // Kopala, Warden of Waves: "Spells your opponents cast that target a Merfolk you control cost {2} more to cast." Kopala is the only creature, p1 has no mana.
    let s = scenario(['Wild Evocation', 'Kopala, Warden of Waves'], { defs: [KILL], p1: { battlefield: ['Wild Evocation'], hand: ['Test Kill'] }, p2: { battlefield: ['Kopala, Warden of Waves'] } });
    s = advanceTo(s, 3, 'upkeep');
    for (let i = 0; i < 10 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Kopala, Warden of Waves', 'battlefield', 'p2') }] });
    expect(s.pending?.kind).not.toBe('payCost');
    expect(s.zones.stack.length).toBe(0);
    expect(find(s, 'Test Kill', 'hand', 'p1')).toBeDefined();
    expect(find(s, 'Kopala, Warden of Waves', 'battlefield', 'p2')).toBeDefined();
    expect(s.log.some((e) => /can't cast Test Kill/.test(e.text))).toBe(true);
    const t = pass(s); // the game goes on
    expect(t.pending).not.toBeNull();
  });
});

const HUDDLE = compileCard({ name: 'Test Huddle', layout: 'normal', mana_cost: '{2}{U}', type_line: 'Sorcery', oracle_text: 'Assist\nDraw a card.', colors: ['U'] } as OracleCard);

describe('R-2b: a free cast whose cost is paid with assist', () => {
  it('is cast (the check counts the help before it is given)', () => {
    // Thalia, Guardian of Thraben: noncreature spells cost {1} more; p1 has no mana, Bob pays the {1} with assist
    let s = scenario(['Wild Evocation', 'Thalia, Guardian of Thraben', 'Island'], { defs: [HUDDLE], p1: { battlefield: ['Wild Evocation'], hand: ['Test Huddle'], library: Array(10).fill('Island') }, p2: { battlefield: ['Thalia, Guardian of Thraben', 'Island'] } });
    s = advanceTo(s, 3, 'upkeep');
    for (let i = 0; i < 30 && s.zones.stack.length > 0 || (i < 30 && s.pending?.kind !== 'priority'); i++) {
      const d = s.pending as { kind: string; options?: { id: string }[]; player: string } | null;
      if (!d) break;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseOption' || d.kind === 'choosePlayer') s = answer(s, (d.kind === 'chooseOption' ? { kind: 'chooseOption', ids: [d.options!.find((o) => /p2|Bob/.test(o.id + JSON.stringify(o)))?.id ?? d.options![0]!.id] } : { kind: 'choosePlayer', player: 'p2' }) as never);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true } as never);
      else if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 1 } as never);
      else break;
    }
    expect(s.log.some((e) => /can't cast Test Huddle/.test(e.text))).toBe(false);
    expect(s.zones.hand.p1!.some((id) => s.objects[id]!.defId === 'Test Huddle')).toBe(false);
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === 'Test Huddle')).toBe(true); // cast and resolved
  });
});
