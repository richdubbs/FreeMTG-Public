/**
 * Log noise, part 3: lines said again and again become one line.
 *  - CR 603.2, 603.3b: copies of one trigger at once are one "triggers N times" line; with nothing to choose and one controller, their stack lines join it
 *    ("Alice's Soul Warden triggers 3 times: ..."); identical stack lines (each copy targeting Bob) are one line ending "(3 times)"; copies of two
 *    players keep a stack line each.
 *  - CR 608.2, 119.3: the same ability resolving again right after itself, changing only life totals, joins the line before
 *    ("Bob loses 3 life (Blood Artist, 3 times). Life: 17.").
 *  - CR 510.2, 120.3a: combat damage from several attackers to one player is one line with each attacker's damage and the life total after it.
 *  - CR 608.2: a spell whose effect line names it is not also said to resolve; an effect of one line that doesn't name it is said in the resolves line
 *    ("Doom Blade resolves: Grizzly Bears is destroyed."), its private text too.
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState } from '../../src/index';
import { viewFor } from '../../src/index';
import { answer, castAuto, find, pass, passBoth, scenario } from '../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../m4/helpers';

const texts = (s: GameState, from = 0): string[] => s.log.slice(from).map((e) => e.text);

/** Answer order and target questions (every target Bob) and pass until the stack is empty. */
function settle(s: GameState): GameState {
  for (let i = 0; i < 40 && s.pending && !s.result; i++) {
    const p = s.pending;
    if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
    else if (p.kind === 'priority' && s.zones.stack.length > 0) s = passBoth(s);
    else break;
  }
  return s;
}

describe('log noise 3', () => {
  it('three Soul Wardens see one creature enter: one trigger line, no stack lines, a life line each', () => {
    let s = scenario(['Soul Warden', 'Grizzly Bears', 'Forest'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Soul Warden', 'Soul Warden', 'Soul Warden', 'Forest', 'Forest'] } });
    const from = s.log.length;
    s = settle(passBoth(castAuto(s, 'Grizzly Bears')));
    const line = s.log.slice(from).find((e) => /Soul Warden triggers/.test(e.text))!;
    expect(line.text).toBe("Alice's Soul Warden triggers 3 times: Whenever another creature enters, you gain 1 life.");
    expect(line.level).toBe('action');
    expect(texts(s, from).filter((t) => /Soul Warden triggers/.test(t))).toHaveLength(1);
    expect(texts(s, from).filter((t) => /triggered ability on the stack/.test(t))).toEqual([]);
    // three resolutions with nothing but passes between: one life line saying how many times
    expect(texts(s, from)).toContain('Alice gains 3 life (Soul Warden, 3 times). Life: 23.');
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(23);
  });

  it('two players\' Soul Wardens: one trigger line, then each player\'s own stack line', () => {
    let s = scenario(['Soul Warden', 'Grizzly Bears', 'Forest'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Soul Warden', 'Forest', 'Forest'] }, p2: { battlefield: ['Soul Warden'] } });
    const from = s.log.length;
    s = settle(passBoth(castAuto(s, 'Grizzly Bears')));
    expect(texts(s, from)).toContain('Soul Warden triggers 2 times: Whenever another creature enters, you gain 1 life.');
    expect(texts(s, from)).toContain("Alice puts Soul Warden's triggered ability on the stack.");
    expect(texts(s, from)).toContain("Bob puts Soul Warden's triggered ability on the stack.");
    expect(texts(s, from)).toContain('Alice gains 1 life (Soul Warden). Life: 21.');
    expect(texts(s, from)).toContain('Bob gains 1 life (Soul Warden). Life: 21.');
  });

  it('two Hellrider triggers, one for another attacker: a stack line for each, so none reads as a third', () => {
    let s = scenario(['Hellrider', 'Grizzly Bears'], { p1: { battlefield: ['Hellrider', 'Grizzly Bears'] } });
    for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    const from = s.log.length;
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Hellrider', 'battlefield', 'p1'), defender: 'p2' }, { attacker: find(s, 'Grizzly Bears', 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
    for (let i = 0; i < 8 && s.pending?.kind !== 'priority'; i++) s = answer(s, { kind: s.pending!.kind, auto: true } as DecisionAnswer);
    expect(texts(s, from).filter((t) => /Hellrider triggers/.test(t))).toEqual(['Hellrider triggers 2 times: Whenever a creature you control attacks, Hellrider deals 1 damage to the player or planeswalker it\'s attacking.']);
    expect(texts(s, from).filter((t) => /Hellrider's triggered ability on the stack/.test(t))).toHaveLength(2);
  });

  it('Blood Artist sees three creatures die: one trigger line, one stack line, one line per life total', () => {
    let s = scenario(['Blood Artist', 'Grizzly Bears', 'Wrath of God', 'Plains'], {
      p1: { hand: ['Wrath of God'], battlefield: ['Blood Artist', 'Grizzly Bears', 'Plains', 'Plains', 'Plains', 'Plains'] },
      p2: { battlefield: ['Grizzly Bears'] },
    });
    const from = s.log.length;
    s = settle(passBoth(castAuto(s, 'Wrath of God')));
    expect(texts(s, from)).toContain('Blood Artist triggers 3 times: Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.');
    expect(texts(s, from)).toContain("Alice puts Blood Artist's triggered ability on the stack targeting Bob (3 times).");
    expect(texts(s, from)).toContain('Bob loses 3 life (Blood Artist, 3 times). Life: 17.');
    expect(texts(s, from)).toContain('Alice gains 3 life (Blood Artist, 3 times). Life: 23.');
    expect(texts(s, from).filter((t) => /life \(Blood Artist/.test(t))).toHaveLength(2);
    expect(s.players.map((p) => p.life)).toEqual([23, 17]);
  });

  it('combat damage from several attackers to one player: separate damage and life-loss lines per attacker', () => {
    const s0 = scenario(['Grizzly Bears', 'Craw Wurm'], { p1: { battlefield: ['Grizzly Bears', 'Craw Wurm'] } });
    let s = toDeclareAttackers(s0);
    s = declareAttackers(s, [[find(s, 'Grizzly Bears', 'battlefield', 'p1')], [find(s, 'Craw Wurm', 'battlefield', 'p1')]]);
    const from = s.log.length;
    for (let i = 0; i < 8 && !s.log.slice(from).some((e) => /combat damage/.test(e.text)); i++) s = passBoth(s);
    expect(texts(s, from)).toEqual(
      expect.arrayContaining([
        'Bob loses 2 life (damage from Grizzly Bears). Life: 18.',
        'Grizzly Bears deals 2 combat damage to Bob.',
        'Bob loses 6 life (damage from Craw Wurm). Life: 12.',
        'Craw Wurm deals 6 combat damage to Bob.',
      ]),
    );
  });

  it('spells: no resolves line when the effect names the spell; one line when the effect is one line', () => {
    let s = scenario(['Doom Blade', 'Think Twice', 'Lightning Bolt', 'Grizzly Bears', 'Swamp', 'Island', 'Mountain'], {
      p1: { hand: ['Doom Blade', 'Think Twice', 'Lightning Bolt'], battlefield: ['Swamp', 'Swamp', 'Island', 'Island', 'Island', 'Mountain'], library: ['Island', 'Island'] },
      p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] },
    });
    const from = s.log.length;
    const [b1, b2] = s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Grizzly Bears');
    const at = (id: string): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id }] } as DecisionAnswer);
    s = passBoth(castAuto(s, 'Doom Blade', { answers: [at(b1!)] }));
    s = passBoth(castAuto(s, 'Think Twice'));
    s = passBoth(castAuto(s, 'Lightning Bolt', { answers: [at(b2!)] }));
    expect(texts(s, from)).toContain('Doom Blade resolves: Grizzly Bears (#1) is destroyed.');
    expect(texts(s, from)).not.toContain('Doom Blade resolves.');
    expect(texts(s, from)).toContain('Think Twice resolves: Alice draws a card.');
    const own = viewFor(s, 'p1').log.map((e) => e.text);
    expect(own).toContain('Think Twice resolves: Alice draws Island.'); // the drawer still sees the card
    expect(viewFor(s, 'p2').log.map((e) => e.text)).not.toContain('Think Twice resolves: Alice draws Island.');
    expect(texts(s, from).some((t) => /^Lightning Bolt deals 3 damage to /.test(t))).toBe(true);
    expect(texts(s, from)).not.toContain('Lightning Bolt resolves.');
  });
});
