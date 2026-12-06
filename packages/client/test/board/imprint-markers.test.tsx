/**
 * A permanent whose abilities read a card exiled with it (imprint, hideaway; CR 607.2a) names that card, and the card in exile names the permanent
 * (board/lasting.ts). A hideaway card is exiled face down: its owner sees its name, the other players only that a face-down card is there. Driven with the
 * real engine and the Oracle texts of Chrome Mox, Isochron Scepter, Ugin's Labyrinth and Mosswort Bridge.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { lastingMarkers } from '../../src/board/lasting';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}', colors: string[] = []): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, keywords: [] } as unknown as OracleCard);
}
const DEFS = [
  card('Chrome Mox', 'Artifact', 'Imprint — When this artifact enters, you may exile a nonartifact, nonland card from your hand.\n{T}: Add one mana of any of the exiled card\'s colors.'),
  card('Isochron Scepter', 'Artifact', 'Imprint — When this artifact enters, you may exile an instant card with mana value 2 or less from your hand.\n{2}, {T}: You may copy the exiled card. If you do, you may cast the copy without paying its mana cost.'),
  card('Ugin\'s Labyrinth', 'Land', 'Imprint — When this land enters, you may exile a colorless card with mana value 7 or greater from your hand.\n{T}: Add {C}. If a card is exiled with this land, add {C}{C} instead.\n{T}: Return the exiled card to its owner\'s hand.', ''),
  card('Mosswort Bridge', 'Land', 'Hideaway 4 (When this land enters, look at the top four cards of your library, exile one face down, then put the rest on the bottom in a random order.)\nThis land enters tapped.\n{T}: Add {G}.\n{G}, {T}: You may play the exiled card without paying its mana cost if creatures you control have total power 10 or greater.', ''),
  card('Test Shatter', 'Instant', 'Destroy target artifact.', '{0}'),
  card('Test Titan', 'Creature — Eldrazi', '', '{7}'),
  card('Test Mirror', 'Artifact Creature — Shapeshifter', 'You may have this creature enter as a copy of any artifact or creature on the battlefield, except it\'s an artifact in addition to its other types.'),
  card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.', '{R}', ['R']),
];

function settle(s: GameState, target?: ObjectId): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [d.options[0]!] } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target! }] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
}
function play(s: GameState, label: string, target?: ObjectId): GameState {
  s = settle(act(s, legal(s, 'p1').find((a) => a.label.startsWith(label))!.action), target);
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = settle(pass(s), target);
  return s;
}
function start(hand: string[]): GameState {
  let s = scenario([], { p1: { hand: [...hand, 'Test Shatter'], library: ['Test Bolt', 'Test Bolt', 'Test Bolt', 'Test Bolt', 'Test Bolt'] }, defs: DEFS });
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const texts = (v: GameView, id: ObjectId): string[] => lastingMarkers(v, v.objects[id]!).map((m) => m.text);

describe('imprint and hideaway: the card exiled with a permanent', () => {
  for (const [holder, exiled, verb] of [['Chrome Mox', 'Test Bolt', 'Cast'], ['Isochron Scepter', 'Test Bolt', 'Cast'], ['Ugin\'s Labyrinth', 'Test Titan', 'Play']] as const) {
    it(`CR 607.2a: ${holder} names the card it imprinted, and that card names ${holder}, for both players`, () => {
      let s = start([holder, exiled]);
      s = play(s, `${verb} ${holder}`);
      const h = find(s, holder, 'battlefield', 'p1');
      const x = find(s, exiled, 'exile', 'p1');
      for (const p of ['p1', 'p2'] as const) {
        const v = viewFor(s, p);
        expect(texts(v, h)).toEqual([`Exiled with it: ${exiled}`]);
        expect(texts(v, x)).toEqual([`Exiled with ${holder}`]);
      }
      render(<GameBoard view={viewFor(s, 'p2')} />);
      expect(screen.getAllByText(`Exiled with it: ${exiled}`).length).toBeGreaterThan(0);
      if (holder === 'Ugin\'s Labyrinth') return;
      s = play(s, 'Cast Test Shatter', h);
      expect(texts(viewFor(s, 'p2'), find(s, exiled, 'exile', 'p1'))).toEqual([]);
    });
  }
  it('CR 702.75a, 406.3: Mosswort Bridge names its hidden card to its owner only', () => {
    let s = start(['Mosswort Bridge']);
    s = play(s, 'Play Mosswort Bridge');
    const h = find(s, 'Mosswort Bridge', 'battlefield', 'p1');
    const mine = viewFor(s, 'p1');
    const x = Object.values(mine.objects).find((o) => o.zone === 'exile')!.id;
    expect(texts(mine, h)[0]).toMatch(/^Exiled with it: .*Test Bolt/);
    expect(texts(mine, x)).toEqual(['Exiled with Mosswort Bridge']);
    const theirs = viewFor(s, 'p2');
    expect(texts(theirs, h)).toEqual(['Exiled with it: a face-down card']);
    expect(JSON.stringify(lastingMarkers(theirs, theirs.objects[h]!))).not.toContain('Test Bolt');
  });
  it('CR 707.2, 607.2a: a copy of Isochron Scepter names the card its own imprint exiled, not the original\'s', () => {
    let s = start(['Isochron Scepter', 'Test Bolt', 'Test Mirror', 'Test Bolt']);
    s = play(s, 'Cast Isochron Scepter');
    s = play(s, 'Cast Test Mirror');
    const scepters = Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === 'p1' && o.kind === 'card').map((o) => o.id);
    const copy = find(s, 'Test Mirror', 'battlefield', 'p1');
    const original = scepters.find((id) => id !== copy && s.objects[id]!.defId !== s.objects[copy]!.defId)!;
    const bolts = Object.values(s.objects).filter((o) => o.zone === 'exile').map((o) => o.id);
    expect(bolts).toHaveLength(2);
    for (const p of ['p1', 'p2'] as const) {
      const v = viewFor(s, p);
      expect(texts(v, copy)).toEqual(['Exiled with it: Test Bolt']);
      expect(texts(v, original)).toEqual(['Exiled with it: Test Bolt']);
      expect(bolts.map((b) => texts(v, b)).sort()).toEqual([['Exiled with Isochron Scepter'], ['Exiled with Isochron Scepter']]);
    }
  });
});
