/**
 * edh-e-143 (Commander group E, leftovers of edh-e-91/140/141): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names and wordings, design 6.10), in four-player games. Each test is named after the rule it checks, with its negative case.
 * CR cites are from memory unless the record lists them as checked.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer, find, legal } from '../../m3/scenario';
import { mpScenario, passUntil } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const castable = (s: GameState, p: PlayerId): ObjectId[] => legal(s, p, 'cast').map((a) => a.object!);
const landable = (s: GameState, p: PlayerId): ObjectId[] => legal(s, p, 'playLand').map((a) => a.object!);
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const named = (s: GameState, zone: 'exile' | 'battlefield' | 'hand', name: string): ObjectId[] => (s.zones[zone] as ObjectId[]).filter((id) => nameOf(s, id) === name);

function drive(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
function settle(s0: GameState): GameState {
  let s = drive(s0);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }));
  return s;
}
const castFrom = (s: GameState, id: ObjectId, player: PlayerId): GameState => {
  const offered = legal(s, player, 'cast').filter((a) => a.object === id);
  const pick = offered.find((a) => (a.action as { method?: string }).method !== undefined) ?? offered[0];
  return settle(drive(act(s, pick?.action ?? { type: 'cast', player, card: id })));
};

describe('CR 701.20e, 406.3, 118.9, 611.2a: "Look at the top card of each player\'s library, then exile those cards face down. You may play them without paying their mana costs for as long as they remain exiled."', () => {
  const POWER = card('Test Extractor', 'Sorcery', "Look at the top card of each player's library, then exile those cards face down. You may play them without paying their mana costs for as long as they remain exiled.");
  const BEAR = card('Test Bear', 'Creature — Bear', '', { cost: '{3}{G}{G}', pt: ['4', '4'] });
  const OAK = card('Test Oak', 'Land', '{T}: Add {G}.');
  const ELK = card('Test Elk', 'Creature — Elk', '', { cost: '{G}', pt: ['1', '1'] });
  const setup = (): GameState => mpScenario({
    defs: [POWER, BEAR, OAK, ELK],
    zones: {
      p1: { hand: ['Test Extractor'], library: ['Test Elk', 'Test Bear', 'Test Elk', 'Test Elk'] }, // the first is drawn in p1's first draw step
      p2: { library: ['Test Oak', 'Test Elk'] }, p3: { library: ['Test Elk', 'Test Elk'] }, p4: { library: ['Test Elk', 'Test Elk'] },
    },
  });
  const played = (): GameState => { const s = setup(); return settle(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Extractor', 'hand', 'p1') }))); };
  it('is automated', () => expect(full(POWER)).toBe(true));
  it('exiles the top card of EVERY library face down, and you (not the owners) may cast or play them for free while they remain exiled', () => {
    const s0 = played();
    expect(s0.zones.exile.length).toBe(4);
    for (const id of s0.zones.exile) expect((s0.objects[id] as unknown as { faceDown?: boolean }).faceDown).toBe(true);
    const bear = named(s0, 'exile', 'Test Bear')[0]!;
    const oak = named(s0, 'exile', 'Test Oak')[0]!; // p2's card
    expect(castable(s0, 'p1')).toContain(bear); // no mana at all
    expect(landable(s0, 'p1')).toContain(oak);
    for (const p of ['p2', 'p3', 'p4'] as PlayerId[]) expect(castable(s0, p)).not.toContain(bear);
    const s = castFrom(s0, bear, 'p1');
    expect(named(s, 'battlefield', 'Test Bear').length).toBe(1);
    expect(landable(s, 'p1')).toContain(oak); // not once each turn: every card, as long as it remains exiled
  });
});
