/**
 * Round edh-j-353: River Song, played through the engine with synthetic cards (the printed wordings), compiled by the game's default compiler, in a 4-player game.
 *
 *   CR 121.1, 121.2, 614.1a   "You draw cards from the bottom of your library rather than the top." (only the controller's draws; the top card stays)
 *   CR 701.22a, 701.25a, 701.23a, 603.2, 120.3  "Whenever an opponent scries, surveils, or searches their library, put a +1/+1 counter on ~. Then ~ deals damage to that player equal to its power."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type PlayerId } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { lifeOf } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
}
const SONG = card('Test Song', 'Creature — Human', "You draw cards from the bottom of your library rather than the top.\nWhenever an opponent scries, surveils, or searches their library, put a +1/+1 counter on ~. Then ~ deals damage to that player equal to its power.", ['1', '1']);
const DRAW = card('Test Draw Two', 'Instant', 'Draw two cards.');
const SCRY = card('Test Peek', 'Instant', 'Scry 1.');
const SURVEIL = card('Test Look', 'Instant', 'Surveil 1.');
const SEARCH = card('Test Fetch', 'Instant', 'Search your library for a card, put it into your hand, then shuffle.');
const TOP = card('Test Top Card', 'Instant', '');
const TOP2 = card('Test Next Card', 'Instant', '');
const defs = [SONG, DRAW, SCRY, SURVEIL, SEARCH, TOP, TOP2];

function drive(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 60; guard++) {
    const p = s.pending;
    if (!p || s.result) break;
    if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: p.player }); continue; }
    if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (p as unknown as { options: string[] }).options.slice(0, 1) } as never);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(p as unknown as { options: { id: string }[] }).options[0]!.id] });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 0 } as never);
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 200)}`);
  }
  return s;
}
const castAs = (s0: GameState, name: string, who: PlayerId): GameState => { let s = s0; while (s.pending?.kind === 'priority' && s.pending.player !== who) s = act(s, { type: 'pass', player: s.pending.player }); return castNow(s, name, who); };
const castNow = (s: GameState, name: string, who: PlayerId): GameState => drive(act(s, { type: 'cast', player: who, card: find(s, name, 'hand', who) }));
const handDefs = (s: GameState, p: PlayerId): string[] => s.zones.hand[p]!.map((id) => s.objects[id]!.defId).filter((n) => n !== 'Plains');
const counters = (s: GameState, defId: string): number => { const id = s.zones.battlefield.find((x) => s.objects[x]!.defId === defId)!; return s.objects[id]!.counters['+1/+1'] ?? 0; };

describe('River Song: "You draw cards from the bottom of your library rather than the top."', () => {
  const start = (withSong: boolean): GameState => mpScenario({ defs, zones: {
    p1: { hand: ['Test Draw Two'], battlefield: withSong ? ['Test Song'] : [], library: ['Test Top Card', 'Test Next Card'] },
    p2: { hand: ['Test Draw Two'], library: ['Test Top Card', 'Test Next Card'] },
  } });
  it('is automated', () => expect(SONG.automation.level).toBe('full'));
  it('the controller draws the bottom cards, leaving the top ones; the opponent still draws from the top', () => {
    const s = castAs(start(true), 'Test Draw Two', 'p1');
    expect(handDefs(s, 'p1')).toEqual([]); // two Plains from the bottom (filtered out)
    expect(s.zones.hand['p1']!.length).toBe(start(true).zones.hand['p1']!.length - 1 + 2);
    expect(s.zones.library['p1']!.length).toBe(start(true).zones.library['p1']!.length - 2);
    expect(s.zones.library['p1']![0] && s.objects[s.zones.library['p1']![0]!]!.defId).toBe('Test Top Card');
    const o = castAs(start(true), 'Test Draw Two', 'p2');
    expect(handDefs(o, 'p2')).toEqual(['Test Top Card', 'Test Next Card']);
  });
  it('negative: without the creature, the top cards are drawn', () => {
    const s = castAs(start(false), 'Test Draw Two', 'p1');
    expect(handDefs(s, 'p1')).toEqual(['Test Top Card', 'Test Next Card']);
  });
});

describe('River Song: the trigger on an opponent scrying, surveilling or searching', () => {
  const start = (): GameState => mpScenario({ defs, zones: {
    p1: { battlefield: ['Test Song'], hand: ['Test Peek'] },
    p2: { hand: ['Test Peek', 'Test Look', 'Test Fetch'] },
  } });
  it('each of the three gives a counter and damage to that player equal to the new power', () => {
    let s = start();
    s = castAs(s, 'Test Peek', 'p2');
    expect(counters(s, 'Test Song')).toBe(1);
    expect(lifeOf(s, 'p2')).toBe(20 - 2);
    s = castAs(s, 'Test Look', 'p2');
    expect(counters(s, 'Test Song')).toBe(2);
    expect(lifeOf(s, 'p2')).toBe(20 - 2 - 3);
    s = castAs(s, 'Test Fetch', 'p2');
    expect(counters(s, 'Test Song')).toBe(3);
    expect(lifeOf(s, 'p2')).toBe(20 - 2 - 3 - 4);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('negative: its controller scrying does nothing', () => {
    const s = castAs(start(), 'Test Peek', 'p1');
    expect(counters(s, 'Test Song')).toBe(0);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
});
