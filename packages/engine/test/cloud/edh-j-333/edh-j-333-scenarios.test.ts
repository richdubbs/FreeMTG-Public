/**
 * edh-j-333 (Commander replacement worker, round edh-j-333): the round's readings played through the engine with synthetic cards (invented names, design 6.10).
 * CR cites from memory (unverified).
 *
 *   CR 404.1, 601.3, 609.4b  "Whenever ~ deals combat damage to a player, you may cast a creature spell from that player's graveyard this turn, and you may spend mana as though it
 *                            were mana of any color to cast that spell." (Whispersteel Dagger): one creature spell, from the graveyard of the player that was dealt damage
 *   CR 118.9, 702.62a    "{T}: You may cast a spell with suspend from your hand. If you do, pay its suspend cost rather than its mana cost. Activate only as a sorcery." (The Face of Boe)
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState } from '../../../src/index';
import { act, activations, answer, card, drive, find, full, lifeOf, passBoth, resolveAll, scenario } from '../r3-cost/support';
import { pass } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;

describe('"Whenever ~ deals combat damage to a player, you may cast a creature spell from that player\'s graveyard this turn, and you may spend mana as though it were mana of any color to cast that spell."', () => {
  const HUNTER = card('Test Grave Hunter', 'Creature — Rogue', 'Whenever this creature deals combat damage to a player, you may cast a creature spell from that player\'s graveyard this turn, and you may spend mana as though it were mana of any color to cast that spell.', '{0}', ['1', '1']);
  const THEIR_BEAR = card('Test Their Bear', 'Creature — Bear', '', '{U}', ['2', '2'], ['U']);
  const THEIR_OX = card('Test Their Ox', 'Creature — Ox', '', '{G}', ['3', '3'], ['G']);
  const THEIR_BOLT = card('Test Their Bolt', 'Instant', 'You gain 5 life.', '{0}');
  const OWN_BEAR = card('Test Own Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const THIRD_BEAR = card('Test Third Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const defs = [HUNTER, THEIR_BEAR, THEIR_OX, THEIR_BOLT, OWN_BEAR, THIRD_BEAR];
  const board = (): GameState => scenario(['Mountain'], {
    defs, p1: { battlefield: ['Test Grave Hunter', 'Mountain'], graveyard: ['Test Own Bear'] }, p2: { graveyard: ['Test Their Bear', 'Test Their Ox', 'Test Their Bolt'] },
  });
  /** p1 attacks p2 with the hunter (unblocked) and the damage trigger resolves; returns the state in main phase 2. */
  const afterHit = (s0: GameState): GameState => {
    const hunter = find(s0, 'Test Grave Hunter', 'battlefield');
    let s = s0;
    for (let i = 0; i < 60 && s.turn.step !== 'main2'; i++) {
      const d = s.pending!;
      if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: hunter, defender: 'p2' }] });
      else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    return s;
  };
  const castable = (s: GameState, name: string): boolean =>
    legalActions(s, 'p1').some((a) => a.kind === 'cast' && a.object !== undefined && nameOf(s, a.object) === name && s.objects[a.object]!.zone === 'graveyard');
  const castFromGy = (s: GameState, name: string): GameState => {
    const id = (s.zones.graveyard['p2']!.concat(s.zones.graveyard['p1']!)).find((x) => nameOf(s, x) === name)!;
    return passBoth(drive(act(s, { type: 'cast', player: 'p1', card: id })));
  };
  it('is fully automated', () => expect(full(HUNTER)).toBe(true));
  it('before the damage nothing in a graveyard can be cast', () => {
    const s = board();
    expect(castable(s, 'Test Their Bear')).toBe(false);
    expect(castable(s, 'Test Own Bear')).toBe(false);
  });
  it('after the damage: a creature card of the damaged player\'s graveyard can be cast; their instant, and the creature in your own graveyard, cannot', () => {
    const s = afterHit(board());
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(19);
    expect(castable(s, 'Test Their Bear')).toBe(true);
    expect(castable(s, 'Test Their Ox')).toBe(true);
    expect(castable(s, 'Test Their Bolt')).toBe(false);
    expect(castable(s, 'Test Own Bear')).toBe(false);
  });
  it('it can be paid with mana of another color (a blue spell with a Mountain), and only one spell may be cast', () => {
    let s = afterHit(board());
    s = castFromGy(s, 'Test Their Bear');
    expect(find(s, 'Test Their Bear', 'battlefield')).toBeDefined();
    expect(s.objects[find(s, 'Test Their Bear', 'battlefield')]!.controller).toBe('p1');
    expect(castable(s, 'Test Their Ox')).toBe(false);
  });
  it('without the permission a blue creature card is not castable from the graveyard at all, so the any-color rider is part of the permission', () => {
    const s = board();
    expect(legalActions(s, 'p1').some((a) => a.kind === 'cast' && a.object !== undefined && nameOf(s, a.object) === 'Test Their Bear')).toBe(false);
  });
  it('the permission ends with the turn', () => {
    let s = afterHit(board());
    for (let i = 0; i < 80 && !(s.turn.activePlayer === 'p1' && s.turn.number >= 3 && s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.zones.stack.length === 0); i++) {
      const d = s.pending!;
      if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    expect(castable(s, 'Test Their Bear')).toBe(false);
  });
});

describe('"{T}: You may cast a spell with suspend from your hand. If you do, pay its suspend cost rather than its mana cost. Activate only as a sorcery." (CR 118.9, 702.62a; The Face of Boe)', () => {
  const FACE = card('Test Time Door', 'Artifact', '{T}: You may cast a spell with suspend from your hand. If you do, pay its suspend cost rather than its mana cost. Activate only as a sorcery.', '{0}');
  const SUS = card('Test Slow Gift', 'Sorcery', 'Suspend 2\u2014{R}\nYou gain 3 life.', '{4}{R}');
  const PLAIN = card('Test Plain Gift', 'Sorcery', 'You gain 7 life.', '{0}');
  const defs = [FACE, SUS, PLAIN];
  const board = (lands: string[]): GameState => scenario(['Mountain'], { defs, p1: { battlefield: ['Test Time Door', ...lands], hand: ['Test Slow Gift', 'Test Plain Gift'] } });
  const use = (s: GameState, ids?: string[]): GameState => {
    const a = activations(s, 'Test Time Door')[0]!;
    return resolveAll(drive(act(s, a.action as never)), ids === undefined ? {} : { objects: [ids] });
  };
  it('is fully automated', () => expect(full(FACE)).toBe(true));
  it('the suspend card is cast for its suspend cost ({R}), not its mana cost ({4}{R}), and resolves', () => {
    const s0 = board(['Mountain']);
    const gift = find(s0, 'Test Slow Gift', 'hand');
    const s = use(s0, [gift]);
    expect(lifeOf(s)).toBe(23);
    expect(find(s, 'Test Slow Gift', 'graveyard')).toBeDefined();
  });
  it('only the suspend card is offered; a card without suspend is not, and choosing nothing casts nothing', () => {
    const s0 = board(['Mountain']);
    const a = activations(s0, 'Test Time Door')[0]!;
    const asked = drive(act(s0, a.action as never)) && passBoth(act(s0, a.action as never));
    expect(asked.pending?.kind === 'chooseObjects' ? asked.pending.options.map((o) => nameOf(asked, String(typeof o === 'string' ? o : (o as { id: string }).id))) : []).toEqual(['Test Slow Gift']);
    const s = use(s0, []);
    expect(lifeOf(s)).toBe(20);
    expect(find(s, 'Test Slow Gift', 'hand')).toBeDefined();
    expect(find(s, 'Test Plain Gift', 'hand')).toBeDefined();
  });
  it('without the mana for the suspend cost the card is not cast', () => {
    const s0 = board([]);
    const gift = find(s0, 'Test Slow Gift', 'hand');
    const s = use(s0, [gift]);
    expect(lifeOf(s)).toBe(20);
  });
});
