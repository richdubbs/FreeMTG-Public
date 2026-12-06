/**
 * "Its controller may search their library ..." (Assassin's Trophy) asks the controller of the destroyed permanent, who is not the spell's controller:
 * the question speaks to that player as "you" (CR 608.2d), and the card's own words follow it.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../src/index';
import { act, castAuto, scenario } from '../m3/scenario';
import { answer } from '../m4/helpers';

const TROPHY = compileCard({ layout: 'normal', name: "Assassin's Trophy", mana_cost: '{B}{G}', cmc: 2, type_line: 'Instant', colors: ['B', 'G'],
  oracle_text: 'Destroy target permanent an opponent controls. Its controller may search their library for a basic land card, put it onto the battlefield, then shuffle.' } as OracleCard);

describe("Assassin's Trophy: the question to the destroyed permanent's controller", () => {
  it('says "you may search your library", then the card words', () => {
    let s = scenario(['Plains', 'Swamp', 'Forest', 'Grizzly Bears'], { defs: [TROPHY], p1: { hand: ["Assassin's Trophy"], battlefield: ['Swamp', 'Forest'] }, p2: { battlefield: ['Grizzly Bears'], library: ['Plains', 'Plains'] } });
    const bears = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Grizzly Bears')!;
    s = castAuto(s, "Assassin's Trophy", { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] } as never] });
    for (let i = 0; i < 4 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.player).toBe('p2');
    const prompt = (s.pending as { prompt: string }).prompt;
    expect(prompt).toMatch(/^Assassin's Trophy: you may search your library for a basic land card, put it onto the battlefield, then shuffle\. Do you\?/);
    expect(prompt).toContain('(Destroy target permanent an opponent controls. Its controller may search');
  });
});

const DIGGER = compileCard({ layout: 'normal', name: 'Test Digger', mana_cost: '{1}', cmc: 1, type_line: 'Creature — Shark', power: '1', toughness: '1',
  oracle_text: 'When this creature enters, you may return a creature card from your graveyard to your hand.' } as OracleCard);

describe('the log line of a "you may" choice', () => {
  it('tells of the player as "their graveyard", not "your graveyard"', () => {
    let s = scenario(['Plains', 'Grizzly Bears'], { defs: [DIGGER], p1: { hand: ['Test Digger'], battlefield: ['Plains'], graveyard: ['Grizzly Bears'] } });
    s = castAuto(s, 'Test Digger');
    for (let i = 0; i < 8 && s.pending && s.pending.kind !== 'yesNo'; i++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.pending?.kind).toBe('yesNo');
    s = answer(s, { kind: 'yesNo', yes: true });
    const lines = s.log.map((l) => l.text).filter((t) => /chooses to/.test(t));
    expect(lines.join('\n')).toMatch(/Alice chooses to: return a creature card from their graveyard to their hand \(Test Digger\)\./);
  });
});
