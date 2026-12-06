/**
 * Where a waiting ability comes from: the permanent whose activated or triggered ability is on the stack is marked on the table (an amber ring and a
 * badge, a stronger ring while its stack entry is pointed at or tapped), and a trigger from a card in a graveyard says where that card is. Real Oracle wordings.
 */
import { render } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { stackItems } from '../../src/board/model';
import { pointAtStack } from '../board/stack-zoom';
import { act, answer, legal, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Prodigal Pyromancer', 'Creature — Human Wizard', '{T}: This creature deals 1 damage to any target.', ['1', '2']),
  card('Bloodghast', 'Creature — Vampire Spirit', "This creature can't block.\nThis creature has haste as long as an opponent has 10 or less life.\nLandfall — Whenever a land you control enters, you may return this card from your graveyard to the battlefield.", ['2', '1']),
  card('Forest', 'Basic Land — Forest', '({T}: Add {G}.)'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
];

function settle(s: GameState): GameState {
  for (let i = 0; i < 5 && s.pending && s.pending.kind !== 'priority'; i++) {
    if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
    else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else break;
  }
  return s;
}

describe('the card a waiting ability comes from', () => {
  it("the opponent's Prodigal Pyromancer is marked while its ability is on the stack, and more strongly while its entry is pointed at", () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Prodigal Pyromancer', 'Prodigal Pyromancer'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const both = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
    s = settle(act(s, legal(s, 'p1').find((a) => a.label.startsWith('Prodigal'))!.action));
    const src = stackItems(viewFor(s, 'p2'))[0]!.sourceId!;
    expect(both).toContain(src);
    const twin = both.find((id) => id !== src)!;
    const { container, unmount } = render(<GameBoard view={viewFor(s, 'p2')} />);
    const at = (id: string) => container.querySelector(`.board-card[data-object-id="${id}"]`)!;
    expect(at(src).getAttribute('data-highlight')).toBe('source');
    expect(at(src).querySelector('[data-symbol="source"]')).not.toBeNull();
    expect(at(src).textContent).toContain('Its ability is on the stack');
    expect(at(twin).getAttribute('data-highlight')).not.toBe('source');
    pointAtStack(stackItems(viewFor(s, 'p2'))[0]!.id);
    expect(at(src).getAttribute('data-highlight')).toBe('source-focus');
    expect(at(twin).getAttribute('data-highlight')).not.toBe('source-focus');
    expect(container.querySelector('.player-panel.hl-focus')).not.toBeNull(); // its target, as before
    unmount();
  });

  it("Bloodghast's landfall trigger knows the card is in its owner's graveyard", () => {
    let s: GameState = scenario([], { p1: { graveyard: ['Bloodghast'], hand: ['Forest'] }, defs: DEFS });
    s = act(s, legal(s, 'p1').find((a) => a.label.includes('Forest'))!.action);
    const item = stackItems(viewFor(s, 'p2'))[0]!;
    expect(item.sourceWhere).toBe("Bloodghast is in Alice's graveyard.");
    const { unmount } = render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(pointAtStack(item.id).querySelector('.stack-source-where')!.textContent).toBe("Bloodghast is in Alice's graveyard.");
    unmount();
  });
});
