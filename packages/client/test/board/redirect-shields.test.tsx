/**
 * Lasting damage redirection (CR 614.9) and colour-wide prevention (CR 615.1) are shown while they wait (board/lasting.ts#preventionMarkers,
 * #playerShieldMarkers): Nomads en-Kor's "the next 1 damage ... is dealt to target creature you control instead" on the creature it protects, gone once used;
 * Shaman en-Kor's and Oracle's Attendants' "a source of your choice ... is dealt to this creature instead"; Jade Monolith's "deals that damage to you
 * instead"; Glarecaster's shield on a player; Prismatic Strands' "prevent all damage that sources of the color of your choice would deal" on every panel.
 * Real Oracle wordings (activation costs set to {0}), driven with the real engine.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, ObjectId, OracleCard, PlayerId } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { playerShieldMarkers, preventionMarkers } from '../../src/board/lasting';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Nomads en-Kor', 'Creature — Kor Nomad Soldier', '{0}: The next 1 damage that would be dealt to this creature this turn is dealt to target creature you control instead.', { pt: ['1', '1'] }),
  card('Shaman en-Kor', 'Creature — Kor Cleric Shaman', '{0}: The next time a source of your choice would deal damage to target creature this turn, that damage is dealt to this creature instead.', { pt: ['1', '2'] }),
  card('Jade Monolith', 'Artifact', '{0}: The next time a source of your choice would deal damage to target creature this turn, that source deals that damage to you instead.'),
  card('Oracle\'s Attendants', 'Creature — Human Soldier', '{T}: All damage that would be dealt to target creature this turn by a source of your choice is dealt to this creature instead.', { pt: ['1', '5'] }),
  card('Glarecaster', 'Creature — Bird Cleric', 'Flying\n{0}: The next time damage would be dealt to this creature and/or you this turn, that damage is dealt to any target instead.', { pt: ['3', '3'] }),
  card('Prismatic Strands', 'Instant', 'Prevent all damage that sources of the color of your choice would deal this turn.'),
  card('Test Shock', 'Instant', 'Test Shock deals 2 damage to any target.', { colors: ['R'] }),
  card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] }),
];

let picks: (ObjectId | PlayerId)[] = [];
function settle(s: GameState): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') {
      const t = picks.shift()!;
      s = answer(s, { kind: 'chooseTargets', targets: [t === 'p1' || t === 'p2' ? { kind: 'player', id: t } : { kind: 'object', id: t }] } as DecisionAnswer);
    } else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [picks.shift()!] } as DecisionAnswer);
    else if (d.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: 'R' } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
}
function play(s: GameState, label: string, targets: (ObjectId | PlayerId)[] = [], resolve = true): GameState {
  picks = targets;
  s = settle(act(s, legal(s, 'p1').find((a) => a.label.includes(label))!.action));
  for (let i = 0; resolve && i < 20 && s.zones.stack.length > 0; i++) s = settle(pass(s));
  return s;
}
/** Activates an ability while the stack holds a spell, and resolves only that ability. */
function respond(s: GameState, label: string, targets: (ObjectId | PlayerId)[]): GameState {
  s = play(s, label, targets, false);
  return settle(pass(settle(pass(s))));
}
function start(): GameState {
  let s = scenario([], { p1: { battlefield: ['Nomads en-Kor', 'Shaman en-Kor', 'Jade Monolith', 'Oracle\'s Attendants', 'Glarecaster', 'Test Bear'], hand: ['Test Shock', 'Prismatic Strands'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const onCard = (s: GameState, id: ObjectId, who: PlayerId = 'p1'): string[] => { const v = viewFor(s, who); return preventionMarkers(v, v.objects[id]!).map((m) => m.text); };
const onPlayer = (s: GameState, p: PlayerId, who: PlayerId = 'p1'): string[] => playerShieldMarkers(viewFor(s, who), p).map((m) => m.text);
const newLog = (s: GameState, from: number): string[] => s.log.slice(from).map((l) => l.text);
const resolveAll = (s: GameState): GameState => { for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = settle(pass(s)); return s; };

describe('damage redirection shields on the board', () => {
  it('CR 614.9: Nomads en-Kor\'s "next 1 damage ... is dealt to target creature instead" shows on Nomads, for both players, and goes once used', () => {
    let s = start();
    const nomads = find(s, 'Nomads en-Kor', 'battlefield', 'p1');
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    s = play(s, 'Nomads en-Kor', [bear]);
    const text = 'The next 1 damage to it is dealt to Test Bear instead until end of turn (Nomads en-Kor)';
    expect(onCard(s, nomads)).toEqual([text]);
    expect(onCard(s, nomads, 'p2')).toEqual([text]);
    expect(onCard(s, bear)).toEqual([]);
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(screen.getAllByText(text).length).toBeGreaterThan(0);
    const n = s.log.length;
    s = play(s, 'Cast Test Shock', [nomads]);
    expect(newLog(s, n)).toContain('1 damage Test Shock would deal to Nomads en-Kor is dealt to Test Bear instead (Nomads en-Kor).');
    expect(onCard(s, bear)).toEqual([]);
  });
  it('CR 614.9: "a source of your choice ... is dealt to this creature / to you instead" names the source and where the damage goes', () => {
    for (const [ability, to] of [['Shaman en-Kor', 'Shaman en-Kor'], ['Jade Monolith', 'Alice'], ['Oracle\'s Attendants', 'Oracle\'s Attendants']] as const) {
      let s = start();
      const bear = find(s, 'Test Bear', 'battlefield', 'p1');
      s = play(s, 'Cast Test Shock', [bear], false);
      const shock = s.zones.stack[0]!;
      s = respond(s, ability, [bear, shock]);
      const lead = ability === 'Oracle\'s Attendants' ? 'All damage' : 'The next damage';
      expect(onCard(s, bear)).toEqual([`${lead} from Test Shock to it is dealt to ${to} instead until end of turn (${ability})`]);
      const n = s.log.length;
      s = resolveAll(s);
      expect(newLog(s, n)).toContain(`The damage Test Shock would deal to Test Bear is dealt to ${to} instead (${ability}).`);
      if (ability !== 'Oracle\'s Attendants') expect(onCard(s, bear)).toEqual([]);
    }
  });
  it('CR 614.9: Glarecaster\'s shield on "you" shows on its controller\'s panel only', () => {
    let s = start();
    const bear2 = find(s, 'Test Bear', 'battlefield', 'p2');
    s = play(s, 'Glarecaster', [bear2]);
    const mine = onPlayer(s, 'p1', 'p2').filter((t) => t.includes('Glarecaster'));
    expect(mine).toEqual(['The next damage to Alice is dealt to Test Bear instead until end of turn (Glarecaster)']);
    expect(onPlayer(s, 'p2').filter((t) => t.includes('Glarecaster'))).toEqual([]);
  });
  it('CR 615.1: Prismatic Strands\' chosen colour shows on every player\'s panel', () => {
    let s = start();
    s = play(s, 'Cast Prismatic Strands');
    const text = 'Prevents all damage from red sources until end of turn (Prismatic Strands)';
    expect(onPlayer(s, 'p1')).toEqual([text]);
    expect(onPlayer(s, 'p2', 'p2')).toEqual([text]);
  });
});
