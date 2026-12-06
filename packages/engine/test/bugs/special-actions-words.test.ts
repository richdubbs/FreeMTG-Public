/**
 * Actions from the hand at odd times, as the player reads them. Ninjutsu (CR 702.49a): the cost asks for "an unblocked attacker you control", so the pick
 * question names an unblocked attacking creature, and the log names the creature returned. Cycling with a cost other than mana (Street Wraith,
 * "Cycling—Pay 2 life.", CR 702.29a): the menu and the log show the em dash the card prints, not the parser's "--".
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, advanceTo, answer, find, findAll, legal, pass, scenario } from '../m3/scenario';

function card(name: string, cost: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const NINJA = card('Ninja of the Deep Hours', '{3}{U}', 'Creature — Human Ninja', 'Ninjutsu {1}{U} ({1}{U}, Return an unblocked attacker you control to hand: Put this card onto the battlefield from your hand tapped and attacking.)\nWhenever this creature deals combat damage to a player, you may draw a card.', ['2', '2']);
const WRAITH = card('Street Wraith', '{3}{B}{B}', 'Creature — Wraith', 'Swampwalk (This creature can\'t be blocked as long as defending player controls a Swamp.)\nCycling—Pay 2 life. (Pay 2 life, Discard this card: Draw a card.)', ['3', '4']);
const BEAR = card('Test Bear', '{1}{G}', 'Creature — Bear', '', ['2', '2']);

/** Two Bears attack, Bob blocks neither: the declare blockers step, Alice has priority. */
function unblocked(): GameState {
  let s = scenario(['Island'], { defs: [NINJA, WRAITH, BEAR], p1: { hand: ['Ninja of the Deep Hours', 'Street Wraith'], battlefield: ['Island', 'Island', 'Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Bear'] } });
  s = advanceTo(s, 1, 'beginCombat');
  for (let i = 0; i < 20 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  s = answer(s, { kind: 'declareAttackers', attacks: findAll(s, 'Test Bear', 'battlefield', 'p1').map((attacker) => ({ attacker, defender: 'p2' })) } as DecisionAnswer);
  for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = pass(s);
  return answer(s, { kind: 'declareBlockers', blocks: [] } as DecisionAnswer);
}

describe('special actions from the hand: the words the player reads', () => {
  it('CR 702.49a: ninjutsu asks for an unblocked attacking creature and the log names the one returned', () => {
    let s = unblocked();
    const ninjutsu = legal(s, 'p1').find((a) => a.label === 'Ninja of the Deep Hours: Ninjutsu {1}{U}');
    expect(ninjutsu).toBeDefined();
    s = act(s, ninjutsu!.action);
    if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(s.pending && 'prompt' in s.pending ? s.pending.prompt : '').toBe("Return to your hand 1 unblocked attacking creature to pay for Ninja of the Deep Hours's ability.");
    const back = (s.pending as { options: string[] }).options[1]!;
    s = answer(s, { kind: 'chooseObjects', ids: [back] } as DecisionAnswer);
    expect(s.log.some((l) => l.text === 'Alice returns Test Bear to their hand (cost of Ninja of the Deep Hours\'s ability).')).toBe(true);
    expect(s.objects[back]?.zone ?? 'hand').not.toBe('battlefield');
  });
  it('CR 702.29a: cycling with a life cost is labelled with the printed em dash', () => {
    const s = unblocked();
    const labels = legal(s, 'p1').map((a) => a.label);
    expect(labels).toContain('Street Wraith: Cycling—Pay 2 life.');
    expect(labels.some((l) => l.includes('--'))).toBe(false);
    const t = act(s, legal(s, 'p1').find((a) => a.label === 'Street Wraith: Cycling—Pay 2 life.')!.action);
    expect(t.log.some((l) => /activates Street Wraith: Cycling—Pay 2 life\./.test(l.text))).toBe(true);
    expect(find(t, 'Street Wraith', 'graveyard', 'p1')).toBeDefined();
  });
});
