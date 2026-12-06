/**
 * edh-j-602: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). Each test is named after the
 * rule it checks, with its negative case. CR cites are from memory: unverified.
 *
 *   CR 603.7, 603.7c, 506.4, 120.3, 510.1  "Until end of turn, whenever a creature you control attacks and isn't blocked, you may choose to have it deal damage equal to its power to target
 *                                           creature. If you do, it assigns no combat damage this turn." (Gaze of Pain)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { answer, find, pass, scenario } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
import { cast, resolveAll } from '../../m5/cr-examples/helpers';

function mk(name: string, type: string, text: string, p?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
const TEXT = 'Until end of turn, whenever a creature you control attacks and isn\'t blocked, you may choose to have it deal damage equal to its power to target creature. If you do, it assigns no combat damage this turn.';

describe('CR 603.7, 120.3, 510.1: "Until end of turn, whenever a creature you control attacks and isn\'t blocked, you may choose to have it deal damage equal to its power to target creature. If you do, it assigns no combat damage this turn."', () => {
  const GAZE = mk('Test Gaze', 'Instant', TEXT);
  const BEAR = mk('Test Bear', 'Creature — Bear', '', ['3', '3']);
  const OX = mk('Test Ox', 'Creature — Ox', '', ['4', '4']);
  const ELF = mk('Test Elf', 'Creature — Elf', '', ['2', '2']);
  const WALL = mk('Test Wall', 'Creature — Wall', '', ['0', '9']);
  const DEFS = [GAZE, BEAR, OX, ELF, WALL];
  it('is automated', () => expect(full(GAZE)).toBe(true));

  function run(opts: { yes: boolean; attack: ('Test Bear' | 'Test Ox')[]; block?: boolean; victim?: 'Test Elf' | 'Test Wall'; cast?: boolean }): { s: GameState; asked: number } {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Gaze'], battlefield: ['Test Bear', 'Test Ox'] }, p2: { battlefield: ['Test Elf', 'Test Wall'] } });
    if (opts.cast !== false) s = resolveAll(cast(s, 'Test Gaze'));
    s = toDeclareAttackers(s);
    s = declareAttackers(s, opts.attack.map((n) => [find(s, n, 'battlefield')] as [string]));
    let asked = 0;
    for (let i = 0; i < 120 && s.turn.step !== 'main2'; i++) {
      if (s.pending?.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
      else if (s.pending?.kind === 'yesNo') { asked++; s = answer(s, { kind: 'yesNo', yes: opts.yes }); }
      else if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, opts.victim ?? 'Test Elf', 'battlefield') }] });
      else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: opts.block === true ? [{ blocker: find(s, 'Test Wall', 'battlefield'), attacker: find(s, opts.attack[0]!, 'battlefield') }] : [] });
      else s = pass(s);
    }
    return { s, asked };
  }
  const gone = (s: GameState, n: string): boolean => !s.zones.battlefield.some((x) => s.defs[s.objects[x]!.defId]!.name === n);

  it('yes: the unblocked attacker deals damage equal to its power to the target creature and then assigns no combat damage', () => {
    const { s, asked } = run({ yes: true, attack: ['Test Bear'] });
    expect(asked).toBe(1);
    expect(gone(s, 'Test Elf')).toBe(true);
    expect(life(s, 'p2')).toBe(20);
  });
  it('no (negative): nothing is dealt to the creature and the attacker deals its combat damage to the player', () => {
    const { s, asked } = run({ yes: false, attack: ['Test Bear'] });
    expect(asked).toBe(1);
    expect(gone(s, 'Test Elf')).toBe(false);
    expect(life(s, 'p2')).toBe(17);
  });
  it('blocked (negative): no trigger, the blocker takes the combat damage and the creature we would have targeted is untouched', () => {
    const { s, asked } = run({ yes: true, attack: ['Test Bear'], block: true });
    expect(asked).toBe(0);
    expect(gone(s, 'Test Elf')).toBe(false);
    expect(life(s, 'p2')).toBe(20);
  });
  it('each unblocked attacker triggers it on its own: both deal their power, and only the creatures that did lose their combat damage', () => {
    const { s, asked } = run({ yes: true, attack: ['Test Bear', 'Test Ox'], victim: 'Test Wall' });
    expect(asked).toBe(2);
    expect(gone(s, 'Test Wall')).toBe(false); // 3 + 4 damage on a 0/9 does not kill it, and neither attacker's combat damage reaches the player
    expect(life(s, 'p2')).toBe(20);
  });
  it('only the one that did it is silenced: a second attacker whose controller says no still connects', () => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Gaze'], battlefield: ['Test Bear', 'Test Ox'] }, p2: { battlefield: ['Test Wall'] } });
    s = resolveAll(cast(s, 'Test Gaze'));
    s = toDeclareAttackers(s);
    s = declareAttackers(s, [[find(s, 'Test Bear', 'battlefield')], [find(s, 'Test Ox', 'battlefield')]]);
    let n = 0;
    for (let i = 0; i < 120 && s.turn.step !== 'main2'; i++) {
      if (s.pending?.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
      else if (s.pending?.kind === 'yesNo') { n++; s = answer(s, { kind: 'yesNo', yes: n === 1 }); }
      else if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Wall', 'battlefield') }] });
      else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    expect(n).toBe(2);
    const lost = 20 - life(s, 'p2');
    expect([3, 4]).toContain(lost); // exactly one attacker (the one that said no) still deals its combat damage
  });
  it('not cast (negative): without the spell nothing is asked and the attacker hits the player', () => {
    const { s, asked } = run({ yes: true, attack: ['Test Bear'], cast: false });
    expect(asked).toBe(0);
    expect(life(s, 'p2')).toBe(17);
  });
  it('fail closed: "attacks" alone, or a different amount stay manual', () => {
    expect(full(mk('Test A', 'Instant', TEXT.replace(' and isn\'t blocked', '')))).toBe(false);
    expect(full(mk('Test B', 'Instant', TEXT.replace('its power', 'its toughness')))).toBe(false);
  });
});
