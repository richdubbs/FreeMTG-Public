/**
 * CR 115.1, 702.11b: the target prompt lists the permanents that fit the target's words but can't be chosen, with the reason (Gladecover Scout: hexproof).
 * CR 702.21a: a ward trigger names its cost, and the outcome is logged. Real card wordings: Shock, Gladecover Scout, Waterfall Aerialist.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, ChooseTargetsDecision, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; keywords?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: o.keywords ?? [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const SHOCK = card('Shock', 'Instant', 'Shock deals 2 damage to any target.', { cost: '{0}' });
const SCOUT = card('Gladecover Scout', 'Creature — Elf Scout', 'Hexproof', { pt: ['1', '1'], cost: '{G}', keywords: ['Hexproof'] });
const AERIALIST = card('Waterfall Aerialist', 'Creature — Djinn Wizard', 'Flying\nWard {2}', { pt: ['3', '1'], cost: '{3}{U}', keywords: ['Flying', 'Ward'] });
const BEARS = card('Grizzly Bears', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{1}{G}' });
const DEFS = [SHOCK, SCOUT, AERIALIST, BEARS];

describe('target prompts say why a permanent is not offered', () => {
  it('Shock: Gladecover Scout is listed as not choosable because it has hexproof', () => {
    let s: GameState = scenario([], { p1: { hand: ['Shock'] }, p2: { battlefield: ['Gladecover Scout', 'Grizzly Bears'] }, defs: DEFS });
    const scout = find(s, 'Gladecover Scout', 'battlefield', 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Shock', 'hand', 'p1') });
    const d = s.pending as ChooseTargetsDecision;
    expect(d.kind).toBe('chooseTargets');
    expect(d.objects).not.toContain(scout);
    expect(d.untargetable).toEqual([{ id: scout, why: 'it has hexproof' }]);
  });

  it('Shock at Waterfall Aerialist: the ward trigger names its cost', () => {
    let s: GameState = scenario(['Mountain'], { p1: { hand: ['Shock'], battlefield: ['Mountain', 'Mountain'] }, p2: { battlefield: ['Waterfall Aerialist'] }, defs: DEFS });
    const aerialist = find(s, 'Waterfall Aerialist', 'battlefield', 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Shock', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: aerialist }] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 4 && s.pending?.kind === 'priority'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.prompt).toMatch(/^Waterfall Aerialist: pay \{2\}\? If you don't, Shock is countered\./);
    s = answer(s, { kind: 'yesNo', yes: false } as never);
    expect(s.log.some((l) => l.text === 'Shock is countered.')).toBe(true);
  });
});
