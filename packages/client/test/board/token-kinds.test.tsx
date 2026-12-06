/**
 * A battlefield with many kinds of tokens (CR 111.1): identical tokens sit side by side in their row even when they were made at different times, while
 * tokens that differ (name, size, counters, tapped, summoning sickness) stay apart; and the declare attackers question offers "Every Soldier Token (3)"
 * so a player attacks with all tokens of one kind without clicking each one (CR 508.1a).
 */
import { screen } from '@testing-library/react';
import { compileCard, viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { battlefieldRows } from '../../src/board';
import { nameGroups } from '../../src/prompts/nameGroups';
import { castAuto, click, passBoth, renderPrompt, scenario, toDeclareAttackers } from '../prompts/harness';

const maker = (text: string, i: number) => compileCard({ name: `Test Maker ${i}`, layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: text } as never);

/** p1 casts each maker in order; the tokens are made one spell after another, so their battlefield order is the casting order. */
function withTokens(texts: string[], battlefield: string[] = []): GameState {
  const defs = texts.map(maker);
  let s: GameState = scenario(['Forest', 'Grizzly Bears'], { p1: { hand: defs.map((d) => d.name), battlefield }, defs });
  for (const d of defs) s = passBoth(castAuto(s, d.name));
  return s;
}

const tokens = (s: GameState) => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token');
const names = (rows: { name: string }[]) => rows.map((r) => r.name);

describe('many kinds of tokens on one battlefield', () => {
  const mixed = [
    'Create a 1/1 white Soldier creature token.',
    'Create a 3/3 green Beast creature token.',
    'Create a Treasure token.',
    'Create a 1/1 white Spirit creature token with flying.',
    'Create a 1/1 white Soldier creature token.',
    'Create a Clue token.',
    'Create a Treasure token.',
    'Create a 3/3 green Beast creature token.',
    'Create a Food token.',
    'Create a 1/1 white Soldier creature token.',
  ];

  it('identical tokens made at different times sit side by side; the first of each kind keeps its place', () => {
    const s = withTokens(mixed, ['Grizzly Bears']);
    const rows = battlefieldRows(viewFor(s, 'p1'), 'p1');
    expect(names(rows.creatures)).toEqual(['Grizzly Bears', 'Soldier Token', 'Soldier Token', 'Soldier Token', 'Beast Token', 'Beast Token', 'Spirit Token']);
    expect(names(rows.others)).toEqual(['Treasure Token', 'Treasure Token', 'Clue Token', 'Food Token']);
    // the opponent sees the same order
    expect(names(battlefieldRows(viewFor(s, 'p2'), 'p1').creatures)).toEqual(names(rows.creatures));
  });

  it('a token with a counter, a tapped one or a summoning-sick one is not put among the others', () => {
    let s = withTokens(mixed.slice(0, 5).concat('Create a 1/1 white Soldier creature token.'));
    s = structuredClone(s);
    const soldiers = tokens(s).filter((id) => s.objects[id]!.defId === s.objects[tokens(s)[0]!]!.defId);
    expect(soldiers).toHaveLength(3);
    s.objects[soldiers[1]!]!.counters = { '+1/+1': 1 };
    s.objects[soldiers[2]!]!.tapped = true;
    const rows = battlefieldRows(viewFor(s, 'p1'), 'p1');
    const ids = rows.creatures.map((r) => r.id);
    // each Soldier differs from the others, so none is moved: casting order (Soldier, Beast, Spirit, Soldier +1/+1, Soldier tapped)
    expect(ids.indexOf(soldiers[1]!)).toBeGreaterThan(ids.indexOf(soldiers[0]!) + 1);
    expect(ids.indexOf(soldiers[2]!)).toBe(ids.length - 1);
    // a sick one and an older one: two runs, not one
    for (const id of soldiers) s.objects[id]!.counters = {};
    s.objects[soldiers[2]!]!.tapped = false;
    s.objects[soldiers[0]!]!.controlledSinceTurn = s.turn.number - 1;
    const later = battlefieldRows(viewFor(s, 'p1'), 'p1').creatures.map((r) => r.id);
    expect(later.indexOf(soldiers[2]!)).toBe(later.indexOf(soldiers[1]!) + 1);
  });

  it('the attack question offers every creature of one name at once, and no such button when one click does all', async () => {
    let s = withTokens(mixed, ['Grizzly Bears']);
    s = structuredClone(s);
    for (const id of tokens(s)) s.objects[id]!.controlledSinceTurn = 0; // made on an earlier turn: not summoning sick (CR 302.6)
    s = toDeclareAttackers(s);
    const v = viewFor(s, 'p1');
    const candidates = (s.pending as { candidates: { id: string }[] }).candidates.map((c) => c.id);
    expect(nameGroups(v, candidates).map((g) => [g.name, g.ids.length])).toEqual([['Soldier Token', 3], ['Beast Token', 2]]);
    const { conn } = renderPrompt(s);
    expect(screen.getByRole('group', { name: 'Attack with every creature of one name' })).toBeTruthy();
    await click('Every Soldier Token (3)');
    expect((screen.getByRole('button', { name: 'Every Soldier Token (3)' }) as HTMLButtonElement).disabled).toBe(true);
    await click('Attack with 3');
    const soldiers = candidates.filter((id) => s.objects[id]!.kind === 'token' && v.defs[s.objects[id]!.defId]!.name === 'Soldier Token');
    expect(conn.lastAnswer()).toEqual({ kind: 'declareAttackers', attacks: soldiers.map((attacker) => ({ attacker, defender: 'p2' })) });
    expect(conn.errors).toEqual([]);
    // three Soldiers alone: "Attack with all" is the same, so no group buttons
    expect(nameGroups(v, soldiers)).toEqual([]);
  });
});
