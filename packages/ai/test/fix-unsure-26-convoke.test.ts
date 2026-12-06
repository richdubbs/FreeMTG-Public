/**
 * Convoke (CR 702.51a, 601.2h): the bot's answer to "Tap untapped creatures you control to pay part of ..." is a set the engine accepts. Each chosen creature
 * must pay for some mana of the total cost: generic mana, or one mana of its color. The bot plays only p1's convoke choice here: p1 casts the spell by hand
 * with no lands, so the creatures pay the whole cost.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, listLegalActions, viewFor, type GameState } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

function castWithConvoke(spell: string, mine: string[], theirs: (string | { name: string; tapped: boolean })[] = []): { refused: string[]; paid: string | undefined } {
  let s: GameState = scenario([spell, ...mine, ...theirs.map((t) => (typeof t === 'string' ? t : t.name)), 'Grizzly Bears'], {
    stops: AI_STOPS, seed: 'convoke-' + spell,
    p1: { hand: [spell], library: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'], battlefield: mine },
    p2: { hand: [], library: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'], battlefield: theirs },
  });
  for (let n = 0; n < 20 && s.pending && s.pending.kind !== 'priority'; n++) s = applyAction(s, chooseAction(viewFor(s, s.pending.player), viewFor(s, s.pending.player).pending!, 'p' + n)).state;
  const card = Object.values(s.objects).find((o) => o.zone === 'hand' && s.defs[o.defId]?.name === spell)!.id;
  const cast = listLegalActions(s, 'p1').find((a) => a.action.type === 'cast' && a.object === card);
  expect(cast, `${spell} is castable`).toBeDefined();
  s = applyAction(s, cast!.action).state;
  const refused: string[] = [];
  for (let n = 0; n < 10 && s.pending && s.pending.kind !== 'priority'; n++) {
    const v = viewFor(s, s.pending.player);
    const r = applyAction(s, chooseAction(v, v.pending!, 'k' + n));
    if (r.error) { refused.push(`${s.pending.kind}: ${r.error.message}`); break; }
    s = r.state;
  }
  return { refused, paid: s.log.map((e) => e.text).find((t) => t.includes(`pays part of ${spell}`)) };
}

describe('the bot convokes with creatures that can pay the cost', () => {
  it('Bennie Bracks ({3}{W}) with big green and colorless creatures and small white ones: a white one pays the {W}', () => {
    const r = castWithConvoke('Bennie Bracks, Zoologist', ['Craw Wurm', 'Craw Wurm', 'Darksteel Colossus', 'Darksteel Colossus', 'Soul Warden', 'Soul Warden', 'Soul Warden']);
    expect(r.refused).toEqual([]);
    expect(r.paid).toMatch(/Soul Warden/);
  });

  it('Cut Short under Thalia (a tax: {3}{W} in all): four creatures, the white one among them', () => {
    const r = castWithConvoke('Cut Short', ['Darksteel Colossus', 'Darksteel Colossus', 'Darksteel Colossus', 'Elite Vanguard'], ['Thalia, Guardian of Thraben', { name: 'Grizzly Bears', tapped: true }]);
    expect(r.refused).toEqual([]);
    expect(r.paid).toMatch(/Elite Vanguard/);
    expect((r.paid!.match(/Darksteel Colossus/g) ?? []).length).toBe(3);
  });

  it('Complete the Circuit with Baral (a reduction: {4}{U} in all): Baral pays the {U}, four colorless creatures the rest', () => {
    const r = castWithConvoke('Complete the Circuit', ['Darksteel Colossus', 'Darksteel Colossus', 'Darksteel Colossus', 'Darksteel Colossus', 'Darksteel Colossus', 'Baral, Chief of Compliance']);
    expect(r.refused).toEqual([]);
    expect(r.paid).toMatch(/Baral/);
  });

  it('Kasla ({3}{U}{R}{W}): the creature of two colors is not spent on the symbol only another creature can pay', () => {
    const r = castWithConvoke('Kasla, the Broken Halo', ['Darksteel Colossus', 'Darksteel Colossus', 'Darksteel Colossus', 'Aven Mimeomancer', 'Bamboozling Beeble', 'Raging Goblin']);
    expect(r.refused).toEqual([]);
    expect(r.paid).toMatch(/Bamboozling Beeble/);
  });
});
