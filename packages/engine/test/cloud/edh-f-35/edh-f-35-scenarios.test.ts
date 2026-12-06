/**
 * Group F, round edh-f-35: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler, in
 * 4-player games (Alice, p1, is the active player of turn 1). Each group has its negative cases. CR cites are from memory (unverified).
 *
 *   CR 701.20e, 608.2c            "exile up to one target creature card from a graveyard. If a card is put into exile this way, look at the top three cards of your library, then
 *                                 put one of those cards into your hand and the rest into your graveyard." (Corpse Appraiser)
 *   CR 608.2c, 614.15, 207.2c     "Return target card from your graveyard to your hand. Put up to one other target card from your graveyard on top of your library. Exile ~. /
 *                                 Adamant -- If at least three green mana was spent to cast this spell, instead return those cards to your hand and exile ~." (Once and Future)
 *   CR 205.2a, 608.2c, 608.2h      "{2}, Exile a card from your hand: Return target card from your graveyard to your hand if it shares a card type with the card exiled this way."
 *                                 (Holistic Wisdom)
 *   CR 701.8a, 614.6, 608.2h      "Destroy X target artifacts. ~ deals damage to each player equal to the number of artifacts they controlled that were put into a graveyard this
 *                                 way." (Builder's Bane) / "... deals damage to each creature and each player equal to the number of Mountains put into a graveyard this way."
 *                                 (Volcanic Eruption)
 */
import { describe, expect, it } from 'vitest';
import { card, find, full } from '../r4-cost/support';
import type { GameState } from '../../../src/index';
import { act as mpAct, answer, mpScenario } from '../../m12/rules/helpers';

interface Drive { yes?: boolean; target?: string; targets?: string[]; seen?: string[][]; pick?: string }
/** Resolve a four-player stack: costs are paid automatically, yes/no takes `yes` (default yes), a target is the card named `target` or the next name of `targets` ('' takes none; the first candidate otherwise). */
function resolve(s0: GameState, d: Drive = {}): GameState {
  let s = s0;
  for (let i = 0; i < 300 && (s.zones.stack.length > 0 || (s.pending != null && s.pending.kind !== 'priority')); i++) {
    const p = s.pending!;
    if (p.kind === 'priority') { s = mpAct(s, { type: 'pass', player: p.player }); continue; }
    if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    if (p.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes: d.yes ?? true }); continue; }
    if (p.kind === 'chooseObjects') { const want = p.options.find((id) => s.objects[id]!.defId === d.pick) ?? p.options[0]!; s = answer(s, { kind: 'chooseObjects', ids: [want] }); continue; }
    if (p.kind === 'chooseTargets') {
      const ids = p.objects;
      d.seen?.push(ids.map((id) => s.objects[id]!.defId).sort());
      const want = d.targets !== undefined ? d.targets.shift() : d.target;
      if (want !== undefined && p.players.includes(want)) { s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: want }] as never }); continue; }
      const id = want === '' ? undefined : ids.find((x) => s.objects[x]!.defId === want) ?? ids[0];
      s = answer(s, { kind: 'chooseTargets', targets: (id === undefined ? [] : [{ kind: 'object', id }]) as never });
      continue;
    }
    throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const life = (s: GameState, p = 'p1'): number => s.players.find((x) => x.id === p)!.life;
const zoneOf = (s: GameState, name: string): string[] => Object.values(s.objects).filter((o) => o.defId === name).map((o) => o.zone).sort();
const castNamed = (s: GameState, name: string, d: Drive = {}): GameState => resolve(mpAct(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), d);

describe('CR 701.20e, 608.2c: "exile up to one target creature card from a graveyard. If a card is put into exile this way, look at the top three cards of your library, then put one of those cards into your hand and the rest into your graveyard." (Corpse Appraiser)', () => {
  const VALUER = card('Test Valuer', 'Creature — Vampire Rogue', 'When this creature enters, exile up to one target creature card from a graveyard. If a card is put into exile this way, look at the top three cards of your library, then put one of those cards into your hand and the rest into your graveyard.', '{0}', ['3', '3']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}', ['3', '5']);
  const A = card('Test Alpha', 'Instant', 'You gain 1 life.', '{0}');
  const B = card('Test Beta', 'Instant', 'You gain 1 life.', '{0}');
  const C = card('Test Gamma', 'Instant', 'You gain 1 life.', '{0}');
  const D = card('Test Delta', 'Instant', 'You gain 1 life.', '{0}');
  const defs = [VALUER, OGRE, A, B, C, D];
  const names = (s: GameState, zone: 'hand' | 'graveyard' | 'library', p = 'p1'): string[] => s.zones[zone][p]!.map((id) => s.objects[id]!.defId).filter((n) => n !== 'Plains');
  /** (The Plains on top of the library is the card drawn for the turn.) */
  const enter = (d: Drive = {}, theirs: string[] = ['Test Ogre']): GameState => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Valuer'], library: ['Plains', 'Test Alpha', 'Test Beta', 'Test Gamma', 'Test Delta'] }, p2: { graveyard: theirs } } });
    return resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Valuer', 'hand', 'p1') }), d);
  };
  it('is full: the look, the choice and "the rest" are all inside the branch', () => {
    expect(full(VALUER)).toBe(true);
    expect(JSON.stringify(VALUER.faces)).toContain('{"op":"move","what":{"ref":"each","filter":{"is":{"ref":"bound","name":"them"},"not":{"is":{"ref":"bound","name":"chosen"}},"zone":"library"}},"to":{"zone":"graveyard"}}]}');
  });
  it('a creature card is exiled: you look at the top three, one goes to your hand and the other two to your graveyard; the fourth stays on top', () => {
    const s = enter({ target: 'Test Ogre', pick: 'Test Beta' });
    expect(s.zones.exile.map((id) => s.objects[id]!.defId)).toEqual(['Test Ogre']);
    expect([names(s, 'hand'), names(s, 'graveyard').sort(), names(s, 'library')]).toEqual([['Test Beta'], ['Test Alpha', 'Test Gamma'], ['Test Delta']]);
  });
  it('negative: no target chosen ("up to one"), or no creature card in any graveyard: nothing is exiled and you do not look', () => {
    const none = enter({ targets: [''] });
    expect([none.zones.exile.length, names(none, 'hand'), names(none, 'graveyard'), names(none, 'library').length]).toEqual([0, [], [], 4]);
    const empty = enter({}, ['Test Alpha']);
    expect([empty.zones.exile.length, names(empty, 'hand'), names(empty, 'graveyard'), names(empty, 'library').length]).toEqual([0, [], [], 4]);
  });
});

describe('CR 701.8a, 614.6, 608.2h: a count of what a destroy put into a graveyard (Builder\'s Bane, Volcanic Eruption)', () => {
  const BANE = card('Test Bane', 'Sorcery', 'Destroy two target artifacts. Test Bane deals damage to each player equal to the number of artifacts they controlled that were put into a graveyard this way.', '{0}');
  const QUAKE = card('Test Quake', 'Sorcery', 'Destroy two target Mountains. Test Quake deals damage to each creature and each player equal to the number of Mountains put into a graveyard this way.', '{0}');
  const RELIC = card('Test Relic', 'Artifact', '', '{1}');
  const IDOL = card('Test Idol', 'Artifact', 'Indestructible', '{1}');
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}', ['3', '5']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{2}', ['2', '2']);
  const PEAK = card('Test Peak', 'Land — Mountain', '', '');
  const defs = [BANE, QUAKE, RELIC, IDOL, OGRE, BEAR, PEAK];
  const lives = (s: GameState): number[] => ['p1', 'p2', 'p3', 'p4'].map((p) => life(s, p));
  const start = lives(mpScenario({ defs }));
  const lost = (s: GameState): number[] => lives(s).map((x, i) => start[i]! - x);
  /** Cast `name`; its two targets are the given objects (the engine asks for the whole target group at once). */
  const castAt = (s0: GameState, name: string, ids: string[]): GameState => {
    let s = mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: ids.map((id) => ({ kind: 'object', id })) as never });
    return resolve(s);
  };
  const on = (s: GameState, name: string, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p);
  it('both are full: the count is of what the destroy put into a graveyard', () => {
    expect([full(BANE), full(QUAKE)]).toEqual([true, true]);
    expect(JSON.stringify(BANE.faces)).toContain('"amount":{"q":"resultCount","step":"destroy","which":{"types":["Artifact"],"controller":{"ref":"iterating"}},"to":"graveyard"}');
    expect(JSON.stringify(QUAKE.faces)).toContain('"q":"resultCount","step":"destroy","which":{"subtypes":["Mountain"]},"to":"graveyard"');
  });
  it('Builder\'s Bane: each player is dealt damage for the artifacts THEY controlled that were destroyed (one of p2, one of p3)', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Bane'] }, p2: { battlefield: ['Test Relic'] }, p3: { battlefield: ['Test Relic'] } } });
    const s = castAt(s0, 'Test Bane', [...on(s0, 'Test Relic', 'p2'), ...on(s0, 'Test Relic', 'p3')]);
    expect(lost(s)).toEqual([0, 1, 1, 0]);
  });
  it('Builder\'s Bane: two artifacts of one player: that player is dealt 2; an indestructible artifact is not put into a graveyard and counts for nothing', () => {
    const two = mpScenario({ defs, zones: { p1: { hand: ['Test Bane'] }, p2: { battlefield: ['Test Relic', 'Test Relic'] } } });
    expect(lost(castAt(two, 'Test Bane', on(two, 'Test Relic', 'p2')))).toEqual([0, 2, 0, 0]);
    const idol = mpScenario({ defs, zones: { p1: { hand: ['Test Bane'] }, p2: { battlefield: ['Test Relic', 'Test Idol'] } } });
    const s = castAt(idol, 'Test Bane', [...on(idol, 'Test Relic', 'p2'), ...on(idol, 'Test Idol', 'p2')]);
    expect([lost(s), on(s, 'Test Idol', 'p2').length]).toEqual([[0, 1, 0, 0], 1]);
  });
  it('Volcanic Eruption: every creature and every player is dealt damage equal to the Mountains destroyed (2): the 2/2 dies, the 3/5 survives with 2 damage', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Quake'], battlefield: ['Test Ogre'] }, p2: { battlefield: ['Test Peak', 'Test Peak', 'Test Bear'] } } });
    const s = castAt(s0, 'Test Quake', on(s0, 'Test Peak', 'p2'));
    expect(lost(s)).toEqual([2, 2, 2, 2]);
    expect([on(s, 'Test Bear', 'p2').length, on(s, 'Test Ogre', 'p1').map((id) => s.objects[id]!.damage)]).toEqual([0, [2]]);
  });
});

describe('CR 608.2c, 614.15: "Return target card from your graveyard to your hand. Put up to one other target card from your graveyard on top of your library. Exile ~. Adamant -- If at least three green mana was spent to cast this spell, instead return those cards to your hand and exile ~." (Once and Future)', () => {
  const TEXT = (n: string): string => `Return target card from your graveyard to your hand. Put up to one other target card from your graveyard on top of your library. Exile ${n}.\nAdamant — If at least three green mana was spent to cast this spell, instead return those cards to your hand and exile ${n}.`;
  const GREEN = card('Test Legend', 'Instant', TEXT('Test Legend'), '{G}{G}{G}', undefined, ['G']);
  const PLAIN = card('Test Rumor', 'Instant', TEXT('Test Rumor'), '{3}');
  const A = card('Test Alpha', 'Creature — Bear', '', '{2}', ['2', '2']);
  const B = card('Test Beta', 'Artifact', '', '{1}');
  const GROVE = card('Test Grove', 'Land', '{T}: Add {G}.', '');
  const defs = [GREEN, PLAIN, A, B, GROVE];
  const zone = (s: GameState, name: string): string => { const o = Object.values(s.objects).find((x) => x.defId === name)!; return o.zone === 'library' ? `library ${s.zones.library[o.owner]!.indexOf(o.id)}` : o.zone; };
  /** Cast with three lands of one kind; the two targets are Test Alpha, then Test Beta (or none). */
  const go = (name: string, land: string, second: string): GameState => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: [name], graveyard: ['Test Alpha', 'Test Beta'], battlefield: [land, land, land] } } });
    return resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') }), { targets: ['Test Alpha', second] });
  };
  it('is full: the second target goes on top of the library unless the condition holds, then to your hand; the spell is exiled either way', () => {
    expect([full(GREEN), full(PLAIN)]).toEqual([true, true]);
    const j = JSON.stringify(GREEN.faces);
    expect(j).toContain('"to":{"zone":"library","position":"top"},"guard":{"cond":"not","of":{"cond":"wasCast","spent":{"color":"G","atLeast":3}}}');
    expect(j).toContain('"then":[{"op":"move","what":{"ref":"target","id":"t1"},"to":{"zone":"hand"}}]');
  });
  it('no green mana spent: the first card to your hand, the other on top of your library, the spell exiled', () => {
    const s = go('Test Rumor', 'Plains', 'Test Beta');
    expect([zone(s, 'Test Alpha'), zone(s, 'Test Beta'), zone(s, 'Test Rumor')]).toEqual(['hand', 'library 0', 'exile']);
  });
  it('adamant (three green mana spent): both cards to your hand, the spell exiled', () => {
    const s = go('Test Legend', 'Test Grove', 'Test Beta');
    expect([zone(s, 'Test Alpha'), zone(s, 'Test Beta'), zone(s, 'Test Legend')]).toEqual(['hand', 'hand', 'exile']);
  });
  it('"up to one": with no second target only the first card returns, in either case', () => {
    const plain = go('Test Rumor', 'Plains', '');
    expect([zone(plain, 'Test Alpha'), zone(plain, 'Test Beta'), zone(plain, 'Test Rumor')]).toEqual(['hand', 'graveyard', 'exile']);
    const green = go('Test Legend', 'Test Grove', '');
    expect([zone(green, 'Test Alpha'), zone(green, 'Test Beta'), zone(green, 'Test Legend')]).toEqual(['hand', 'graveyard', 'exile']);
  });
});

describe('CR 205.2a, 608.2c, 608.2h: "Exile a card from your hand: Return target card from your graveyard to your hand if it shares a card type with the card exiled this way." (Holistic Wisdom)', () => {
  const INSIGHT = card('Test Insight', 'Enchantment', '{0}, Exile a card from your hand: Return target card from your graveyard to your hand if it shares a card type with the card exiled this way.', '{0}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{2}', ['2', '2']);
  const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', '{2}', ['2', '2']);
  const RELIC = card('Test Relic', 'Artifact', '', '{1}');
  const defs = [INSIGHT, BEAR, GOLEM, RELIC];
  const zone = (s: GameState, name: string): string => Object.values(s.objects).find((x) => x.defId === name)!.zone;
  /** Exile Test Bear (a creature card) from your hand as the cost; the target is the named card of your graveyard. (The Plains on top of the library is the card drawn for the turn.) */
  const use = (target: string): GameState => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Bear'], graveyard: ['Test Golem', 'Test Relic'], battlefield: ['Test Insight'] } } });
    const src = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === 'Test Insight')!;
    return resolve(mpAct(s0, { type: 'activate', player: 'p1', source: src, ability: 'p:0:0' } as never), { target, pick: 'Test Bear' });
  };
  it('is full: the return has a condition on the target and the card the cost exiled', () => {
    expect(full(INSIGHT)).toBe(true);
    expect(JSON.stringify(INSIGHT.faces)).toContain('"guard":{"cond":"matches","object":{"ref":"target","id":"t0"},"filter":{"sharesWith":{"with":{"ref":"costExiled"},"quality":"cardType"},"zone":"graveyard"}}');
  });
  it('a creature card exiled: an artifact creature card shares a card type with it and returns to your hand', () => {
    const s = use('Test Golem');
    expect([zone(s, 'Test Bear'), zone(s, 'Test Golem'), zone(s, 'Test Relic')]).toEqual(['exile', 'hand', 'graveyard']);
  });
  it('negative: an artifact card shares no card type with the exiled creature card: it stays in the graveyard (the cost is paid all the same)', () => {
    const s = use('Test Relic');
    expect([zone(s, 'Test Bear'), zone(s, 'Test Golem'), zone(s, 'Test Relic')]).toEqual(['exile', 'graveyard', 'graveyard']);
  });
});
