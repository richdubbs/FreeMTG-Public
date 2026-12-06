/**
 * A copy is named by what it copies in the prompts' lists, as on the table (CR 707.2, 201.2).
 */
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { distinctLabels, objectName } from '../../src/prompts/names';
import { answer, castAuto, find, passBoth, scenario } from '../../../engine/test/m3/scenario';

function cloneOfBears() {
  let s = scenario(['Clone', 'Grizzly Bears', 'Island'], { p1: { battlefield: ['Grizzly Bears', 'Island', 'Island', 'Island', 'Island'], hand: ['Clone'] } });
  s = castAuto(s, 'Clone');
  s = passBoth(s);
  let guard = 0;
  while (s.pending && s.pending.kind !== 'priority' && guard++ < 5) {
    const d = s.pending as { kind: string };
    if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Grizzly Bears', 'battlefield')] });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return { s, clone: find(s, 'Clone', 'battlefield'), bears: find(s, 'Grizzly Bears', 'battlefield') };
}

describe('a copy in the prompts\' lists', () => {
  it('is named by the card it copies', () => {
    const { s, clone, bears } = cloneOfBears();
    const view = viewFor(s, 'p1');
    expect(objectName(view, clone)).toBe('Grizzly Bears');
    // the copy also says which card it is, so the two read apart (CR 707.2)
    expect(Object.values(distinctLabels(view, [bears, clone])).sort()).toEqual(['Grizzly Bears', 'Grizzly Bears (card: Clone)']);
    // the same for the other player, who sees the copy on the battlefield
    expect(objectName(viewFor(s, 'p2'), clone)).toBe('Grizzly Bears');
  });
});

describe('a copy on the table', () => {
  it('is drawn as the card it copies (its picture, text and zoom)', async () => {
    const { defOf } = await import('../../src/board/model');
    const { s, clone, bears } = cloneOfBears();
    const view = viewFor(s, 'p1');
    expect(defOf(view, view.objects[clone]!)?.name).toBe('Grizzly Bears');
    expect(defOf(view, view.objects[bears]!)?.name).toBe('Grizzly Bears');
  });
});

describe('the zoom of a permanent an effect changed', () => {
  it('says its current type line and that its printed abilities are gone (Dark Depths under Blood Moon)', async () => {
    const { currentCharsLines } = await import('../../src/cards/objectStatus');
    const { charsOf, defOf } = await import('../../src/board/model');
    const s = scenario(['Blood Moon', 'Dark Depths', 'Swamp'], { p1: { battlefield: ['Blood Moon', 'Swamp'] }, p2: { battlefield: ['Dark Depths'] } });
    const view = viewFor(s, 'p1');
    const depths = view.objects[find(s, 'Dark Depths', 'battlefield')]!;
    const lines = currentCharsLines(depths, defOf(view, depths), charsOf(view, depths)).map((l) => l.text);
    expect(lines).toEqual(['Now: Legendary Snow Land — Mountain', 'Has none of its printed abilities']);
    const swamp = view.objects[find(s, 'Swamp', 'battlefield')]!;
    // a basic land keeps its types (Blood Moon changes nonbasic lands only)
    expect(currentCharsLines(swamp, defOf(view, swamp), charsOf(view, swamp))).toEqual([]);
    const moon = view.objects[find(s, 'Blood Moon', 'battlefield')]!;
    expect(currentCharsLines(moon, defOf(view, moon), charsOf(view, moon))).toEqual([]);
  });
});

const MIRRORMADE = {
  name: 'Mirrormade', layout: 'normal', mana_cost: '{1}{U}{U}', type_line: 'Enchantment', cmc: 3, colors: ['U'],
  oracle_text: 'You may have Mirrormade enter as a copy of any artifact or enchantment on the battlefield.',
} as unknown as OracleCard;

/** Resolves the top spell, answering a copy choice with `pick` and yes to any "may". */
function resolveCopy(s: GameState, pick: string): GameState {
  let t = passBoth(s);
  for (let guard = 0; t.pending && t.pending.kind !== 'priority' && guard < 6; guard++) {
    if (t.pending.kind === 'chooseObjects') t = answer(t, { kind: 'chooseObjects', ids: [pick] });
    else if (t.pending.kind === 'yesNo') t = answer(t, { kind: 'yesNo', yes: true });
    else break; // a trigger of the copy asks for its targets: the copy is on the battlefield
  }
  return t;
}

describe('a copy of a face-down creature (CR 707.2, 708.2a)', () => {
  it('is a nameless 2/2, drawn and named so, not as its own card', async () => {
    const { defOf, objectName: boardName } = await import('../../src/board/model');
    let s = scenario(['Exalted Angel', 'Spark Double', 'Plains', 'Island'], { p1: { battlefield: [...Array<string>(4).fill('Island'), 'Plains', 'Plains', 'Plains'], hand: ['Exalted Angel', 'Spark Double'] } });
    s = castAuto(s, 'Exalted Angel', { method: 'morph' });
    s = passBoth(s);
    const angel = s.zones.battlefield.find((id) => s.objects[id]!.faceDown)!;
    expect(angel).toBeDefined();
    s = resolveCopy(castAuto(s, 'Spark Double'), angel);
    const copy = find(s, 'Spark Double', 'battlefield');
    const view = viewFor(s, 'p2');
    expect(view.objects[copy]!.faceDown).toBeFalsy();
    expect(objectName(view, copy)).toMatch(/^Nameless 3\/3 creature$/); // the 2/2 and Spark Double's +1/+1 counter
    expect(boardName(view, copy)).toMatch(/^Nameless \d\/\d creature$/);
    expect(defOf(view, view.objects[copy]!)?.name).not.toBe('Spark Double');
  });
});

describe('a copy of a Saga (CR 707.2, 715)', () => {
  it('shows its chapter, as the Saga does', async () => {
    const { statusLines } = await import('../../src/cards/objectStatus');
    let s = scenario(['Elspeth Conquers Death', 'Island'], { defs: [compileCard(MIRRORMADE)], p1: { battlefield: ['Island', 'Island', 'Island'], hand: ['Mirrormade'] }, p2: { battlefield: ['Elspeth Conquers Death'] } });
    const saga = find(s, 'Elspeth Conquers Death', 'battlefield');
    s = resolveCopy(castAuto(s, 'Mirrormade'), saga);
    const copy = find(s, 'Mirrormade', 'battlefield');
    const view = viewFor(s, 'p1');
    expect(objectName(view, copy)).toBe('Elspeth Conquers Death');
    expect(statusLines(view, view.objects[copy]!).some((l) => l.key === 'saga')).toBe(true);
  });
});

describe('the zoom under Blood Moon and Humility (CR 305.7, 613.1d, 613.1f)', () => {
  it('Dryad Arbor reads as a Mountain; Serra Angel under Humility has none of its printed abilities', async () => {
    const { currentCharsLines } = await import('../../src/cards/objectStatus');
    const { charsOf, defOf } = await import('../../src/board/model');
    const s = scenario(['Blood Moon', 'Dryad Arbor', 'Humility', 'Serra Angel'], { p1: { battlefield: ['Blood Moon', 'Humility'] }, p2: { battlefield: ['Dryad Arbor', 'Serra Angel'] } });
    const view = viewFor(s, 'p1');
    const lines = (n: string) => { const o = view.objects[find(s, n, 'battlefield')]!; return currentCharsLines(o, defOf(view, o), charsOf(view, o)).map((l) => l.text); };
    const arbor = lines('Dryad Arbor');
    expect(arbor[0]).toMatch(/^Now: Land Creature — /);
    expect(arbor[0]).toContain('Mountain');
    expect(arbor[0]).not.toContain('Forest');
    expect(lines('Serra Angel')).toContain('Has none of its printed abilities');
  });
});

const WARD = {
  name: 'Test Ward Charm', layout: 'normal', mana_cost: '{1}', type_line: 'Artifact — Equipment', cmc: 1, colors: [],
  oracle_text: 'Equipped creature has protection from red.\nEquip {1}',
} as unknown as OracleCard;

describe('the zoom shows changed colours and gained abilities (CR 613.1e, 613.1f, 702.16)', () => {
  it('a white creature under Darkest Hour is black; an equipped one has protection from red', async () => {
    const { currentCharsLines } = await import('../../src/cards/objectStatus');
    const { charsOf, defOf } = await import('../../src/board/model');
    let s = scenario(['Darkest Hour', 'Serra Angel'], { defs: [compileCard(WARD)], p1: { battlefield: ['Darkest Hour', 'Test Ward Charm'] }, p2: { battlefield: ['Serra Angel'] } });
    s = structuredClone(s);
    const angel = find(s, 'Serra Angel', 'battlefield');
    s.objects[find(s, 'Test Ward Charm', 'battlefield')]!.attachedTo = angel;
    const view = viewFor(s, 'p1');
    const o = view.objects[angel]!;
    const lines = currentCharsLines(o, defOf(view, o), charsOf(view, o)).map((l) => l.text);
    expect(lines).toContain('Now black');
    expect(lines.some((t) => /^Has .*[Pp]rotection from red/.test(t))).toBe(true);
  });
});

const MEMORIAL = {
  name: 'Test Memorial', layout: 'normal', mana_cost: '{7}', type_line: 'Legendary Artifact', cmc: 7, colors: [],
  oracle_text: 'Creatures you control have flying, first strike, and protection from black and from red.',
} as unknown as OracleCard;

describe('the zoom shows what a static ability adds and changes (Akroma\'s Memorial, Mycosynth Lattice)', () => {
  it('lists the keywords a static ability gives, the added artifact type and the lost colours', async () => {
    const { currentCharsLines } = await import('../../src/cards/objectStatus');
    const { charsOf, defOf } = await import('../../src/board/model');
    const s = scenario(['Mycosynth Lattice', 'Serra Angel', 'Grizzly Bears'], { defs: [compileCard(MEMORIAL)], p1: { battlefield: ['Test Memorial', 'Grizzly Bears', 'Mycosynth Lattice'] } });
    const view = viewFor(s, 'p1');
    const o = view.objects[find(s, 'Grizzly Bears', 'battlefield')]!;
    const lines = currentCharsLines(o, defOf(view, o), charsOf(view, o)).map((l) => l.text);
    expect(lines.some((t) => /^Now: Artifact Creature — Bear$/.test(t))).toBe(true);
    expect(lines).toContain('Now colorless');
    const has = lines.find((t) => t.startsWith('Has '));
    expect(has).toMatch(/Flying/i);
    expect(has).toMatch(/First strike/i);
    expect(has).toMatch(/[Pp]rotection from black/);
  });
});
