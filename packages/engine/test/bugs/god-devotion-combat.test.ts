/**
 * Nylea, Keen-Eyed (CR 700.5, 613.1d, 506.4): "As long as your devotion to green is less than five, Nylea isn't a creature." A god that attacks and then loses
 * its devotion stops being a creature and is removed from combat; it deals no combat damage. "Creature spells you cast cost {1} less" is named as changing a cost
 * only when it took mana off (CR 601.2f, 118.7a): {G}{G}{G} has no generic mana to reduce.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, getChars } from '../../src/index';
import { answer, castAuto, find, life, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const NYLEA = card('Nylea, Keen-Eyed', 'Legendary Enchantment Creature — God', "Indestructible\nAs long as your devotion to green is less than five, Nylea isn't a creature.\nCreature spells you cast cost {1} less to cast.\n{2}{G}: Reveal the top card of your library. If it's a creature card, put it into your hand. Otherwise, you may put it into your graveyard.", { pt: ['5', '6'], cost: '{3}{G}' });
const ELK = card('Test Elk', 'Creature — Elk', '', { pt: ['1', '1'], cost: '{G}{G}{G}{G}' });
const KILL = card('Test Kill', 'Instant', 'Destroy target creature.');
const BALOTH = card('Test Baloth', 'Creature — Beast', '', { pt: ['4', '5'], cost: '{G}{G}{G}' });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{1}{G}' });

describe('Nylea, Keen-Eyed: a god that loses its devotion while attacking', () => {
  it('CR 506.4: it is removed from combat and deals no damage', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Nylea, Keen-Eyed', 'Test Elk'], hand: ['Test Kill'] }, defs: [NYLEA, ELK, KILL] });
    const nylea = find(s, 'Nylea, Keen-Eyed', 'battlefield');
    expect(getChars(s, nylea)!.types).toContain('Creature');
    for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: nylea, defender: 'p2' }] } as DecisionAnswer);
    for (let i = 0; i < 10 && !(s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) s = pass(s);
    expect((s.combat?.attackers ?? []).map((a) => a.id)).toContain(nylea);
    s = castAuto(s, 'Test Kill');
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Elk', 'battlefield') }] } as DecisionAnswer);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(getChars(s, nylea)!.types).not.toContain('Creature');
    expect((s.combat?.attackers ?? []).map((a) => a.id)).not.toContain(nylea);
    for (let i = 0; i < 30 && s.turn.step !== 'main2'; i++) s = pass(s);
    expect(life(s, 'p2')).toBe(20);
  });

  it('CR 601.2f, 118.7a: the cost reduction is named only when it took mana off', () => {
    const cast = (name: string): GameState => {
      let s: GameState = scenario(['Forest'], { p1: { battlefield: ['Nylea, Keen-Eyed', 'Forest', 'Forest', 'Forest'], hand: [name] }, defs: [NYLEA, BALOTH, BEAR] });
      for (let i = 0; i < 20 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) s = pass(s);
      return castAuto(s, name);
    };
    const changed = (s: GameState, name: string): boolean => s.log.some((l) => l.text.startsWith(`The total cost of ${name} is changed by Nylea`));
    const baloth = cast('Test Baloth');
    expect(changed(baloth, 'Test Baloth')).toBe(false);
    expect(baloth.log.some((l) => /pays \{G\}\{G\}\{G\}/.test(l.text))).toBe(true);
    const bear = cast('Test Bear');
    expect(changed(bear, 'Test Bear')).toBe(true);
    expect(bear.log.some((l) => /pays \{G\} by tapping Forest\./.test(l.text))).toBe(true);
  });
});
