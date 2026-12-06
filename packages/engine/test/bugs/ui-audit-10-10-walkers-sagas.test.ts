/**
 * Planeswalkers and Sagas with other cards (UI audit 10-10): the trigger-order rows of a Saga that enters with two lore counters (Vorinclex) quote a token's own
 * ability as "this token"; the read-ahead line names the chapter the Saga starts on; a Copy Enchantment entering as a read-ahead Saga is asked as that copy; a
 * card that can't be cast from a planeswalker's exile (Chandra, Torch of Defiance) is logged about its player, not to "you"; a loyalty ability granted in
 * quotes ("[0]: Proliferate") reads as a printed one in its menu label.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, OracleCard } from '../../src/index';
import { abilityLabel, compileCard } from '../../src/index';
import { aboutThem } from '../../src/util/own-name';
import { answer, castAuto, pass, scenario } from '../m3/scenario';

const FABLE: CardDef = compileCard({
  name: 'Fable of the Mirror-Breaker // Reflection of Kiki-Jiki', layout: 'transform', type_line: 'Enchantment — Saga // Enchantment Creature — Goblin Shaman', keywords: ['Transform', 'Treasure'], cmc: 3,
  card_faces: [
    { name: 'Fable of the Mirror-Breaker', mana_cost: '{2}{R}', type_line: 'Enchantment — Saga', colors: ['R'], oracle_text: '(As this Saga enters and after your draw step, add a lore counter.)\nI — Create a 2/2 red Goblin Shaman creature token with "Whenever this token attacks, create a Treasure token."\nII — You may discard up to two cards. If you do, draw that many cards.\nIII — Exile this Saga, then return it to the battlefield transformed under your control.' },
    { name: 'Reflection of Kiki-Jiki', mana_cost: '', type_line: 'Enchantment Creature — Goblin Shaman', colors: ['R'], power: '2', toughness: '2', oracle_text: "{1}, {T}: Create a token that's a copy of another target nonlegendary creature you control, except it has haste. Sacrifice it at the beginning of the next end step." },
  ],
} as unknown as OracleCard);

const ELDER_WAR: CardDef = compileCard({
  name: 'The Elder Dragon War', layout: 'saga', mana_cost: '{2}{R}{R}', type_line: 'Enchantment — Saga', colors: ['R'], keywords: ['Read Ahead'], cmc: 4,
  oracle_text: "Read ahead (Choose a chapter and start with that many lore counters. Add one after your draw step. Skipped chapters don't trigger. Sacrifice after III.)\nI — This Saga deals 2 damage to each creature and each opponent.\nII — Discard any number of cards, then draw that many cards.\nIII — Create a 4/4 red Dragon creature token with flying.",
} as unknown as OracleCard);

const COPY_ENCHANTMENT: CardDef = compileCard({
  name: 'Copy Enchantment', layout: 'normal', mana_cost: '{2}{U}', type_line: 'Enchantment', colors: ['U'], cmc: 3,
  oracle_text: 'You may have this enchantment enter as a copy of any enchantment on the battlefield.',
} as unknown as OracleCard);

describe('Fable of the Mirror-Breaker entering with two lore counters (Vorinclex): the order question', () => {
  it('quotes the Goblin Shaman token\'s ability as "this token", not with the Saga\'s name', () => {
    let s = scenario(['Vorinclex, Monstrous Raider', 'Mountain'], { p1: { hand: ['Fable of the Mirror-Breaker // Reflection of Kiki-Jiki'], battlefield: ['Vorinclex, Monstrous Raider', 'Mountain', 'Mountain', 'Mountain'] }, defs: [FABLE] });
    s = pass(pass(castAuto(s, 'Fable of the Mirror-Breaker // Reflection of Kiki-Jiki')));
    expect(s.pending?.kind).toBe('order');
    const rows = (s.pending as { items: { label: string }[] }).items.map((i) => i.label);
    expect(rows.find((l) => l.includes('Goblin Shaman'))).toContain('"Whenever this token attacks, create a Treasure token."');
    expect(rows.join('\n')).not.toContain('Whenever Fable of the Mirror-Breaker attacks');
  });
});

describe('read ahead (CR 702.155b): the log line and the question of a copy', () => {
  it('logs the chapter the Saga starts on', () => {
    let s = scenario(['Mountain'], { p1: { hand: ['The Elder Dragon War'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] }, defs: [ELDER_WAR] });
    s = pass(pass(castAuto(s, 'The Elder Dragon War')));
    s = answer(s, { kind: 'chooseOption', ids: ['2'] });
    const lines = s.log.map((l) => l.text);
    expect(lines).toContain("The Elder Dragon War starts on chapter II (read ahead: earlier chapters don't trigger).");
    expect(lines.some((l) => /enters with 2 chosen/.test(l))).toBe(false);
  });

  it('asks a Copy Enchantment entering as The Elder Dragon War as that copy', () => {
    let s = scenario(['Island'], { p1: { hand: ['Copy Enchantment'], battlefield: ['Island', 'Island', 'Island'] }, p2: { battlefield: [{ name: 'The Elder Dragon War', counters: { lore: 1 } }] }, defs: [ELDER_WAR, COPY_ENCHANTMENT] });
    s = pass(pass(castAuto(s, 'Copy Enchantment')));
    expect(s.pending?.kind).toBe('chooseObjects');
    const war = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'The Elder Dragon War')!;
    s = answer(s, { kind: 'chooseObjects', ids: [war] });
    expect(s.pending).toMatchObject({ kind: 'chooseOption', prompt: 'As Copy Enchantment (a copy of The Elder Dragon War) enters, choose the chapter it starts on (read ahead: earlier chapters are skipped).' });
    s = answer(s, { kind: 'chooseOption', ids: ['3'] });
    expect(s.log.map((l) => l.text)).toContain("Copy Enchantment (a copy of The Elder Dragon War) starts on chapter III (read ahead: earlier chapters don't trigger).");
  });
});

describe('log lines about a player who can\'t cast a card', () => {
  it('speak of that player, not to "you"', () => {
    expect(aboutThem("You can't pay 3WW with the mana you can produce. It needs WW, but none of your untapped mana sources can make white mana."))
      .toBe("They can't pay 3WW with the mana they can produce. It needs WW, but none of their untapped mana sources can make white mana.");
    expect(aboutThem('Lands are played, not cast.')).toBe('Lands are played, not cast.');
    expect(aboutThem("You've already played a land; it's yours.")).toBe("They've already played a land; it's theirs.");
  });
});

describe('a loyalty ability granted in quotes', () => {
  it('reads with its cost as a printed one', () => {
    expect(abilityLabel('Jace Beleren', '[ 0 ]: Proliferate')).toBe('Jace Beleren: 0: Proliferate');
    expect(abilityLabel('Jace Beleren', '[-12]: Take an extra turn after this one.')).toBe('Jace Beleren: -12: Take an extra turn after this one.');
    expect(abilityLabel('Jace Beleren', '+2: Each player draws a card.')).toBe('Jace Beleren: +2: Each player draws a card.');
  });
});
