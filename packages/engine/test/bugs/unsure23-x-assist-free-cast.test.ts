/**
 * The X a target filter is judged with when the spell is listed is the X castSpell offers (the caster's own mana, CR 702.132a assist pays later), and a
 * choice of the card cast for free names what it is for (CR 601.2, 118.9).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard } from '../../src/index';
import { act, advanceTo, answer, find, labels, passBoth, scenario } from '../m5/helpers';
import { castCard, drive, playerTarget } from '../m5/announce/support';

const gangUp = (swamps: number, forests: number): GameState => scenario(['Swamp', 'Forest', 'Gang Up', 'Goblin Guide'], {
  p1: { hand: ['Gang Up'], battlefield: Array(swamps).fill('Swamp') as string[] },
  p2: { battlefield: ['Goblin Guide', ...(Array(forests).fill('Forest') as string[])] },
});

describe('Gang Up (assist, "target creature with power X or less")', () => {
  it('is not listed when only an assist helper could pay the X its only target needs', () => {
    expect(labels(gangUp(1, 3), 'p1').some((l) => l.includes('Gang Up'))).toBe(false);
    expect(labels(gangUp(2, 3), 'p1').some((l) => l.includes('Gang Up'))).toBe(false);
  });

  it('negative: listed and castable when the caster\'s own mana pays X = 2', () => {
    const s = gangUp(3, 3);
    expect(labels(s, 'p1').some((l) => l.includes('Gang Up'))).toBe(true);
    expect(() => castCard(s, 'Gang Up')).not.toThrow();
  });
});

const electro = compileCard({ name: 'Electrodominance', layout: 'normal', mana_cost: '{X}{R}{R}', type_line: 'Instant',
  oracle_text: 'Electrodominance deals X damage to any target. You may cast a spell with mana value X or less from your hand without paying its mana cost.' } as OracleCard);

describe('a free cast from the hand: the choice says what it is for', () => {
  it('Electrodominance: "choose 0 to 1 to cast without paying its mana cost"', () => {
    const s0 = scenario(['Mountain', 'Shock'], { defs: [electro], p1: { hand: ['Electrodominance', 'Shock'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    let t = castCard(s0, 'Electrodominance');
    if (t.pending?.kind === 'chooseNumber') t = answer(t, { kind: 'chooseNumber', n: 1 });
    t = drive(t, [{ kind: 'chooseTargets', targets: [playerTarget('p2')] }]);
    t = passBoth(t);
    expect(t.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1', min: 0, max: 1 });
    expect((t.pending as { prompt: string }).prompt).toBe('Electrodominance: choose 0 to 1 to cast without paying its mana cost');
  });

  it('a "play one of them" choice says play (a land can be among them, CR 305.1)', () => {
    const looter = compileCard({ name: 'Test Exile Looter', layout: 'normal', mana_cost: '{1}', type_line: 'Creature \u2014 Test', power: '1', toughness: '1',
      oracle_text: '{1}: Exile the top card of your library.\nWhenever ~ attacks, if there are cards exiled with it, you may play one of them without paying its mana cost.' } as OracleCard);
    let t = scenario(['Mountain'], { defs: [looter], p1: { battlefield: ['Test Exile Looter', 'Mountain'] } });
    t = act(t, { type: 'activate', player: 'p1', source: find(t, 'Test Exile Looter', 'battlefield'), ability: 'p:0:0' });
    t = drive(t, []);
    t = passBoth(t);
    t = advanceTo(t, 1, 'declareAttackers');
    const d = t.pending as { kind: string; candidates?: { id: string; defenders: string[] }[] };
    expect(d.kind).toBe('declareAttackers');
    t = answer(t, { kind: 'declareAttackers', attacks: d.candidates!.map((c) => ({ attacker: c.id, defender: c.defenders[0]! })) } as never);
    t = passBoth(t);
    expect(t.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1' });
    expect((t.pending as { prompt: string }).prompt).toMatch(/ to play without paying its mana cost$/);
  });
});
