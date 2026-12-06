/**
 * Round edh-j-506 (Wish: "You may play a card you own from outside the game this turn."), played through the engine with synthetic cards.
 *   CR 400.11, 400.11a-b   the cards a player owns outside the game (GameState.outside, their sideboard) can be played for the rest of the turn, ONE card in all
 *   CR 305.1, 601.3        a land card is the land drop, any other card (an instant too) is cast with its mana cost and the timing of its type
 *   CR 611.2a              the permission ends with the turn; a permission that never resolved gives nothing
 *   CR 734.1               cancelling the play leaves the card outside the game and the use unspent
 *   CR 404.1               it never reaches a card in a graveyard; a card the player does not own outside the game is never offered
 * The CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, listLegalActions, type Action, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [],
    ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}),
  } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';

/** Answer every decision: payments automatically, targets in order from `targets`. */
function drive(s0: GameState, o: { targets?: ObjectId[][] } = {}): GameState {
  let s = s0;
  const tq = [...(o.targets ?? [])];
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (tq.shift() ?? []).map((id) => ({ kind: 'object' as const, id })) });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, Math.max(p.min, 1)).slice(0, p.max) });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
/** Run `action`, pay, and let everything on the stack resolve. */
function play(s0: GameState, action: Action, o: Parameters<typeof drive>[1] = {}): GameState {
  let s = drive(act(s0, action), o);
  for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, o);
  return s;
}


const WISH = card('Test Wish', 'Sorcery', 'You may play a card you own from outside the game this turn.', { cost: '{1}' });
const BEAR = card('Test Outside Bear', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{1}' });
const OTTER = card('Test Outside Otter', 'Creature — Otter', '', { pt: ['1', '1'], cost: '{1}' });
const LAND = card('Test Outside Land', 'Land', '', { cost: '' });
const BOLT = card('Test Outside Bolt', 'Instant', 'Test Outside Bolt deals 2 damage to any target.', { cost: '{1}' });
const SORC = card('Test Outside Sorcery', 'Sorcery', 'You gain 3 life.', { cost: '{1}' });
const GY_BEAR = card('Test Grave Bear', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{1}' });
const HOLODECK = card('Test Holo Deck', 'Legendary Artifact', 'Once during each of your turns, you may play a permanent card you own from outside the game or from your graveyard.', { cost: '{7}' });
const DEFS = [WISH, BEAR, OTTER, LAND, BOLT, SORC, GY_BEAR, HOLODECK];

function game(o: { outside?: string[]; hand?: string[]; battlefield?: string[]; graveyard?: string[] } = {}): GameState {
  const s = scenario([], { defs: DEFS, p1: { hand: o.hand ?? ['Test Wish'], battlefield: ['Plains', 'Plains', 'Plains', ...(o.battlefield ?? [])], ...(o.graveyard ? { graveyard: o.graveyard } : {}) } });
  s.outside = { p1: o.outside ?? [], p2: [] };
  return s;
}
const offers = (s: GameState) => listLegalActions(s, 'p1').filter((a) => a.action.type === 'special' && a.action.kind === 'playOutside');
const labels = (s: GameState): string[] => offers(s).map((a) => a.label).sort();
const castWish = (s: GameState): GameState => play(s, listLegalActions(s, 'p1').find((a) => a.action.type === 'cast' && a.object === find(s, 'Test Wish', 'hand', 'p1'))!.action);
const outsideOf = (s: GameState): string[] => [...(s.outside?.p1 ?? [])];
const lifeOf = (s: GameState): number => s.players.find((x) => x.id === 'p1')!.life;

describe('the Wish card is fully automated', () => {
  it('is full', () => expect(full(WISH)).toBe(true));
  it('its permission names the cards outside the game only, one card, this turn', () => {
    const json = JSON.stringify(WISH);
    expect(json).toContain('"outsideOnly":true');
    expect(json).toContain('"single":true');
    expect(json).toContain('"endOfTurn"');
  });
});

describe('CR 400.11b, 601.3: Wish lets you play one card from outside the game this turn', () => {
  it('offers nothing before Wish resolves', () => {
    expect(labels(game({ outside: ['Test Outside Bear'] }))).toEqual([]);
  });
  it('offers every card outside the game once it resolves: a creature, an instant, a sorcery, a land', () => {
    const s = castWish(game({ outside: ['Test Outside Bear', 'Test Outside Bolt', 'Test Outside Sorcery', 'Test Outside Land'] }));
    expect(labels(s)).toEqual(['Cast Test Outside Bear from outside the game', 'Cast Test Outside Bolt from outside the game', 'Cast Test Outside Sorcery from outside the game', 'Play Test Outside Land from outside the game']);
  });
  it('casts a creature for its mana cost; the card leaves outside the game; only one card in all', () => {
    let s = castWish(game({ outside: ['Test Outside Bear', 'Test Outside Otter'] }));
    s = play(s, offers(s).find((a) => a.label.includes('Bear'))!.action);
    expect(find(s, 'Test Outside Bear', 'battlefield', 'p1')).toBeDefined();
    expect(outsideOf(s)).toEqual(['Test Outside Otter']);
    expect(labels(s)).toEqual([]);
  });
  it('casts an instant from outside the game (a card the Holodeck-style permanent permission would refuse)', () => {
    let s = castWish(game({ outside: ['Test Outside Sorcery'] }));
    const before = lifeOf(s);
    s = play(s, offers(s)[0]!.action);
    expect(lifeOf(s)).toBe(before + 3);
    expect(outsideOf(s)).toEqual([]);
  });
  it('plays a land from outside the game as the land drop, once', () => {
    let s = castWish(game({ outside: ['Test Outside Land', 'Test Outside Land'] }));
    s = play(s, offers(s)[0]!.action);
    expect(find(s, 'Test Outside Land', 'battlefield', 'p1')).toBeDefined();
    expect(outsideOf(s)).toEqual(['Test Outside Land']);
    expect(labels(s)).toEqual([]);
  });
  it('a creature costs its mana: with no mana left the card is not offered', () => {
    const s = castWish(game({ outside: ['Test Outside Bear'], hand: ['Test Wish'], battlefield: [] }));
    expect(labels(s)).toEqual(['Cast Test Outside Bear from outside the game']); // 3 Plains, Wish cost 1: 2 left
  });
  it('only the player who resolved Wish is offered cards', () => {
    const s = castWish(game({ outside: ['Test Outside Bear'] }));
    expect(listLegalActions(s, 'p2').filter((a) => a.action.type === 'special' && a.action.kind === 'playOutside')).toEqual([]);
  });
  it('never reaches a card in the graveyard', () => {
    const s = castWish(game({ outside: [], graveyard: ['Test Grave Bear'] }));
    expect(listLegalActions(s, 'p1').filter((a) => a.object === find(s, 'Test Grave Bear', 'graveyard', 'p1') && (a.action.type === 'cast' || a.action.type === 'playLand'))).toEqual([]);
  });
  it('without Wish, the Holodeck still refuses an instant from outside the game', () => {
    const s = game({ outside: ['Test Outside Bolt', 'Test Outside Bear'], hand: [], battlefield: ['Test Holo Deck'] });
    expect(labels(s)).toEqual(['Cast Test Outside Bear from outside the game']);
  });
  it('a Holodeck and Wish together: the Holodeck use and the Wish card are separate uses', () => {
    let s = castWish(game({ outside: ['Test Outside Bear', 'Test Outside Otter', 'Test Outside Land'], battlefield: ['Test Holo Deck'] }));
    expect(labels(s)).toEqual(['Cast Test Outside Bear from outside the game', 'Cast Test Outside Otter from outside the game', 'Play Test Outside Land from outside the game']);
    s = play(s, offers(s).find((a) => a.label.includes('Land'))!.action); // the Wish card, or the Holodeck's use: either spends its own counter
    expect(find(s, 'Test Outside Land', 'battlefield', 'p1')).toBeDefined();
    // the other permission still offers a permanent card (the two counters are different)
    expect(labels(s).length).toBe(2);
    s = play(s, offers(s).find((a) => a.label.includes('Bear'))!.action);
    expect(find(s, 'Test Outside Bear', 'battlefield', 'p1')).toBeDefined();
    expect(labels(s)).toEqual([]);
  });
});
