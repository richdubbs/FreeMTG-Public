/**
 * A copy of a card with two faces is drawn as that card (CR 707.2, 710.2), and a text-changed permanent says its new text (CR 612.1, 613.1c).
 */
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { charsOf, defOf, shownFace } from '../../src/board/model';
import { currentCharsLines } from '../../src/cards/objectStatus';
import { answer, cast, castAuto, find, FLIP, lands, named, onField, pass, pick, resolveTop, scenario, target, TRANSFORM } from './support';

const AKKI = 'Akki Lavarunner // Tok-Tok, Volcano Born';

describe('a Clone that copies a flip card', () => {
  it('is drawn as Akki Lavarunner, and as its Tok-Tok half once flipped', () => {
    let s: GameState = scenario(['Clone', AKKI, 'Island'], { p1: { hand: ['Clone', 'Test Upend'], battlefield: [AKKI, ...lands('Island', 4)] }, defs: [FLIP] });
    s = resolveTop(cast(s, 'Clone'), [pick(onField(s, AKKI))]);
    const clone = onField(s, 'Clone');
    let view = viewFor(s, 'p2');
    let o = view.objects[clone]!;
    expect(defOf(view, o)?.name).toBe(AKKI);
    expect(shownFace(defOf(view, o)!, o)).toBe(0);
    s = resolveTop(cast(s, 'Test Upend', [target(clone)]));
    view = viewFor(s, 'p2');
    o = view.objects[clone]!;
    expect(defOf(view, o)?.name).toBe(AKKI);
    expect(shownFace(defOf(view, o)!, o)).toBe(1);
  });
});

describe('the zoom of a text-changed permanent', () => {
  it('Magical Hack on Bog Raiders (Swamp -> Island): its new text is shown', () => {
    let s: GameState = scenario(['Magical Hack', 'Bog Raiders', 'Island'], { p1: { hand: ['Magical Hack'], battlefield: ['Island', 'Bog Raiders'] } });
    const raiders = find(s, 'Bog Raiders', 'battlefield');
    s = resolveTop(cast(s, 'Magical Hack', [target(raiders)]), [named('Swamp'), named('Island')]);
    const view = viewFor(s, 'p2');
    const o = view.objects[raiders]!;
    const lines = currentCharsLines(o, defOf(view, o), charsOf(view, o));
    expect(lines.find((l) => l.key === 'text')?.text).toBe('Text now: Islandwalk');
  });

  it('Magical Hack on Blood Moon (Mountain -> Island): "Text now: Nonbasic lands are Islands."', () => {
    let s: GameState = scenario(['Magical Hack', 'Blood Moon', 'Island'], { p1: { hand: ['Magical Hack'], battlefield: ['Island'] }, p2: { battlefield: ['Blood Moon'] } });
    const moon = find(s, 'Blood Moon', 'battlefield', 'p2');
    s = resolveTop(cast(s, 'Magical Hack', [target(moon)]), [named('Mountain'), named('Island')]);
    const view = viewFor(s, 'p2');
    const o = view.objects[moon]!;
    expect(currentCharsLines(o, defOf(view, o), charsOf(view, o)).find((l) => l.key === 'text')?.text).toBe('Text now: Nonbasic lands are Islands.');
  });

  it('a permanent nothing changed has no such line', () => {
    const s = scenario(['Bog Raiders'], { p1: { battlefield: ['Bog Raiders'] } });
    const view = viewFor(s, 'p2');
    const o = view.objects[find(s, 'Bog Raiders', 'battlefield')]!;
    expect(currentCharsLines(o, defOf(view, o), charsOf(view, o)).find((l) => l.key === 'text')).toBeUndefined();
  });
});

describe('copies the picture can\'t show exactly', () => {
  it('a Clone of a transformed Delver of Secrets (its back face) keeps its own picture, not the front face of Delver', () => {
    const DELVER = 'Delver of Secrets // Insectile Aberration';
    let s: GameState = scenario(['Clone', DELVER, 'Island'], { p1: { hand: ['Clone', 'Test Turnabout'], battlefield: [DELVER, ...lands('Island', 4)] }, defs: [TRANSFORM] });
    s = resolveTop(cast(s, 'Test Turnabout', [target(onField(s, DELVER))]));
    s = resolveTop(cast(s, 'Clone'), [pick(onField(s, DELVER))]);
    const view = viewFor(s, 'p2');
    const o = view.objects[onField(s, 'Clone')]!;
    expect(charsOf(view, o)?.name).toBe('Insectile Aberration');
    expect(defOf(view, o)?.name).toBe('Clone');
  });

  it('a copy of a Room with both doors locked is drawn as the Room', () => {
    const ROOM = compileCard({
      name: 'Test Study // Test Gallery', layout: 'split', type_line: 'Enchantment — Room // Enchantment — Room', mana_cost: '{W} // {2}{W}', colors: [],
      card_faces: [
        { name: 'Test Study', type_line: 'Enchantment — Room', mana_cost: '{W}', oracle_text: 'When you unlock this door, you gain 3 life.' },
        { name: 'Test Gallery', type_line: 'Enchantment — Room', mana_cost: '{2}{W}', oracle_text: 'Creatures you control get +1/+0.' },
      ],
    } as unknown as OracleCard) as CardDef;
    const MIMIC = compileCard({ name: 'Test Mimic', layout: 'normal', mana_cost: '{1}', type_line: 'Creature — Shapeshifter', colors: [], power: '0', toughness: '0',
      oracle_text: 'You may have Test Mimic enter as a copy of any nonland permanent on the battlefield.' } as OracleCard);
    let s: GameState = scenario([], { defs: [ROOM, MIMIC], p1: { hand: ['Test Mimic'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: [ROOM.name] } });
    s = castAuto(s, 'Test Mimic');
    for (let i = 0; i < 6 && s.pending?.kind !== 'chooseObjects'; i++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, ROOM.name, 'battlefield', 'p2')] });
    const view = viewFor(s, 'p2');
    const o = view.objects[find(s, 'Test Mimic', 'battlefield')]!;
    expect(defOf(view, o)?.name).toBe(ROOM.name);
  });
});
