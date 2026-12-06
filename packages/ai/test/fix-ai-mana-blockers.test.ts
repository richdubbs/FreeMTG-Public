/**
 * The bot's mana creatures tapped in its own main phase stay tapped through the opponent's next turn (CR 502.3), so they can't block that attack
 * (CR 509.1a). At 2 life facing a 2/2 with a Llanowar Elves as its only blocker, the bot does not tap the Elves for a spell that does nothing for its
 * defense; it still does when its lands pay, when the spell is a new blocker, when the attack is lethal anyway, or at a safe life total.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type Action, type GameState } from '@openmtg/engine';
import { act, find, scenario, type Zones } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

/** Both players answered by the bot through the bot's (p1's) first turn, to its end step: the spells p1 cast. */
function firstTurn(s: GameState): { s: GameState; cast: string[] } {
  const cast: string[] = [];
  for (let guard = 0; guard < 80 && s.pending && s.turn.number === 1 && s.turn.step !== 'end'; guard++) {
    const v = viewFor(s, s.pending.player);
    const a: Action = chooseAction(v, v.pending!, 'mana-blockers');
    if (a.type === 'cast') cast.push(s.defs[s.objects[a.card]!.defId]!.name);
    s = act(s, a);
  }
  return { s, cast };
}

function game(cards: string[], p1: Zones, p2: Zones, botLife = 2): GameState {
  const s = scenario([...new Set(cards)], { p1, p2 });
  return { ...s, players: s.players.map((p) => (p.id === 'p1' ? { ...p, life: botLife } : p)) };
}

const elvesTapped = (s: GameState): boolean => s.objects[find(s, 'Llanowar Elves', 'battlefield')]!.tapped;

describe('the bot keeps its only blocker untapped in its own turn', () => {
  it('2 life, Forest and Llanowar Elves against a Grizzly Bears: no Ancestral Communion (a card back to hand)', () => {
    const s = game(['Forest', 'Llanowar Elves', 'Ancestral Communion', 'Grizzly Bears'],
      { hand: ['Ancestral Communion'], battlefield: ['Forest', 'Llanowar Elves'], graveyard: ['Grizzly Bears'] }, { battlefield: ['Grizzly Bears'] });
    const r = firstTurn(s);
    expect(r.cast).toEqual([]);
    expect(elvesTapped(r.s)).toBe(false);
  });

  it('2 life, four Mountains and Llanowar Elves against a Grizzly Bears: no Lava Axe at an opponent on 20', () => {
    const s = game(['Mountain', 'Llanowar Elves', 'Lava Axe', 'Grizzly Bears'],
      { hand: ['Lava Axe'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Llanowar Elves'] }, { battlefield: ['Grizzly Bears'] });
    const r = firstTurn(s);
    expect(r.cast).toEqual([]);
    expect(elvesTapped(r.s)).toBe(false);
  });

  it('2 life, Forest and Llanowar Elves against a Grizzly Bears: no Earthen Arms (counters on a creature that would be tapped)', () => {
    const s = game(['Forest', 'Llanowar Elves', 'Earthen Arms', 'Grizzly Bears'],
      { hand: ['Earthen Arms'], battlefield: ['Forest', 'Llanowar Elves'] }, { battlefield: ['Grizzly Bears'] });
    const r = firstTurn(s);
    expect(r.cast).toEqual([]);
    expect(elvesTapped(r.s)).toBe(false);
  });
});

describe('the bot still casts when tapping the creature costs it nothing', () => {
  it('two Forests pay for Ancestral Communion: it is cast and the Elves stay untapped', () => {
    const s = game(['Forest', 'Llanowar Elves', 'Ancestral Communion', 'Grizzly Bears'],
      { hand: ['Ancestral Communion'], battlefield: ['Forest', 'Forest', 'Llanowar Elves'], graveyard: ['Grizzly Bears'] }, { battlefield: ['Grizzly Bears'] });
    const r = firstTurn(s);
    expect(r.cast).toEqual(['Ancestral Communion']);
    expect(elvesTapped(r.s)).toBe(false);
  });

  it('a creature spell is a new blocker: Grizzly Bears is cast with the Elves\' mana', () => {
    const s = game(['Forest', 'Llanowar Elves', 'Grizzly Bears'],
      { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Llanowar Elves'] }, { battlefield: ['Grizzly Bears'] });
    expect(firstTurn(s).cast).toEqual(['Grizzly Bears']);
  });

  it('at 20 life the Elves are not needed to block: Ancestral Communion is cast', () => {
    const s = game(['Forest', 'Llanowar Elves', 'Ancestral Communion', 'Grizzly Bears'],
      { hand: ['Ancestral Communion'], battlefield: ['Forest', 'Llanowar Elves'], graveyard: ['Grizzly Bears'] }, { battlefield: ['Grizzly Bears'] }, 20);
    expect(firstTurn(s).cast).toEqual(['Ancestral Communion']);
  });

  it('two Grizzly Bears kill it at 2 life whether the Elves block or not: Ancestral Communion is cast', () => {
    const s = game(['Forest', 'Llanowar Elves', 'Ancestral Communion', 'Grizzly Bears'],
      { hand: ['Ancestral Communion'], battlefield: ['Forest', 'Llanowar Elves'], graveyard: ['Grizzly Bears'] }, { battlefield: ['Grizzly Bears', 'Grizzly Bears'] });
    expect(firstTurn(s).cast).toEqual(['Ancestral Communion']);
  });
});

describe('paying automatically, the bot spends its needed blocker\'s mana last (CR 601.2g-h)', () => {
  it('the Elves are among the sources it asks the payment to avoid', () => {
    let s = game(['Forest', 'Llanowar Elves', 'Ancestral Communion', 'Grizzly Bears'],
      { hand: ['Ancestral Communion'], battlefield: ['Forest', 'Forest', 'Llanowar Elves'], graveyard: ['Grizzly Bears'] }, { battlefield: ['Grizzly Bears'] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Ancestral Communion', 'hand') });
    for (let guard = 0; guard < 5 && s.pending?.kind !== 'payCost'; guard++) { const v = viewFor(s, 'p1'); s = act(s, chooseAction(v, v.pending!, 'x')); }
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, 'x') as { answer: { kind: string; avoid?: string[] } };
    expect(a.answer.kind).toBe('payCost');
    expect(a.answer.avoid).toContain(find(s, 'Llanowar Elves', 'battlefield'));
  });
});
