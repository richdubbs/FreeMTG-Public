/**
 * Sagas (CR 715.2c, 715.4, 704.5s, 702.155b): which chapter triggered is carried on the trigger (`StackInfo.chapter`) and named in the log when one ability
 * has several chapter numbers ("I, II --", History of Benalia); the final chapter is marked; the read-ahead question says the number is the chapter the Saga
 * starts on and names the chapters (Braids's Frightful Return).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { advanceTo, castAuto, pass, scenario } from '../m3/scenario';

const BRAIDS: CardDef = compileCard({
  name: "Braids's Frightful Return", layout: 'saga', mana_cost: '{2}{B}', type_line: 'Enchantment — Saga', colors: ['B'], keywords: ['Read Ahead'],
  oracle_text: "Read ahead (Choose a chapter and start with that many lore counters. Add one after your draw step. Skipped chapters don't trigger. Sacrifice after III.)\nI — You may sacrifice a creature. If you do, each opponent discards a card.\nII — Return target creature card from your graveyard to your hand.\nIII — Target opponent may sacrifice a nonland permanent. If they don't, they lose 2 life and you draw a card.",
} as unknown as OracleCard);

const top = (s: GameState) => viewFor(s, 'p1').objects[s.zones.stack[s.zones.stack.length - 1]!]!.stack!;

describe('Saga chapters: which one triggered', () => {
  it('History of Benalia: chapter I, then II (one "I, II" ability), then the final chapter III; the Saga is then sacrificed', () => {
    let s = scenario(['History of Benalia', 'Plains'], { p1: { hand: ['History of Benalia'], battlefield: ['Plains', 'Plains', 'Plains'] } });
    s = pass(pass(castAuto(s, 'History of Benalia')));
    expect(top(s)).toMatchObject({ kind: 'triggered', chapter: 1 });
    expect(top(s).finalChapter).toBeUndefined();
    expect(s.log.some((l) => l.text.startsWith("Alice's History of Benalia triggers (chapter I): I, II"))).toBe(true);
    s = advanceTo(pass(pass(s)), 3, 'main1');
    expect(top(s)).toMatchObject({ chapter: 2 });
    expect(s.log.some((l) => l.text.startsWith("Alice's History of Benalia triggers (chapter II): I, II"))).toBe(true);
    s = advanceTo(pass(pass(s)), 5, 'main1');
    expect(top(s)).toMatchObject({ chapter: 3, finalChapter: true });
    // a single-chapter ability's line already says its chapter
    expect(s.log.some((l) => l.text.startsWith("Alice's History of Benalia triggers: III"))).toBe(true);
    s = pass(pass(s));
    expect(s.log.some((l) => /sacrifices History of Benalia/.test(l.text))).toBe(true);
  });
});

describe('read ahead (CR 702.155b): the question says what the number is', () => {
  it('asks for the chapter it starts on and names each chapter', () => {
    let s = scenario(['Swamp'], { p1: { hand: ["Braids's Frightful Return"], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, defs: [BRAIDS] });
    s = pass(pass(castAuto(s, "Braids's Frightful Return")));
    expect(s.pending).toMatchObject({ kind: 'chooseOption', prompt: "As Braids's Frightful Return enters, choose the chapter it starts on (read ahead: earlier chapters are skipped)." });
    const options = (s.pending as { options: { id: string; label: string }[] }).options;
    expect(options).toEqual([{ id: '1', label: 'Chapter I' }, { id: '2', label: 'Chapter II' }, { id: '3', label: 'Chapter III' }]);
  });
});
