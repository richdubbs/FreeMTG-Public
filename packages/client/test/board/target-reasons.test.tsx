/**
 * Spells that lose their targets (CR 608.2b) and targets that can't be chosen (CR 115.1, 702.11b), as the screen shows them: the target prompt lists the
 * permanent with hexproof that is not offered and why, and the notice of things that did nothing repeats why a spell fizzled or which of its targets it
 * did nothing to. Real engine games; real wordings (Shock, Electrolyze, Gladecover Scout).
 */
import { render, screen } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type ChooseTargetsDecision, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { ChooseTargetsPrompt } from '../../src/prompts/ChoicePrompts';
import { TriggerOutcomeNotice, triggerOutcomeLines } from '../../src/game/TriggerOutcomeNotice';
import { Game } from '../../../engine/src/core/game';
import { moveObject } from '../../../engine/src/core/zones';
import { act, find, passBoth, scenario } from '../../../engine/test/m3/scenario';
import { chosenObject, chosenPlayer, putOnStack } from '../../../engine/test/m5/eval/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; keywords?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: o.keywords ?? [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const SHOCK = card('Shock', 'Instant', 'Shock deals 2 damage to any target.');
const ELECTROLYZE = card('Electrolyze', 'Instant', 'Electrolyze deals 2 damage divided as you choose among one or two targets.\nDraw a card.');
const SCOUT = card('Gladecover Scout', 'Creature — Elf Scout', 'Hexproof', { pt: ['1', '1'], keywords: ['Hexproof'] });
const BEARS = card('Grizzly Bears', 'Creature — Bear', '', { pt: ['2', '2'] });
const DEFS = [SHOCK, ELECTROLYZE, SCOUT, BEARS];

describe('why a target is not offered, and why a spell lost its targets', () => {
  it('the target prompt says Gladecover Scout can\'t be chosen because it has hexproof', () => {
    let s: GameState = scenario([], { p1: { hand: ['Shock'] }, p2: { battlefield: ['Gladecover Scout', 'Grizzly Bears'] }, defs: DEFS });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Shock', 'hand', 'p1') });
    const view = viewFor(s, 'p1');
    const d = view.pending as ChooseTargetsDecision;
    expect(d.kind).toBe('chooseTargets');
    render(<ChooseTargetsPrompt d={d} view={view} legal={[]} answer={() => {}} act={() => {}} busy={false} />);
    expect(screen.getByLabelText("Can't be chosen").textContent).toBe("Can't be chosen: Gladecover Scout (it has hexproof).");
  });

  it('a fizzle and a partly illegal spell are named in the notice with the reason, to both players', () => {
    let s: GameState = scenario([], { p1: { library: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears', 'Gladecover Scout'] }, defs: DEFS });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    const scout = find(s, 'Gladecover Scout', 'battlefield', 'p2');
    const e = putOnStack(s, { name: 'Electrolyze', targets: [[chosenObject(bears), chosenPlayer('p2')]] });
    s.objects[e]!.stack!.division = { t0: [1, 1] };
    putOnStack(s, { name: 'Shock', targets: [[chosenObject(scout)]] });
    moveObject(new Game(s), bears, 'exile', { cause: 'test' });
    s = passBoth(s);
    s = passBoth(s);
    for (const p of ['p1', 'p2'] as const) {
      expect(triggerOutcomeLines(viewFor(s, p))).toEqual([
        'Electrolyze does nothing to one of its targets, which is no longer legal: Grizzly Bears left the battlefield.',
        "Shock fizzles: all of its targets are illegal: Gladecover Scout can't be targeted (it has hexproof).",
      ]);
    }
    render(<TriggerOutcomeNotice view={viewFor(s, 'p2')} />);
    expect(screen.getByRole('status', { name: 'Abilities that did nothing' }).textContent).toContain('Grizzly Bears left the battlefield');
  });
});
