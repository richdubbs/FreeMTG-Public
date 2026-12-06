/**
 * edh-h-45 (Commander group F, third wave, round edh-h-45): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names and wordings, design 6.10). Alice (p1) controls the card under test. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25, cited from
 * memory: unverified. Scryfall rulings could not be fetched (no network to Scryfall): none is cited.
 *
 *   CR 608.2c, 608.2d, 101.4, 400.7   "Each opponent mills two cards. Then for each opponent, put a creature card from that player's graveyard that was put there from their library
 *                                      this turn onto the battlefield under your control." (The Weaver King)
 *   CR 701.20a, 608.2d, 701.9a, 201.4 "{X}, {T}: Choose a card name. Target opponent reveals X cards at random from their hand. Then that player discards all cards with that name
 *                                      revealed this way." (Nebuchadnezzar)
 *   CR 607.2a, 406.3, 608.2c          "When ~ enters, exile the top two cards of your library face down." / "At the beginning of your upkeep, you may exile all cards from your
 *                                      hand face down. If you do, put all other cards you own exiled with ~ into your hand." / "When you lose control of ~, put all cards exiled
 *                                      with ~ into their owner's graveyard." (Duplicity)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, advanceTo, card, drive, find, full, resolveAll, scenario } from '../r3-cost/support';
import { mpScenario } from '../../m12/rules/helpers';
import { answer } from '../../m3/scenario';

const nameOf = (s: GameState, id: string): string => s.objects[id]!.defId;
const on = (s: GameState, name: string, p?: PlayerId): ObjectId | undefined => s.zones.battlefield.find((id) => nameOf(s, id) === name && (p === undefined || s.objects[id]!.controller === p));
const field = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => nameOf(s, id)).filter((n) => n !== 'Plains').sort();
const zone = (s: GameState, z: 'graveyard' | 'library' | 'hand', p: PlayerId): string[] => s.zones[z][p]!.map((id) => nameOf(s, id)).filter((n) => n !== 'Plains').sort();
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id)).filter((n) => n !== 'Plains').sort();

const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{0}', ['4', '4']);
const IMP = card('Test Imp', 'Creature — Imp', '', '{0}', ['1', '1']);
const TRINKET = card('Test Trinket', 'Artifact', '');

describe('CR 608.2c, 608.2d, 101.4: "{T}: Each opponent mills two cards. Then for each opponent, put a creature card from that player\'s graveyard that was put there from their library this turn onto the battlefield under your control."', () => {
  const LOOM = card('Test Loom', 'Artifact', '{T}: Each opponent mills two cards. Then for each opponent, put a creature card from that player\'s graveyard that was put there from their library this turn onto the battlefield under your control.');
  const defs = [LOOM, BEAR, OGRE, IMP, TRINKET];
  /** p1 activates; each choice offered is answered with the card named in `take` when it is offered, else the first option. Returns the state and what was offered to whom. */
  const run = (s0: GameState, take: string[] = []): { s: GameState; asked: { player: string; options: string[] }[] } => {
    const loom = on(s0, 'Test Loom')!;
    let s = act(s0, { type: 'activate', player: 'p1', source: loom, ability: activatedAbilities(s0, s0.objects[loom]!)[0]!.key });
    const asked: { player: string; options: string[] }[] = [];
    for (let i = 0; i < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'chooseObjects') {
        const options = d.options.map((id) => nameOf(s, id)).sort();
        asked.push({ player: d.player, options });
        const want = d.options.find((id) => take.includes(nameOf(s, id))) ?? d.options[0]!;
        s = answer(s, { kind: 'chooseObjects', ids: [want] });
      } else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else s = act(s, { type: 'pass', player: d.player });
    }
    return { s, asked };
  };
  it('is full', () => expect(full(LOOM)).toBe(true));
  it('four players: you choose one creature card milled this turn from each opponent\'s graveyard (a noncreature card and an older creature card are not offered); they enter under your control', () => {
    const s0 = mpScenario({ defs, zones: {
      p1: { battlefield: ['Test Loom'] },
      p2: { library: ['Test Bear', 'Test Ogre'], graveyard: ['Test Imp'] }, // both milled cards are creatures; the Imp was there before
      p3: { library: ['Test Trinket', 'Test Imp'] }, // one creature, one artifact
      p4: { library: ['Test Trinket', 'Test Trinket'], graveyard: ['Test Ogre'] }, // no creature milled: nothing from p4
    } });
    const { s, asked } = run(s0, ['Test Ogre']);
    expect(asked.every((a) => a.player === 'p1')).toBe(true);
    expect(asked.map((a) => a.options)).toContainEqual(['Test Bear', 'Test Ogre']);
    expect(asked.some((a) => a.options.includes('Test Trinket'))).toBe(false);
    expect(field(s, 'p1')).toEqual(['Test Imp', 'Test Loom', 'Test Ogre']);
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test Bear', 'Test Imp']);
    expect(zone(s, 'graveyard', 'p3')).toEqual(['Test Trinket']);
    expect(zone(s, 'graveyard', 'p4')).toEqual(['Test Ogre', 'Test Trinket', 'Test Trinket']);
  });
  it('negative: a creature card that was already in the graveyard, or put there from the battlefield this turn, does not count; your own graveyard is never used', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Loom'], graveyard: ['Test Bear'], library: ['Test Ogre'] }, p2: { library: ['Test Trinket', 'Test Trinket'], graveyard: ['Test Ogre'] } });
    const { s, asked } = run(s0);
    expect(asked).toEqual([]);
    expect(field(s, 'p1')).toEqual(['Test Loom']);
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test Ogre', 'Test Trinket', 'Test Trinket']);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Bear']);
  });
});

describe('CR 607.2a, 406.3, 608.2c: the hand swapped with the other cards exiled with the object; the lose-control ability reads the same cards', () => {
  const MASK = card('Test Twinmask', 'Enchantment', 'When Test Twinmask enters, exile the top two cards of your library face down.\nAt the beginning of your upkeep, you may exile all cards from your hand face down. If you do, put all other cards you own exiled with Test Twinmask into your hand.\nWhen you lose control of Test Twinmask, put all cards exiled with Test Twinmask into their owner\'s graveyard.', '{0}');
  const WRECK = card('Test Wreck', 'Instant', 'Destroy target enchantment.');
  const defs = [MASK, BEAR, OGRE, IMP, TRINKET, WRECK];
  const start = (hand: string[]): GameState => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Twinmask', ...hand], library: ['Test Bear', 'Test Ogre', 'Test Trinket'] }, p2: {} });
    return resolveAll(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Twinmask', 'hand', 'p1') })));
  };
  /** To p1's next upkeep (turn 3); the trigger is answered with `yes`. */
  const upkeep = (s0: GameState, yes: boolean): GameState => {
    let s = advanceTo(s0, 3, 'upkeep');
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else s = act(s, { type: 'pass', player: d.player });
    }
    return s;
  };
  it('is full: every exiling ability of the face is linked', () => {
    expect(full(MASK)).toBe(true);
    const json = JSON.stringify(MASK.faces[0]!.abilities);
    expect((json.match(/"link":"exiled"/g) ?? []).length).toBeGreaterThanOrEqual(4); // two producers and two readers
  });
  it('entering exiles the top two cards face down; at your upkeep the hand goes to exile face down and the two other cards come to your hand', () => {
    const s1 = start(['Test Imp']);
    expect(exiled(s1)).toEqual(['Test Bear', 'Test Ogre']);
    expect(s1.zones.exile.every((id) => s1.objects[id]!.faceDown)).toBe(true);
    const s = upkeep(s1, true);
    // turn 2 (p2's) and the draw of turn 3 have not changed p1's hand yet at the upkeep: the Imp is exiled, the Bear and the Ogre come back
    expect(zone(s, 'hand', 'p1')).toEqual(['Test Bear', 'Test Ogre']);
    expect(exiled(s)).toEqual(['Test Imp']);
    expect(s.zones.exile.filter((id) => nameOf(s, id) === 'Test Imp').every((id) => s.objects[id]!.faceDown)).toBe(true);
  });
  it('negative: declining leaves everything where it is', () => {
    const s = upkeep(start(['Test Imp']), false);
    expect(zone(s, 'hand', 'p1')).toEqual(['Test Imp']);
    expect(exiled(s)).toEqual(['Test Bear', 'Test Ogre']);
  });
  it('an empty hand: nothing is exiled, so "if you do" is not met and the exiled cards stay (edh-d-104\'s reading of Moonring Mirror, unchanged here; no ruling could be fetched)', () => {
    const s = upkeep(start([]), true);
    expect(zone(s, 'hand', 'p1')).toEqual([]);
    expect(exiled(s)).toEqual(['Test Bear', 'Test Ogre']);
  });
  it('when it leaves the battlefield (you lose control of it) the cards exiled with it go to their owner\'s graveyard', () => {
    const s1 = start([]);
    const s0 = scenario([], { defs, p1: { hand: ['Test Twinmask', 'Test Wreck'], library: ['Test Bear', 'Test Ogre', 'Test Trinket'] }, p2: {} });
    let s = resolveAll(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Twinmask', 'hand', 'p1') })));
    expect(exiled(s)).toEqual(exiled(s1));
    s = resolveAll(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Wreck', 'hand', 'p1') }), { targets: [[{ kind: 'object', id: on(s, 'Test Twinmask')! }]] }));
    expect(on(s, 'Test Twinmask')).toBeUndefined();
    expect(exiled(s)).toEqual([]);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Bear', 'Test Ogre', 'Test Twinmask', 'Test Wreck']);
  });
});

describe('CR 701.20a, 608.2d, 701.9a: "{X}, {T}: Choose a card name. Target opponent reveals X cards at random from their hand. Then that player discards all cards with that name revealed this way."', () => {
  const SEER = card('Test Seer', 'Artifact', '{X}, {T}: Choose a card name. Target opponent reveals X cards at random from their hand. Then that player discards all cards with that name revealed this way.');
  const defs = [SEER, BEAR, OGRE, IMP];
  /** p1 activates with X, names `name`, targets p2; the stack empties. */
  const run = (hand: string[], x: number, name: string, seed = 's'): GameState => {
    const s0 = scenario([], { defs, seed, p1: { battlefield: ['Test Seer', 'Plains', 'Plains', 'Plains', 'Plains'] }, p2: { hand } });
    const seer = on(s0, 'Test Seer')!;
    let s = act(s0, { type: 'activate', player: 'p1', source: seer, ability: activatedAbilities(s0, s0.objects[seer]!)[0]!.key });
    for (let i = 0; i < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: x });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((y) => y.id) });
      else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return s;
  };
  it('is full', () => expect(full(SEER)).toBe(true));
  it('X = 3 over a hand of three: every card is revealed, the two with the chosen name are discarded, the other stays', () => {
    const s = run(['Test Bear', 'Test Ogre', 'Test Bear'], 3, 'Test Bear');
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test Bear', 'Test Bear']);
    expect(zone(s, 'hand', 'p2')).toEqual(['Test Ogre']);
  });
  it('X larger than the hand: the whole hand is revealed (CR 608.2d: as many as possible)', () => {
    const s = run(['Test Bear', 'Test Ogre'], 4, 'Test Ogre');
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test Ogre']);
    expect(zone(s, 'hand', 'p2')).toEqual(['Test Bear']);
  });
  it('X = 1 over a hand with one named card among three: only a revealed card can be discarded (over some seeds the named card is sometimes missed, and never two cards go)', () => {
    const results = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((seed) => zone(run(['Test Bear', 'Test Ogre', 'Test Imp'], 1, 'Test Bear', seed), 'graveyard', 'p2'));
    for (const r of results) expect(r.length).toBeLessThanOrEqual(1);
    expect(results.some((r) => r.length === 0)).toBe(true);
    expect(results.some((r) => r.length === 1 && r[0] === 'Test Bear')).toBe(true);
  });
  it('negative: a name no revealed card has: nothing is discarded; X = 0: nothing is revealed or discarded', () => {
    expect(zone(run(['Test Bear', 'Test Ogre'], 2, 'Test Imp'), 'hand', 'p2')).toEqual(['Test Bear', 'Test Ogre']);
    expect(zone(run(['Test Bear', 'Test Bear'], 0, 'Test Bear'), 'hand', 'p2')).toEqual(['Test Bear', 'Test Bear']);
  });
});
