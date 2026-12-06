/**
 * Vehicles, Mounts and Spacecraft (CR 702.122a, 702.171a, 702.184a), driven with the real engine and the cards' Oracle wordings: the choice of creatures to
 * crew shows what each one counts (Cloudspire Captain crews "as though its power were 2 greater"), a crewed Vehicle says it is an artifact creature until end
 * of turn, a click on an uncrewed Vehicle or an unfinished Spacecraft while attackers are declared says why it can't attack, and a Spacecraft shows its charge
 * counters against its station thresholds.
 */
import { screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { lastingMarkers } from '../../src/board/lasting';
import { statusLines } from '../../src/cards/objectStatus';
import { attackRefusal, unofferedCreatures } from '../../src/prompts/combatWhy';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';
import { renderPrompt } from '../prompts/harness';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Smuggler\'s Copter', 'Artifact — Vehicle', 'Flying\nWhenever this Vehicle attacks or blocks, you may draw a card. If you do, discard a card.\nCrew 1 (Tap any number of creatures you control with total power 1 or more: This Vehicle becomes an artifact creature until end of turn.)', ['3', '3']),
  card('Cloudspire Captain', 'Creature — Human Pilot', 'Mounts and Vehicles you control get +1/+1.\nThis creature saddles Mounts and crews Vehicles as though its power were 2 greater.', ['2', '3']),
  card('Grizzly Bears', 'Creature — Bear', '', ['2', '2']),
  card('Galvanizing Sawship', 'Artifact — Spacecraft', 'Station (Tap another creature you control: Put charge counters equal to its power on this Spacecraft. Station only as a sorcery. It\'s an artifact creature at 3+.)\n3+ | Flying, haste', ['6', '5']),
  card('Uthros Research Craft', 'Artifact — Spacecraft', 'Station (Tap another creature you control: Put charge counters equal to its power on this Spacecraft. Station only as a sorcery. It\'s an artifact creature at 12+.)\n3+ | Whenever you cast an artifact spell, draw a card. Put a charge counter on this Spacecraft.\n12+ | Flying\nThis Spacecraft gets +1/+0 for each artifact you control.', ['0', '8']),
];

function start(): GameState {
  let s = scenario([], { p1: { battlefield: ['Smuggler\'s Copter', 'Cloudspire Captain', 'Grizzly Bears', 'Galvanizing Sawship', 'Uthros Research Craft'] }, defs: DEFS });
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const activate = (s: GameState, label: RegExp): GameState => act(s, legal(s, 'p1').find((a) => label.test(a.label))!.action);
const settle = (s: GameState): GameState => {
  for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
};

describe('vehicles, crew and station on the screen', () => {
  it('CR 702.122a: each creature offered to crew shows the power it crews with, the Captain its power 2 greater', () => {
    const s = activate(start(), /Copter: Crew 1/);
    expect(s.pending?.kind).toBe('chooseObjects');
    renderPrompt(s);
    const chip = (name: string) => screen.getAllByRole('button').find((b) => b.classList.contains('prompt-chip') && b.textContent?.startsWith(name))!;
    expect(chip('Cloudspire Captain').textContent).toContain('power 4');
    expect(chip('Grizzly Bears').textContent).toContain('power 2');
  });
  it('CR 702.122a, 611.2: a crewed Vehicle says it is an artifact creature until end of turn, to both players', () => {
    let s = activate(start(), /Copter: Crew 1/);
    s = settle(answer(s, { kind: 'chooseObjects', ids: [find(s, 'Grizzly Bears', 'battlefield', 'p1')] } as DecisionAnswer));
    const copter = find(s, 'Smuggler\'s Copter', 'battlefield', 'p1');
    for (const p of ['p1', 'p2'] as const) {
      const v = viewFor(s, p);
      expect(lastingMarkers(v, v.objects[copter]!).map((m) => m.text)).toEqual(['Is an artifact creature until end of turn (Smuggler\'s Copter)']);
    }
  });
  it('CR 508.1a: an uncrewed Vehicle and an unfinished Spacecraft say why they can\'t attack', () => {
    let s = start();
    for (let i = 0; i < 30 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('declareAttackers');
    const v = viewFor(s, 'p1');
    const offered = (s.pending as { candidates: { id: string }[] }).candidates.map((c) => c.id);
    const copter = find(s, 'Smuggler\'s Copter', 'battlefield', 'p1');
    const uthros = find(s, 'Uthros Research Craft', 'battlefield', 'p1');
    expect(offered).not.toContain(copter);
    expect(unofferedCreatures(v, 'p1', offered)).toEqual(expect.arrayContaining([copter, uthros]));
    expect(attackRefusal(v, copter)).toBe('It isn\'t a creature, so it can\'t attack: crew it (Crew 1: tap creatures you control with total power 1 or more) before attackers are declared, in a main phase or at the beginning of combat.');
    expect(attackRefusal(v, uthros)).toBe('It isn\'t a creature yet, so it can\'t attack: it becomes an artifact creature at 12 charge counters and has 0 (station).');
  });
  it('CR 702.184a: a Spacecraft shows its charge counters against its thresholds', () => {
    let s = start();
    const uthros = find(s, 'Uthros Research Craft', 'battlefield', 'p1');
    const saw = find(s, 'Galvanizing Sawship', 'battlefield', 'p1');
    const line = (st: GameState, id: string) => { const v = viewFor(st, 'p2'); return statusLines(v, v.objects[id]!).find((l) => l.key === 'station')?.text; };
    expect(line(s, uthros)).toBe('Station: 0 charge counters (next at 3+; a creature at 12+)');
    expect(line(s, saw)).toBe('Station: 0 charge counters (next at 3+: becomes a creature)');
    s = activate(s, /Sawship: Station/);
    s = settle(answer(s, { kind: 'chooseObjects', ids: [find(s, 'Grizzly Bears', 'battlefield', 'p1')] } as DecisionAnswer));
    expect(line(s, saw)).toBe('Station: 2 charge counters (next at 3+: becomes a creature)');
    s = activate(s, /Uthros Research Craft: Station/);
    if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Cloudspire Captain', 'battlefield', 'p1')] } as DecisionAnswer); // the only untapped creature left is taken without asking
    s = settle(s);
    expect(line(s, uthros)).toBe('Station: 2 charge counters (next at 3+; a creature at 12+)');
  });
});
