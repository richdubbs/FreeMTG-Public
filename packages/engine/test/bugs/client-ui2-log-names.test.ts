/**
 * Log lines name a permanent by its characteristics (a copy by what it copies, CR 707.2, 201.2), and a "triggers:" line keeps a quoted ability's own
 * self-reference for the object that has that ability (the token a trigger creates), not the trigger's source.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../src';
import { advanceTo, answer, castAuto, find, passBoth, scenario } from '../m3/scenario';
import { resolveAll, target } from '../m5/cr-examples/helpers';

describe('log names of a copy', () => {
  it('a Clone that copies Grizzly Bears is destroyed as Grizzly Bears', () => {
    let s = scenario(['Clone', 'Grizzly Bears', 'Island', 'Mountain', 'Lightning Bolt'], {
      p1: { battlefield: ['Grizzly Bears', 'Island', 'Island', 'Island', 'Island', 'Mountain'], hand: ['Clone', 'Lightning Bolt'] },
    });
    s = passBoth(castAuto(s, 'Clone'));
    while (s.pending && s.pending.kind !== 'priority') {
      if (s.pending.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Grizzly Bears', 'battlefield')] });
      else s = answer(s, { kind: 'yesNo', yes: true });
    }
    const clone = find(s, 'Clone', 'battlefield');
    s = resolveAll(castAuto(s, 'Lightning Bolt', { answers: [target(clone)] }));
    const lines = s.log.map((l) => l.text);
    expect(lines.some((t) => /^Grizzly Bears \(copy\) is destroyed \(lethal damage from Lightning Bolt\)|^Grizzly Bears \(copy\) is put into its owner's graveyard/.test(t))).toBe(true);
    expect(lines.some((t) => /^Clone is (destroyed|put into)/.test(t))).toBe(false);
  });
});

const PAWN = {
  name: 'Pawn of Ulamog', layout: 'normal', mana_cost: '{1}{B}{B}', type_line: 'Creature — Vampire Shaman', power: '2', toughness: '2', cmc: 3, colors: ['B'],
  oracle_text: 'Whenever this creature or another nontoken creature you control dies, you may create a 0/1 colorless Eldrazi Spawn creature token. It has "Sacrifice this token: Add {C}."',
} as unknown as OracleCard;

describe('a "triggers:" line with a quoted ability', () => {
  it('keeps the token\'s "this token"', () => {
    let s = scenario(['Grizzly Bears', 'Murder', 'Swamp'], {
      defs: [compileCard(PAWN)],
      p1: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Pawn of Ulamog', 'Grizzly Bears'] },
    });
    s = castAuto(s, 'Murder', { answers: [target(find(s, 'Grizzly Bears', 'battlefield'))] });
    s = resolveAll(s, [{ kind: 'yesNo', yes: true }]);
    const line = s.log.map((l) => l.text).find((t) => /^(?:\w+'s )?Pawn of Ulamog triggers/.test(t));
    expect(line).toContain('Whenever Pawn of Ulamog or another nontoken creature you control dies');
    expect(line).toContain('It has "Sacrifice this token: Add {C}."');
  });
});

const TORCH = {
  name: 'Sunfire Torch', layout: 'normal', mana_cost: '{R}', type_line: 'Artifact — Equipment', cmc: 1, colors: ['R'],
  oracle_text: 'Equipped creature gets +1/+0 and has "Whenever this creature attacks, you may sacrifice Sunfire Torch. When you do, this creature deals 2 damage to any target."\nEquip {2}',
} as unknown as OracleCard;

describe('a "triggers:" line of an ability another object grants', () => {
  it('names the Equipment where the text names the Equipment', () => {
    let s = scenario(['Grizzly Bears', 'Mountain'], { defs: [compileCard(TORCH)], p1: { battlefield: ['Grizzly Bears', 'Sunfire Torch', 'Mountain'] } });
    s = structuredClone(s);
    s.objects[find(s, 'Sunfire Torch', 'battlefield')]!.attachedTo = find(s, 'Grizzly Bears', 'battlefield');
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s = advanceTo(s, 1, 'declareAttackers');
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bears, defender: 'p2' }] });
    const line = s.log.map((l) => l.text).find((t) => /^(?:\w+'s )?Grizzly Bears triggers/.test(t));
    // the granted text keeps its own "this creature"; the mark for the Equipment's name is the Equipment's, not the attacking creature's
    expect(line).toBe("Alice's Grizzly Bears triggers: Whenever this creature attacks, you may sacrifice Sunfire Torch. When you do, this creature deals 2 damage to any target.");
  });
});

const FLICKERWISP = {
  name: 'Flickerwisp', layout: 'normal', mana_cost: '{1}{W}{W}', type_line: 'Creature — Elemental', power: '3', toughness: '1', cmc: 3, colors: ['W'],
  oracle_text: 'Flying\nWhen this creature enters, exile another target permanent. Return that card to the battlefield under its owner\'s control at the beginning of the next end step.',
} as unknown as OracleCard;

describe('delayed triggered abilities of one source (CR 603.3b)', () => {
  it('say which card each one returns', () => {
    let s = scenario(['Plains', 'Mountain', 'Grizzly Bears'], { defs: [compileCard(FLICKERWISP)], p1: { battlefield: ['Plains', 'Plains', 'Plains'], hand: ['Flickerwisp'] }, p2: { battlefield: ['Mountain', 'Grizzly Bears'] } });
    s = resolveAll(castAuto(s, 'Flickerwisp'), [target(find(s, 'Grizzly Bears', 'battlefield'))]);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Grizzly Bears')).toBe(false);
    s = advanceTo(s, 1, 'end');
    const texts = s.zones.stack.map((id) => s.objects[id]!.stack?.inline?.text ?? '');
    // the source, the card it is for, then what it does (CR 603.7)
    expect(texts.some((t) => t.startsWith('Delayed triggered ability of Flickerwisp (for Grizzly Bears)'))).toBe(true);
  });
});
