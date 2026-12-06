/**
 * edh-h-65 (Commander group F, third wave, round edh-h-65): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names and wordings, design 6.10). Alice (p1) controls the card under test. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25, cited from
 * memory: unverified. Scryfall rulings could not be fetched (no network to Scryfall): none is cited.
 *
 *   CR 701.20a, 107.3, 608.2c          "{X}, {T}: Target opponent reveals cards from the top of their library until an artifact card or X cards are revealed, whichever comes
 *                                       first. If an artifact card is revealed this way, put it onto the battlefield under your control and sacrifice ~. Put the rest of the
 *                                       revealed cards into that player's graveyard." (Thought Dissector)
 *   CR 701.17a, 107.3, 608.2c, 614.1a  "{X}, {T}: Target opponent mills a card, then repeats this process until a creature card or X cards have been put into their graveyard
 *                                       this way, whichever comes first. If one or more creature cards were put into that graveyard this way, sacrifice ~ and put one of them
 *                                       onto the battlefield under your control. X can't be 0." (Helm of Obedience)
 *   CR 701.6a, 113.7a, 701.8a          "Counter target activated ability from an artifact source and destroy that artifact if it's on the battlefield." (Ouphe Vandals)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, card, full, legal, scenario } from '../r3-cost/support';
import { answer, pass } from '../../m3/scenario';

const nameOf = (s: GameState, id: string): string => s.objects[id]!.defId;
const on = (s: GameState, name: string, p?: PlayerId): ObjectId | undefined => s.zones.battlefield.find((id) => nameOf(s, id) === name && (p === undefined || s.objects[id]!.controller === p));
const field = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => nameOf(s, id)).filter((n) => n !== 'Plains').sort();
const zone = (s: GameState, z: 'graveyard' | 'library' | 'hand', p: PlayerId): string[] => s.zones[z][p]!.map((id) => nameOf(s, id)).filter((n) => n !== 'Plains');
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id)).sort();
const plainsIn = (s: GameState, z: 'graveyard' | 'library', p: PlayerId): number => s.zones[z][p]!.filter((id) => nameOf(s, id) === 'Plains').length;

const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{0}', ['4', '4']);
const TRINKET = card('Test Trinket', 'Artifact', '');
const GADGET = card('Test Gadget', 'Artifact', '');
const SCROLL = card('Test Scroll', 'Sorcery', 'Draw a card.');
const LANDS = ['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'];

/** p1 activates the first non-mana ability of `name` with X = `x`, targeting p2; decisions are answered (the first option of a choice); the stack empties. */
function activateX(s0: GameState, name: string, x: number): GameState {
  const src = on(s0, name)!;
  let s = act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key });
  for (let i = 0; i < 80 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
    const d = s.pending!;
    if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: x });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(1, d.min)) });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((y) => y.id) });
    else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
  }
  return s;
}

describe('CR 701.20a, 107.3, 608.2c: reveal until an artifact card or X cards are revealed, whichever comes first', () => {
  const PROBE = card('Test Probe', 'Artifact', '{X}, {T}: Target opponent reveals cards from the top of their library until an artifact card or X cards are revealed, whichever comes first. If an artifact card is revealed this way, put it onto the battlefield under your control and sacrifice Test Probe. Put the rest of the revealed cards into that player\'s graveyard.');
  const defs = [PROBE, BEAR, OGRE, TRINKET, GADGET, SCROLL];
  const board = (library: string[]): GameState => scenario([], { defs, p1: { battlefield: ['Test Probe', ...LANDS] }, p2: { library } });
  it('is full; the reveal has a limit of X', () => {
    expect(full(PROBE)).toBe(true);
    expect(JSON.stringify(PROBE.faces[0]!.abilities)).toContain('"op":"revealUntil","who":{"ref":"target","id":"t0"},"filter":{"types":["Artifact"]},"max":{"q":"X"}');
  });
  it('an artifact card within the first X cards: it comes under your control, the Probe is sacrificed, the cards revealed before it go to that player\'s graveyard, the library below is untouched', () => {
    const s = activateX(board(['Test Bear', 'Test Scroll', 'Test Trinket', 'Test Ogre', 'Test Gadget']), 'Test Probe', 5);
    expect(field(s, 'p1')).toEqual(['Test Trinket']);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Probe']);
    expect(zone(s, 'graveyard', 'p2').sort()).toEqual(['Test Bear', 'Test Scroll']);
    expect(zone(s, 'library', 'p2')).toEqual(['Test Ogre', 'Test Gadget']);
  });
  it('the artifact card is exactly the Xth card: it is still revealed and taken', () => {
    const s = activateX(board(['Test Bear', 'Test Scroll', 'Test Trinket', 'Test Ogre']), 'Test Probe', 3);
    expect(field(s, 'p1')).toEqual(['Test Trinket']);
    expect(zone(s, 'library', 'p2')).toEqual(['Test Ogre']);
  });
  it('negative: no artifact card among the first X cards: exactly X cards go to the graveyard, the Probe stays, the artifact card deeper down stays in the library', () => {
    const s = activateX(board(['Test Bear', 'Test Scroll', 'Test Ogre', 'Test Trinket']), 'Test Probe', 2);
    expect(field(s, 'p1')).toEqual(['Test Probe']);
    expect(zone(s, 'graveyard', 'p2').sort()).toEqual(['Test Bear', 'Test Scroll']);
    expect(zone(s, 'library', 'p2')).toEqual(['Test Ogre', 'Test Trinket']);
  });
  it('negative: X = 0 reveals nothing', () => {
    const s = activateX(board(['Test Trinket', 'Test Bear']), 'Test Probe', 0);
    expect(field(s, 'p1')).toEqual(['Test Probe']);
    expect(zone(s, 'graveyard', 'p2')).toEqual([]);
    expect(zone(s, 'library', 'p2')).toEqual(['Test Trinket', 'Test Bear']);
  });
});

describe('CR 701.17a, 107.3, 608.2c, 614.1a: mill a card, repeated until a creature card or X cards have been put into the graveyard this way', () => {
  const HELM = card('Test Yoke', 'Artifact', '{X}, {T}: Target opponent mills a card, then repeats this process until a creature card or X cards have been put into their graveyard this way, whichever comes first. If one or more creature cards were put into that graveyard this way, sacrifice Test Yoke and put one of them onto the battlefield under your control. X can\'t be 0.');
  const VOID = card('Test Void', 'Enchantment', 'If a card would be put into an opponent\'s graveyard from anywhere, exile it instead.');
  const defs = [HELM, VOID, BEAR, OGRE, TRINKET, SCROLL];
  const board = (library: string[], extra: string[] = []): GameState => scenario([], { defs, p1: { battlefield: ['Test Yoke', ...extra, ...LANDS] }, p2: { library } });
  it('is full; X can\'t be 0', () => {
    expect(full(HELM)).toBe(true);
    expect(full(VOID)).toBe(true);
    const json = JSON.stringify(HELM.faces[0]!.abilities);
    expect(json).toContain('"xMin":1');
    expect(json).toContain('"op":"repeat","times":1,"do":[{"op":"mill","who":{"ref":"target","id":"t0"},"count":1,');
  });
  it('a creature card is the third card and X = 5: three cards are milled, the creature comes under your control, the Yoke is sacrificed', () => {
    const s = activateX(board(['Test Scroll', 'Test Trinket', 'Test Bear', 'Test Ogre', 'Test Scroll']), 'Test Yoke', 5);
    expect(field(s, 'p1')).toEqual(['Test Bear']);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Yoke']);
    expect(zone(s, 'graveyard', 'p2').sort()).toEqual(['Test Scroll', 'Test Trinket']);
    expect(zone(s, 'library', 'p2')).toEqual(['Test Ogre', 'Test Scroll']);
  });
  it('negative: X cards without a creature card: exactly X cards are milled, the Yoke stays', () => {
    const s = activateX(board(['Test Scroll', 'Test Trinket', 'Test Scroll', 'Test Bear']), 'Test Yoke', 2);
    expect(field(s, 'p1')).toEqual(['Test Yoke']);
    expect(zone(s, 'graveyard', 'p2').sort()).toEqual(['Test Scroll', 'Test Trinket']);
    expect(zone(s, 'library', 'p2')).toEqual(['Test Scroll', 'Test Bear']);
  });
  it('CR 614.1a: with "exile it instead" no card is put into the graveyard this way, so the mill goes on until the library is empty (X = 1), and the Yoke stays', () => {
    const s0 = board(['Test Scroll', 'Test Bear', 'Test Trinket'], ['Test Void']);
    const before = plainsIn(s0, 'library', 'p2');
    const s = activateX(s0, 'Test Yoke', 1);
    expect(s.zones.library['p2']!.length).toBe(0);
    expect(s.zones.graveyard['p2']!.length).toBe(0);
    expect(exiled(s).filter((n) => n !== 'Plains')).toEqual(['Test Bear', 'Test Scroll', 'Test Trinket']);
    expect(exiled(s).filter((n) => n === 'Plains').length).toBe(before);
    expect(field(s, 'p1')).toEqual(['Test Void', 'Test Yoke']);
  });
  it('negative: it cannot be activated with X = 0 (no land: only X = 0 could be paid)', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Yoke'] }, p2: { library: ['Test Bear'] } });
    expect(legal(s0, 'p1', 'activate').filter((a) => a.object === on(s0, 'Test Yoke') && a.isMana !== true).length).toBe(0);
  });
});

describe('CR 701.6a, 113.7a, 701.8a: "Counter target activated ability from an artifact source and destroy that artifact if it\'s on the battlefield."', () => {
  const VANDAL = card('Test Vandal', 'Creature — Ouphe', '{0}, Sacrifice Test Vandal: Counter target activated ability from an artifact source and destroy that artifact if it\'s on the battlefield.', '{0}', ['2', '2']);
  const ORB = card('Test Orb', 'Artifact', '{T}: Draw a card.');
  const FLARE = card('Test Flare', 'Artifact', 'Sacrifice Test Flare: Draw a card.');
  const SAGE = card('Test Sage', 'Creature — Wizard', '{T}: Draw a card.', '{0}', ['1', '1']);
  const defs = [VANDAL, ORB, FLARE, SAGE];
  /** p1 passes priority; p2 activates `source`'s ability; p1 answers with the Vandal when it can target it. Returns the state after the stack emptied and whether the Vandal could answer. */
  const play = (source: string): { s: GameState; answered: boolean } => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Vandal'] }, p2: { battlefield: [{ name: source, since: -1 } as never] } });
    let s = pass(s0); // p2 has priority in p1's main phase
    const src = on(s, source, 'p2')!;
    s = act(s, { type: 'activate', player: 'p2', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key });
    for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) s = answer(s, { kind: 'payCost', auto: true });
    s = pass(s); // p2 passes: p1 may respond
    const vandal = on(s, 'Test Vandal')!;
    const mine = legal(s, 'p1', 'activate').filter((a) => a.object === vandal && a.isMana !== true);
    const answered = mine.length > 0;
    if (answered) {
      s = act(s, { type: 'activate', player: 'p1', source: vandal, ability: activatedAbilities(s, s.objects[vandal]!)[0]!.key });
      for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
        const d = s.pending;
        if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: s.zones.stack.find((id) => s.objects[id]!.stack?.kind !== 'spell' && s.objects[id]!.controller === 'p2')! }] });
        else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
        else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, 1) });
        else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
      }
    }
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = pass(s);
    return { s, answered };
  };
  it('is full: the counter destroys the permanent that is the ability\'s source (edh-d-43\'s step)', () => {
    expect(full(VANDAL)).toBe(true);
    expect(JSON.stringify(VANDAL.faces[0]!.abilities)).toContain('"steps":[{"op":"counter","what":{"ref":"target","id":"t0"},"sourceThen":{"filter":{},"do":"destroy"}}]');
  });
  it('an artifact\'s activated ability is countered (no card is drawn) and that artifact is destroyed', () => {
    const { s, answered } = play('Test Orb');
    expect(answered).toBe(true);
    expect(s.zones.hand['p2']!.length).toBe(0);
    expect(on(s, 'Test Orb')).toBeUndefined();
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test Orb']);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Vandal']);
  });
  it('the artifact already left the battlefield (sacrificed as the cost): the ability is still countered, nothing is destroyed', () => {
    const { s, answered } = play('Test Flare');
    expect(answered).toBe(true);
    expect(s.zones.hand['p2']!.length).toBe(0);
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test Flare']);
  });
  it('negative: an activated ability from a creature source is no legal target: the Vandal cannot answer and the card is drawn', () => {
    const { s, answered } = play('Test Sage');
    expect(answered).toBe(false);
    expect(s.zones.hand['p2']!.length).toBe(1);
    expect(on(s, 'Test Vandal')).toBeDefined();
  });
});
