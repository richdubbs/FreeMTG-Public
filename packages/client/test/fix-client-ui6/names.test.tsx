/**
 * Every list that names a permanent off the table names it as it is now and says whose it is: a stolen permanent carries its owner, a copy or a changed card
 * its own card beside its current name (CR 108.3, 707.2, 201.2); a fused split spell is both halves on the stack; an ability shows an X only when it has one;
 * the table shows whether it is day or night.
 */
import { render } from '@testing-library/react';
import { compileCard, legalActions, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { stackItems } from '../../src/board/model';
import { distinctLabels, objectLabel } from '../../src/prompts/names';
import { act, answer, castAuto, find, findAll, passBoth, scenario } from '../../../engine/test/m3/scenario';
import { cssOf } from '../css-rules';

const oracle = (name: string, mana: string, type: string, text: string): OracleCard =>
  ({ name, layout: 'normal', mana_cost: mana, type_line: type, oracle_text: text, cmc: 0, colors: [] }) as unknown as OracleCard;
const ANNEX = oracle('Annex', '{2}{U}{U}', 'Enchantment — Aura', 'Enchant land\nYou control enchanted land.');
const ZURAN_ORB = oracle('Zuran Orb', '{0}', 'Artifact', 'Sacrifice a land: You gain 2 life.');

/** Answers the choices of a resolving spell: `pick` for a choice of objects, yes for a "may". */
function settle(s: GameState, pick?: string): GameState {
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 6; guard++) {
    if (s.pending.kind === 'chooseObjects' && pick !== undefined) s = answer(s, { kind: 'chooseObjects', ids: [pick] });
    else if (s.pending.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else break;
  }
  return s;
}

describe('a stolen permanent in a list', () => {
  it('says whose it is: its controller and, when that is another player, its owner (Act of Treason)', () => {
    let s = scenario(['Act of Treason', 'Grizzly Bears', 'Mountain'], {
      p1: { battlefield: ['Grizzly Bears', 'Mountain', 'Mountain', 'Mountain'], hand: ['Act of Treason'] },
      p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] },
    });
    const [theirs1, theirs2] = findAll(s, 'Grizzly Bears', 'battlefield', 'p2');
    const mine = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s = castAuto(s, 'Act of Treason', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: theirs1! }] }] });
    s = passBoth(s);
    expect(s.objects[theirs1!]!.controller).toBe('p1');
    // the owner's seat: the stolen card is theirs, the other Bears of Alice is Alice's own
    const bob = distinctLabels(viewFor(s, 'p2'), [theirs1!, theirs2!, mine]);
    expect(bob).toEqual({ [theirs1!]: "Grizzly Bears (Alice's, owned by you)", [theirs2!]: 'Grizzly Bears', [mine]: "Grizzly Bears (Alice's)" });
    // the controller's seat
    const alice = distinctLabels(viewFor(s, 'p1'), [theirs1!, theirs2!, mine]);
    expect(alice).toEqual({ [theirs1!]: 'Grizzly Bears (owned by Bob)', [theirs2!]: "Grizzly Bears (Bob's)", [mine]: 'Grizzly Bears' });
  });

  it('a land under Annex in the sacrifice list of Zuran Orb', () => {
    let s = scenario(['Island'], {
      defs: [compileCard(ANNEX), compileCard(ZURAN_ORB)],
      p1: { battlefield: ['Island', 'Island', 'Island', 'Island', 'Zuran Orb'], hand: ['Annex'] },
      p2: { battlefield: ['Island'] },
    });
    const stolen = find(s, 'Island', 'battlefield', 'p2');
    s = castAuto(s, 'Annex', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: stolen }] }] });
    s = passBoth(s);
    expect(s.objects[stolen]!.controller).toBe('p1');
    const orb = legalActions(s, 'p1').find((a) => a.label.startsWith('Zuran Orb'))!;
    s = act(s, orb.action);
    expect(s.pending?.kind).toBe('chooseObjects');
    const options = (s.pending as { options: string[] }).options;
    expect(options).toContain(stolen);
    const labels = distinctLabels(viewFor(s, 'p1'), options);
    expect(labels[stolen]).toBe('Island (owned by Bob)');
    expect(Object.values(labels).filter((l) => l.includes('owned by'))).toHaveLength(1);
  });
});

describe('a copy in a list', () => {
  it('is named by what it copies and says which card it is (Clone of Grizzly Bears)', () => {
    let s = scenario(['Clone', 'Grizzly Bears', 'Island'], { p1: { battlefield: ['Island', 'Island', 'Island', 'Island'], hand: ['Clone'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s = settle(passBoth(castAuto(s, 'Clone')), bears);
    const clone = find(s, 'Clone', 'battlefield');
    expect(distinctLabels(viewFor(s, 'p1'), [bears, clone])).toEqual({ [bears]: "Grizzly Bears (Bob's)", [clone]: 'Grizzly Bears (card: Clone)' });
    expect(objectLabel(viewFor(s, 'p2'), clone)).toBe("Grizzly Bears (card: Clone, Alice's)");
  });

  it('Volrath\'s Shapeshifter with a creature card on top of the graveyard', () => {
    const s = scenario(["Volrath's Shapeshifter", 'Isamaru, Hound of Konda'], { p1: { battlefield: ["Volrath's Shapeshifter"], graveyard: ['Isamaru, Hound of Konda'] } });
    const vol = find(s, "Volrath's Shapeshifter", 'battlefield');
    expect(objectLabel(viewFor(s, 'p1'), vol)).toBe("Isamaru, Hound of Konda (card: Volrath's Shapeshifter)");
  });

  it('the legend rule tells a stolen legend from a copy of it (Clone, then Control Magic)', () => {
    let s = scenario(['Clone', 'Control Magic', 'Isamaru, Hound of Konda', 'Island'], {
      p1: { battlefield: Array<string>(8).fill('Island'), hand: ['Clone', 'Control Magic'] },
      p2: { battlefield: ['Isamaru, Hound of Konda'] },
    });
    const isamaru = find(s, 'Isamaru, Hound of Konda', 'battlefield');
    s = settle(passBoth(castAuto(s, 'Clone')), isamaru);
    const clone = find(s, 'Clone', 'battlefield');
    s = castAuto(s, 'Control Magic', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: isamaru }] }] });
    s = passBoth(s);
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1', rules: ['CR 704.5j'] });
    const options = (s.pending as { options: string[] }).options;
    expect(distinctLabels(viewFor(s, 'p1'), options)).toEqual({ [isamaru]: 'Isamaru, Hound of Konda (owned by Bob)', [clone]: 'Isamaru, Hound of Konda (card: Clone)' });
  });
});

describe('the stack panel', () => {
  it('names a fused split spell by both halves (Wear // Tear)', () => {
    let s = scenario(['Wear // Tear', 'Mountain', 'Plains'], { p1: { hand: ['Wear // Tear'], battlefield: ['Mountain', 'Mountain', 'Plains'] }, manual: ['Wear // Tear'] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Wear // Tear', 'hand'), method: 'fuse' });
    s = answer(s, { kind: 'payCost', auto: true });
    expect(stackItems(viewFor(s, 'p1')).map((i) => i.name)).toEqual(['Wear // Tear']);
    expect(stackItems(viewFor(s, 'p2')).map((i) => i.name)).toEqual(['Wear // Tear']);
    // a half cast alone is that half
    let t = scenario(['Wear // Tear', 'Mountain', 'Plains'], { p1: { hand: ['Wear // Tear'], battlefield: ['Mountain', 'Mountain', 'Plains'] }, manual: ['Wear // Tear'] });
    t = castAuto(t, 'Wear // Tear');
    expect(stackItems(viewFor(t, 'p1')).map((i) => i.name)).toEqual(['Wear']);
  });

  it('shows no X for a "when you cast" trigger that has none (Bruna, the Fading Light)', () => {
    let s = scenario(['Bruna, the Fading Light', 'Plains', 'Gisela, the Broken Blade'], {
      p1: { battlefield: Array<string>(7).fill('Plains'), hand: ['Bruna, the Fading Light'], graveyard: ['Gisela, the Broken Blade'] },
    });
    s = castAuto(s, 'Bruna, the Fading Light');
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Gisela, the Broken Blade', 'graveyard') }] });
    const items = stackItems(viewFor(s, 'p1'));
    expect(items.map((i) => i.kind)).toEqual(['triggered', 'spell']);
    expect(items[0]!.x).toBeUndefined();
    expect(items[1]!.x).toBeUndefined();
  });
});

describe('day and night (CR 732)', () => {
  it('the turn panel says which it is once the game has one, and nothing before', () => {
    const s = scenario(['Island'], { p1: { battlefield: ['Island'] } });
    const before = render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(before.container.querySelector('.phase-daynight')).toBeNull();
    before.unmount();
    s.designations.dayNight = 'night';
    const night = render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(night.container.querySelector('.phase-daynight')?.textContent).toBe('Night');
    night.unmount();
    s.designations.dayNight = 'day';
    const day = render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(day.container.querySelector('.phase-daynight')?.textContent).toBe('Day');
    day.unmount();
  });
});

describe('the stack panel: cascade', () => {
  it('shows no X on a cascade trigger (Bloodbraid Elf, CR 702.85a)', () => {
    const ELF = { name: 'Bloodbraid Elf', layout: 'normal', mana_cost: '{2}{R}{G}', type_line: 'Creature — Elf Berserker', oracle_text: 'Cascade\nHaste', power: '3', toughness: '2', cmc: 4, colors: ['R', 'G'], keywords: ['Cascade', 'Haste'] } as unknown as OracleCard;
    let s = scenario(['Mountain', 'Forest', 'Grizzly Bears'], { defs: [compileCard(ELF)], p1: { battlefield: ['Mountain', 'Mountain', 'Forest', 'Forest'], hand: ['Bloodbraid Elf'], library: ['Grizzly Bears'] } });
    s = castAuto(s, 'Bloodbraid Elf');
    const items = stackItems(viewFor(s, 'p1'));
    expect(items[0]!.kind).toBe('triggered');
    expect(items.every((i) => i.x === undefined)).toBe(true);
  });
});

describe('a token copy of a card (CR 111.10, 707.2)', () => {
  it('is marked as a token in lists and on the table, apart from the card it copies', async () => {
    const { isTokenCopy } = await import('../../src/board/model');
    const COPY = oracle('Copy Spell', '{1}', 'Sorcery', "Create a token that's a copy of target creature you control.");
    let s = scenario(['Isamaru, Hound of Konda', 'Island'], { defs: [compileCard(COPY)], p1: { battlefield: ['Isamaru, Hound of Konda', 'Island'], hand: ['Copy Spell'] } });
    const card = find(s, 'Isamaru, Hound of Konda', 'battlefield');
    s = castAuto(s, 'Copy Spell', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: card }] }] });
    s = passBoth(s);
    // the legend rule: the card and its token copy
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', rules: ['CR 704.5j'] });
    const options = (s.pending as { options: string[] }).options;
    const token = options.find((id) => id !== card)!;
    const view = viewFor(s, 'p1');
    expect(isTokenCopy(view.objects[token]!, view.defs[view.objects[token]!.defId]!)).toBe(true);
    expect(distinctLabels(view, options)).toEqual({ [card]: 'Isamaru, Hound of Konda', [token]: 'Isamaru, Hound of Konda (token copy)' });
  });
});

describe('the "deciding" badge (CR 724.1)', () => {
  it('marks the player who answers, not the player whose decision it is', () => {
    const s = scenario(['Island'], { p1: { battlefield: ['Island'] } });
    s.pending = { kind: 'priority', id: 'dx', player: 'p2', decidedBy: 'p1', prompt: 'Waiting for the other player to decide.', rules: [] } as never;
    const { container, unmount } = render(<GameBoard view={viewFor(s, 'p1')} />);
    const deciding = [...container.querySelectorAll('section.player-panel.is-deciding')].map((e) => e.getAttribute('aria-label') ?? '');
    expect(deciding).toHaveLength(1);
    expect(deciding[0]).toMatch(/^Alice/);
    unmount();
  });
});

describe('the home screen at phone width', () => {
  it('clips its decorative orbits sideways, so the page never scrolls sideways', () => {
    const css = cssOf('screens/screens.css');
    const home = /\n\.home \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(home).toMatch(/overflow-x:\s*clip/);
  });
});

describe('phasing and attachments (CR 702.26g)', () => {
  it('an Aura attached to a creature that phased out shows "Phased out" too (Rancor, Teferi\'s Protection)', () => {
    let s = scenario(["Teferi's Protection", 'Rancor', 'Grizzly Bears', 'Plains', 'Forest'], {
      p1: { battlefield: ['Forest'], hand: ['Rancor'] },
      p2: { battlefield: ['Grizzly Bears', 'Plains', 'Plains', 'Plains'], hand: ["Teferi's Protection"] },
    });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s = passBoth(castAuto(s, 'Rancor', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] }] }));
    s = act(s, { type: 'pass', player: 'p1' });
    s = passBoth(castAuto(s, "Teferi's Protection", { player: 'p2' }));
    const rancor = find(s, 'Rancor', 'battlefield');
    expect(s.objects[rancor]!.phasedOut).toBe(true);
    const { container, unmount } = render(<GameBoard view={viewFor(s, 'p1')} />);
    const card = [...container.querySelectorAll('.board-card')].find((e) => (e.getAttribute('aria-label') ?? '').startsWith('Rancor'))!;
    expect([...card.querySelectorAll('.marker-text')].map((m) => m.textContent)).toContain('Phased out');
    unmount();
  });
});

describe('an ability on the stack (CR 113.7a)', () => {
  it('carries no face line of its double-faced source', async () => {
    const { statusLines } = await import('../../src/cards/objectStatus');
    const s = scenario(['Accursed Witch // Infectious Curse'], { p1: { battlefield: ['Accursed Witch // Infectious Curse'] } });
    const view = viewFor(s, 'p1');
    const card = view.objects[s.zones.battlefield[0]!]!;
    expect(statusLines(view, card).map((l) => l.text)).toEqual(['Front face up (back: Infectious Curse)']);
    const ability = { ...card, id: 'a1', kind: 'ability', zone: 'stack', face: 0 } as typeof card;
    expect(statusLines(view, ability)).toEqual([]);
  });
});
