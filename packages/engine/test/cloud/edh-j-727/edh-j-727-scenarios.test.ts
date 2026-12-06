/**
 * Round edh-j-727: the cards that read "a card you exiled with cards named ~" (Arcane Savant, Caller of the Untamed, Volatile Chimera), played through the engine with synthetic cards
 * (invented names, design 6.10). The cards are exiled from a draft pool before the game; no game here follows a draft, so the set is empty: nothing is copied, no token is made, nothing
 * becomes a copy, and the "X is the mana value of that card" of Caller can't be defined (Scryfall ruling of Prototype Portal 2011-01-01 for an undefined X: the ability can't be activated).
 * CR cites (113.6n, 107.3c, 400.7) are from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, getChars, type GameState } from '../../../src/index';
import { act, card, drive, full, legal, resolveAll, scenario } from '../r3-cost/support';

const PRE = (kind: string, what: string): string => `Before you shuffle your deck to start the game, you may reveal this card from your deck and exile ${kind} card${what} you drafted that isn't in your deck.`;
const SAVANT = card('Test Savant', 'Creature — Human Wizard', `${PRE('an instant or sorcery', '')}\nWhen this creature enters, copy a card you exiled with cards named Test Savant. You may cast the copy without paying its mana cost.`, '{1}', ['1', '1']);
const CALLER = card('Test Caller', 'Creature — Elf Shaman', `${PRE('a creature', '')}\n{X}, {T}: Create a token that's a copy of a card you exiled with cards named Test Caller. X is the mana value of that card.`, '{1}', ['1', '1']);
const CHIMERA = card('Test Chimera', 'Creature — Elemental Chimera', `${PRE('three or more creature', 's').replace(' isn\'t', ' aren\'t')}\n{1}{R}: Choose a card at random you exiled with cards named Test Chimera. This creature becomes a copy of that card, except it has this ability.`, '{1}', ['2', '2']);
const BEAR = card('Test Bear', 'Creature — Bear', '', '{G}', ['2', '2'], ['G']);
const defs = [SAVANT, CALLER, CHIMERA, BEAR];
const start = (hand: string[], field: string[] = []): GameState => scenario(['Mountain', 'Plains'], { defs, p1: { hand, library: Array<string>(8).fill('Plains'), battlefield: field.map((name) => ({ name, since: -1 }) as never) }, p2: { library: Array<string>(8).fill('Plains') } });
const onField = (s: GameState, name: string) => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name);

describe('the three cards are fully automated', () => {
  it.each([SAVANT, CALLER, CHIMERA])('$name', (d) => expect(full(d), JSON.stringify(d.automation)).toBe(true));
});

describe('Arcane Savant: "When this creature enters, copy a card you exiled with cards named ~. You may cast the copy without paying its mana cost."', () => {
  it('the trigger finds no exiled card: nothing is copied and nothing is cast (the stack empties, the exile zone stays empty)', () => {
    const s0 = start(['Test Savant'], ['Mountain']);
    const a = legal(s0, 'p1', 'cast').find((x) => s0.objects[x.object!]!.defId === 'Test Savant')!;
    const s = resolveAll(drive(act(s0, a.action)));
    expect(onField(s, 'Test Savant').length).toBe(1);
    expect(s.zones.stack.length).toBe(0);
    expect(s.zones.exile.length).toBe(0);
    expect(s.pending?.kind === undefined || s.pending.kind === 'priority').toBe(true);
  });
  it('negative: a card that is in exile for another reason is not "exiled with cards named ~": it is not copied, cast or moved', () => {
    const s0 = scenario(['Mountain', 'Plains'], { defs, p1: { hand: ['Test Savant'], battlefield: [{ name: 'Mountain', since: -1 } as never], exile: ['Test Bear'], library: Array<string>(8).fill('Plains') }, p2: { library: Array<string>(8).fill('Plains') } });
    const a = legal(s0, 'p1', 'cast').find((x) => s0.objects[x.object!]!.defId === 'Test Savant')!;
    const s = resolveAll(drive(act(s0, a.action)));
    expect(s.zones.exile.filter((id) => s.objects[id]!.defId === 'Test Bear').length).toBe(1);
    expect(onField(s, 'Test Bear').length).toBe(0);
    expect(s.zones.stack.length).toBe(0);
  });
});

describe('Caller of the Untamed: "{X}, {T}: Create a token that\'s a copy of a card you exiled with cards named ~. X is the mana value of that card."', () => {
  it('X is undefined with no exiled card, so the ability can\'t be activated', () => {
    const s = start([], ['Test Caller', 'Mountain']);
    expect(legal(s, 'p1', 'activate').filter((x) => s.objects[x.object!]!.defId === 'Test Caller')).toEqual([]);
  });
  it('negative: the engine refuses the activation outright, and no token exists afterwards', () => {
    const s0 = start([], ['Test Caller', 'Mountain']);
    const caller = onField(s0, 'Test Caller')[0]!;
    const r = applyAction(s0, { type: 'activate', player: 'p1', source: caller, ability: 'p:0:1' } as never);
    expect(r.error?.message).toMatch(/value of X.*undefined/);
    expect(r.state.zones.battlefield.filter((id) => r.state.objects[id]!.kind === 'token')).toEqual([]);
  });
});

describe('Volatile Chimera: "{1}{R}: Choose a card at random you exiled with cards named ~. This creature becomes a copy of that card, except it has this ability."', () => {
  it('with no exiled card the creature stays what it is: same name, same 2/2', () => {
    const s0 = start([], ['Test Chimera', 'Mountain', 'Mountain']);
    const a = legal(s0, 'p1', 'activate').find((x) => s0.objects[x.object!]!.defId === 'Test Chimera');
    expect(a).toBeDefined();
    const s = resolveAll(drive(act(s0, a!.action)));
    const id = onField(s, 'Test Chimera')[0]!;
    expect(id).toBeDefined();
    const c = getChars(s, id)!;
    expect(`${c.power}/${c.toughness}`).toBe('2/2');
    expect(c.name).toBe('Test Chimera');
    expect(s.zones.stack.length).toBe(0);
  });
});
