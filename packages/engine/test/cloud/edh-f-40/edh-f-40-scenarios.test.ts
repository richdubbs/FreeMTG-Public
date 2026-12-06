/**
 * Group F, round edh-f-40: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler, in
 * 4-player games (Alice, p1, is the active player of turn 1). Each group has its negative cases. CR cites are from memory (unverified).
 *
 *   CR 115.1, 608.2c-d, 701.21a   "Choose two target creatures controlled by the same player. Their controller chooses and sacrifices one of them. Return the other to its owner's
 *                                 hand." (Barrin's Spite)
 *   CR 115.1, 401.4, 404.1, 603.7  "Put up to four target basic land cards from a player's graveyard on top of their library in any order. That player draws a card at the beginning of
 *                                 the next turn's upkeep." (Lodestone Bauble)
 *   CR 608.2c, 400.7, 603.7        "Return target creature card from your graveyard to the battlefield. That creature gains haste. Return it to your hand at the beginning of the next
 *                                 end step. / You may put a creature card from your hand onto the battlefield. That creature gains haste. Its controller sacrifices it at the
 *                                 beginning of the next end step." (Cauldron Dance)
 *   CR 115.1, 608.2c-d             "Choose up to four target cards in your graveyard. If you control a Bolas planeswalker, return those cards to your hand. Otherwise, an opponent
 *                                 chooses two of them. Leave the chosen cards in your graveyard and put the rest into your hand. Exile ~." (Deliver Unto Evil)
 *   CR 115.1, 608.2c-d, 603.7     "Choose up to two target creature cards in your graveyard. An opponent chooses one of them. Return that card to your hand. Return the other to the
 *                                 battlefield under your control. It gains haste. Exile it at the beginning of the next end step." (Wake to Slaughter)
 */
import { describe, expect, it } from 'vitest';
import { card, find, full } from '../r4-cost/support';
import { getChars, type GameState } from '../../../src/index';
import { act as mpAct, answer, mpScenario } from '../../m12/rules/helpers';

interface Drive { yes?: boolean; target?: string; targets?: string[]; seen?: string[][]; pick?: string; picks?: string[] }
/** Resolve a four-player stack: costs are paid automatically, yes/no takes `yes` (default yes), a target is the card named `target` or the next name of `targets` ('' takes none; the first candidate otherwise). */
function resolve(s0: GameState, d: Drive = {}): GameState {
  let s = s0;
  for (let i = 0; i < 300 && (s.zones.stack.length > 0 || (s.pending != null && s.pending.kind !== 'priority')); i++) {
    const p = s.pending!;
    if (p.kind === 'priority') { s = mpAct(s, { type: 'pass', player: p.player }); continue; }
    if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    if (p.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes: d.yes ?? true }); continue; }
    if (p.kind === 'chooseObjects' && d.picks !== undefined) { s = answer(s, { kind: 'chooseObjects', ids: p.options.filter((id) => d.picks!.includes(s.objects[id]!.defId)) }); continue; }
    if (p.kind === 'chooseObjects') { const want = p.options.find((id) => s.objects[id]!.defId === d.pick) ?? p.options[0]!; s = answer(s, { kind: 'chooseObjects', ids: d.pick === '' ? [] : [want] }); continue; } // pick '' takes none
    if (p.kind === 'chooseTargets') {
      const ids = p.objects;
      d.seen?.push(ids.map((id) => s.objects[id]!.defId).sort());
      const want = d.targets !== undefined ? d.targets.shift() : d.target;
      if (want !== undefined && p.players.includes(want)) { s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: want }] as never }); continue; }
      const id = want === '' ? undefined : ids.find((x) => s.objects[x]!.defId === want) ?? ids[0];
      s = answer(s, { kind: 'chooseTargets', targets: (id === undefined ? [] : [{ kind: 'object', id }]) as never });
      continue;
    }
    if (p.kind === 'chooseOption') { s = answer(s, { kind: 'chooseOption', ids: [p.options[0]!.id] }); continue; } // "Choose an opponent."
    if (p.kind === 'order') { s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) }); continue; } // the owner arranges the cards (CR 401.4)
    throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const life = (s: GameState, p = 'p1'): number => s.players.find((x) => x.id === p)!.life;
const zoneOf = (s: GameState, name: string): string[] => Object.values(s.objects).filter((o) => o.defId === name).map((o) => o.zone).sort();
const castNamed = (s: GameState, name: string, d: Drive = {}): GameState => resolve(mpAct(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), d);

const where = (s: GameState, name: string): string => { const o = Object.values(s.objects).find((x) => x.defId === name)!; return o.zone === 'battlefield' ? `battlefield ${o.controller}` : `${o.zone} ${o.owner}`; };
/** Cast `name`; its targets are the given objects (the engine asks for the whole target group at once). */
const castAt = (s0: GameState, name: string, ids: string[], d: Drive = {}): GameState => {
  let s = mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: ids.map((id) => ({ kind: 'object', id })) as never });
  return resolve(s, d);
};
const idOf = (s: GameState, name: string): string => Object.values(s.objects).find((x) => x.defId === name)!.id;

describe('CR 115.1, 608.2c-d, 701.21a: "Choose two target creatures controlled by the same player. Their controller chooses and sacrifices one of them. Return the other to its owner\'s hand." (Barrin\'s Spite)', () => {
  const SPITE = card('Test Spite', 'Sorcery', 'Choose two target creatures controlled by the same player. Their controller chooses and sacrifices one of them. Return the other to its owner\'s hand.', '{0}');
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}', ['3', '5']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{2}', ['2', '2']);
  const WOLF = card('Test Wolf', 'Creature — Wolf', '', '{2}', ['2', '2']);
  const defs = [SPITE, OGRE, BEAR, WOLF];
  it('is full: the controller\'s choice among the two targets, its sacrifice, the return of the other', () => {
    expect(full(SPITE)).toBe(true);
    expect(JSON.stringify(SPITE.faces)).toContain('{"op":"sacrifice","what":{"ref":"bound","name":"chosen"},"byControllers":true},{"op":"move","what":{"ref":"each","filter":{"is":{"ref":"target","id":"t0"},"not":{"is":{"ref":"bound","name":"chosen"}}}},"to":{"zone":"hand"}}');
  });
  it('the opponent who controls both chooses the Bear: it is sacrificed and the Ogre returns to its owner\'s hand', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Spite'] }, p2: { battlefield: ['Test Ogre', 'Test Bear'] } } });
    const s = castAt(s0, 'Test Spite', [idOf(s0, 'Test Ogre'), idOf(s0, 'Test Bear')], { pick: 'Test Bear' });
    expect([where(s, 'Test Bear'), where(s, 'Test Ogre')]).toEqual(['graveyard p2', 'hand p2']);
  });
  it('the other choice: the Ogre is sacrificed and the Bear returns', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Spite'] }, p2: { battlefield: ['Test Ogre', 'Test Bear'] } } });
    const s = castAt(s0, 'Test Spite', [idOf(s0, 'Test Ogre'), idOf(s0, 'Test Bear')], { pick: 'Test Ogre' });
    expect([where(s, 'Test Bear'), where(s, 'Test Ogre')]).toEqual(['hand p2', 'graveyard p2']);
  });
  it('negative: two creatures of different players are no legal pair; with only one creature on a side the spell cannot be cast', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Spite'] }, p2: { battlefield: ['Test Ogre'] }, p3: { battlefield: ['Test Bear'] } } });
    expect(() => castAt(s0, 'Test Spite', [idOf(s0, 'Test Ogre'), idOf(s0, 'Test Bear')])).toThrow();
  });
});

describe('CR 115.1, 608.2c-d, 603.7: "Choose up to two target creature cards in your graveyard. An opponent chooses one of them. Return that card to your hand. Return the other to the battlefield under your control. It gains haste. Exile it at the beginning of the next end step." (Wake to Slaughter)', () => {
  const WAKE = card('Test Wake', 'Sorcery', 'Choose up to two target creature cards in your graveyard. An opponent chooses one of them. Return that card to your hand. Return the other to the battlefield under your control. It gains haste. Exile it at the beginning of the next end step.', '{0}');
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}', ['3', '5']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{2}', ['2', '2']);
  const defs = [WAKE, OGRE, BEAR];
  const toEnd = (s0: GameState): GameState => {
    let s = s0;
    for (let i = 0; i < 200 && s.turn.number === s0.turn.number && s.turn.step !== 'cleanup'; i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = mpAct(s, { type: 'pass', player: p.player });
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return s;
  };
  it('is full: the other card is the one that gains haste and is exiled', () => {
    expect(full(WAKE)).toBe(true);
    expect(JSON.stringify(WAKE.faces)).toContain('"to":{"zone":"battlefield","controller":{"ref":"you"}},"as":"woken"}');
  });
  it('the opponent chooses the Bear: it returns to your hand; the Ogre enters under your control with haste and is exiled at the next end step', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Wake'], graveyard: ['Test Ogre', 'Test Bear'] } } });
    const s = castAt(s0, 'Test Wake', [idOf(s0, 'Test Ogre'), idOf(s0, 'Test Bear')], { pick: 'Test Bear' });
    expect([where(s, 'Test Bear'), where(s, 'Test Ogre')]).toEqual(['hand p1', 'battlefield p1']);
    const ogre = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Ogre')!;
    expect(getChars(s, ogre).keywords.some((k) => k.keyword === 'haste')).toBe(true);
    expect(where(toEnd(s), 'Test Ogre')).toBe('exile p1');
  });
  it('one target only: the opponent can only choose it, it returns to your hand and nothing enters the battlefield', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Wake'], graveyard: ['Test Ogre', 'Test Bear'] } } });
    const s = castAt(s0, 'Test Wake', [idOf(s0, 'Test Ogre')]);
    expect([where(s, 'Test Ogre'), where(s, 'Test Bear')]).toEqual(['hand p1', 'graveyard p1']);
  });
  it('no target ("up to two"): nothing happens', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Wake'], graveyard: ['Test Ogre', 'Test Bear'] } } });
    const s = castAt(s0, 'Test Wake', []);
    expect([where(s, 'Test Ogre'), where(s, 'Test Bear')]).toEqual(['graveyard p1', 'graveyard p1']);
  });
});

describe('CR 115.1, 401.4, 404.1, 603.7: "Put up to four target basic land cards from a player\'s graveyard on top of their library in any order. That player draws a card at the beginning of the next turn\'s upkeep." (Lodestone Bauble)', () => {
  const BAUBLE = card('Test Bauble', 'Artifact', '{T}: Put up to four target basic land cards from a player\'s graveyard on top of their library in any order. That player draws a card at the beginning of the next turn\'s upkeep.', '{0}');
  const MEADOW = card('Test Meadow', 'Basic Land — Plains', '', '');
  const GLADE = card('Test Glade', 'Basic Land — Forest', '', '');
  const TOWER = card('Test Tower', 'Land', '{T}: Add {C}.', '');
  const defs = [BAUBLE, MEADOW, GLADE, TOWER];
  const ids = (s: GameState, name: string, p: string): string[] => s.zones.graveyard[p]!.filter((id) => s.objects[id]!.defId === name);
  const use = (s0: GameState, targets: string[]): GameState => {
    const src = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === 'Test Bauble')!;
    let s = mpAct(s0, { type: 'activate', player: 'p1', source: src, ability: 'p:0:0' } as never);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: targets.map((id) => ({ kind: 'object', id })) as never });
    return resolve(s);
  };
  /** Play on to the first main phase of the next turn (p2's). */
  const nextMain = (s0: GameState): GameState => {
    let s = s0;
    for (let i = 0; i < 300 && !(s.turn.number > s0.turn.number && s.turn.step === 'main1' && s.zones.stack.length === 0); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = mpAct(s, { type: 'pass', player: p.player });
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return s;
  };
  const top = (s: GameState, p: string, n: number): string[] => s.zones.library[p]!.slice(0, n).map((id) => s.objects[id]!.defId).sort();
  it('is full: the targets are cards of ONE graveyard; their owner draws at the next turn\'s upkeep', () => {
    expect(full(BAUBLE)).toBe(true);
    const j = JSON.stringify(BAUBLE.faces);
    expect(j).toContain('"zone":"graveyard"},"sameOwner":true');
    expect(j).toContain('"do":[{"op":"draw","who":{"ref":"ownerOf","object":{"ref":"target","id":"t0"}},"count":1}]');
  });
  it('two basic land cards of p2\'s graveyard go on top of p2\'s library; p2 draws one more card in the next turn (its upkeep)', () => {
    const s0 = mpScenario({ defs, zones: { p1: { battlefield: ['Test Bauble'] }, p2: { graveyard: ['Test Meadow', 'Test Glade', 'Test Tower'] } } });
    const s = use(s0, [...ids(s0, 'Test Meadow', 'p2'), ...ids(s0, 'Test Glade', 'p2')]);
    expect([top(s, 'p2', 2), s.zones.graveyard['p2']!.map((id) => s.objects[id]!.defId)]).toEqual([['Test Glade', 'Test Meadow'], ['Test Tower']]);
    const after = nextMain(s);
    expect(after.zones.hand['p2']!.map((id) => after.objects[id]!.defId).sort()).toEqual(['Test Glade', 'Test Meadow']); // the delayed draw and the turn's own draw
  });
  it('no target ("up to four"): nothing moves and nobody draws an extra card', () => {
    const s0 = mpScenario({ defs, zones: { p1: { battlefield: ['Test Bauble'] }, p2: { graveyard: ['Test Meadow'] } } });
    const after = nextMain(use(s0, []));
    expect([after.zones.graveyard['p2']!.length, after.zones.hand['p2']!.length, after.zones.hand['p1']!.length, after.zones.hand['p3']!.length]).toEqual([1, 1, 1, 0]);
  });
  it('negative: with basic land cards in two graveyards you first choose whose cards to target; then only that player\'s basic land cards are candidates (not the nonbasic land, not the other player\'s)', () => {
    const s0 = mpScenario({ defs, zones: { p1: { battlefield: ['Test Bauble'] }, p2: { graveyard: ['Test Meadow', 'Test Tower'] }, p3: { graveyard: ['Test Glade'] } } });
    const src = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === 'Test Bauble')!;
    const whose = mpAct(s0, { type: 'activate', player: 'p1', source: src, ability: 'p:0:0' } as never);
    if (whose.pending?.kind !== 'chooseOption') throw new Error(`no choice of a player: ${JSON.stringify(whose.pending).slice(0, 200)}`);
    expect(whose.pending.options.map((o) => o.id)).toEqual(['p2', 'p3']);
    const asked = answer(whose, { kind: 'chooseOption', ids: ['p2'] });
    if (asked.pending?.kind !== 'chooseTargets') throw new Error('no target decision');
    expect(asked.pending.objects.map((id) => asked.objects[id]!.defId)).toEqual(['Test Meadow']);
  });
});

describe('CR 608.2c, 400.7, 603.7: "Return target creature card from your graveyard to the battlefield. That creature gains haste. Return it to your hand at the beginning of the next end step. / You may put a creature card from your hand onto the battlefield. That creature gains haste. Its controller sacrifices it at the beginning of the next end step." (Cauldron Dance)', () => {
  const DANCE = card('Test Dance', 'Instant', 'Return target creature card from your graveyard to the battlefield. That creature gains haste. Return it to your hand at the beginning of the next end step.\nYou may put a creature card from your hand onto the battlefield. That creature gains haste. Its controller sacrifices it at the beginning of the next end step.', '{0}');
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}', ['3', '5']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{2}', ['2', '2']);
  const defs = [DANCE, OGRE, BEAR];
  const hasty = (s: GameState, name: string): boolean => { const id = s.zones.battlefield.find((x) => s.objects[x]!.defId === name); return id !== undefined && getChars(s, id).keywords.some((k) => k.keyword === 'haste'); };
  const toEnd = (s0: GameState): GameState => {
    let s = s0;
    for (let i = 0; i < 300 && s.turn.number === s0.turn.number && s.turn.step !== 'cleanup'; i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = mpAct(s, { type: 'pass', player: p.player });
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, 1) });
      else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 200)}`);
    }
    return s;
  };
  const play = (pick: string): GameState => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Dance', 'Test Bear'], graveyard: ['Test Ogre'] } } });
    return castAt(s0, 'Test Dance', [idOf(s0, 'Test Ogre')], { pick });
  };
  it('is full: each "that creature" is the creature its own paragraph put onto the battlefield', () => {
    expect(full(DANCE)).toBe(true);
    const j = JSON.stringify(DANCE.faces);
    expect(j).toContain('"affects":{"ref":"bound","name":"moved"}');
    expect(j).toContain('"affects":{"ref":"bound","name":"put"}');
    expect(j).toContain('"do":[{"op":"sacrificeChoice","who":{"ref":"controllerOf","object":{"ref":"bound","name":"put"}},"filter":{"is":{"ref":"bound","name":"put"}},"count":1}]');
  });
  it('both creatures enter with haste; at the next end step the first returns to your hand and the second is sacrificed', () => {
    const s = play('Test Bear');
    expect([where(s, 'Test Ogre'), where(s, 'Test Bear'), hasty(s, 'Test Ogre'), hasty(s, 'Test Bear')]).toEqual(['battlefield p1', 'battlefield p1', true, true]);
    const end = toEnd(s);
    expect([where(end, 'Test Ogre'), where(end, 'Test Bear')]).toEqual(['hand p1', 'graveyard p1']);
  });
  it('"you may": with no card put from your hand only the first part happens', () => {
    const s = play('');
    expect([where(s, 'Test Ogre'), where(s, 'Test Bear'), hasty(s, 'Test Ogre')]).toEqual(['battlefield p1', 'hand p1', true]);
    const end = toEnd(s);
    expect([where(end, 'Test Ogre'), where(end, 'Test Bear')]).toEqual(['hand p1', 'hand p1']);
  });
});

describe('CR 115.1, 608.2c-d: "Choose up to four target cards in your graveyard. If you control a Forest, return those cards to your hand. Otherwise, an opponent chooses two of them. Leave the chosen cards in your graveyard and put the rest into your hand. Exile ~." (Deliver Unto Evil)', () => {
  const DELIVER = card('Test Deliver', 'Sorcery', 'Choose up to four target cards in your graveyard. If you control a Forest, return those cards to your hand. Otherwise, an opponent chooses two of them. Leave the chosen cards in your graveyard and put the rest into your hand. Exile Test Deliver.', '{0}');
  const GROVE = card('Test Grove', 'Land — Forest', '', '');
  const names = ['Test Alpha', 'Test Beta', 'Test Gamma', 'Test Delta'];
  const cards = names.map((n) => card(n, 'Artifact', '', '{1}'));
  const defs = [DELIVER, GROVE, ...cards];
  const go = (targets: string[], forest: boolean, picks?: string[]): GameState => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Deliver'], graveyard: names, battlefield: forest ? ['Test Grove'] : [] } } });
    return castAt(s0, 'Test Deliver', targets.map((n) => idOf(s0, n)), picks ? { picks } : {});
  };
  const zones = (s: GameState): string[] => names.map((n) => where(s, n).split(' ')[0]!);
  it('is full: all the targets, or the targets the opponent did not choose', () => {
    expect(full(DELIVER)).toBe(true);
    expect(JSON.stringify(DELIVER.faces)).toContain('"min":2,"max":2,"as":"kept"}');
  });
  it('the condition holds: all four cards return to your hand; the spell is exiled', () => {
    const s = go(names, true);
    expect([zones(s), where(s, 'Test Deliver')]).toEqual([['hand', 'hand', 'hand', 'hand'], 'exile p1']);
  });
  it('otherwise an opponent chooses two: those stay in your graveyard and the other two return', () => {
    const s = go(names, false, ['Test Alpha', 'Test Gamma']);
    expect([zones(s), where(s, 'Test Deliver')]).toEqual([['graveyard', 'hand', 'graveyard', 'hand'], 'exile p1']);
  });
  it('three targets: two stay, one returns; an untargeted card is never touched', () => {
    const s = go(['Test Alpha', 'Test Beta', 'Test Gamma'], false, ['Test Beta', 'Test Gamma']);
    expect(zones(s)).toEqual(['hand', 'graveyard', 'graveyard', 'graveyard']);
  });
  it('two targets or fewer and no Forest: the opponent chooses them all, nothing returns', () => {
    expect(zones(go(['Test Alpha', 'Test Beta'], false, ['Test Alpha', 'Test Beta']))).toEqual(['graveyard', 'graveyard', 'graveyard', 'graveyard']);
    expect(zones(go(['Test Alpha'], false, ['Test Alpha']))).toEqual(['graveyard', 'graveyard', 'graveyard', 'graveyard']);
  });
});
