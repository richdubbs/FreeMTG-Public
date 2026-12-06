/**
 * Several of your triggered abilities from one event (CR 603.2, 603.3b, 603.6a, 603.10a) and Panharmonicon (CR 603.2d, its rulings): checked in live games
 * with an aristocrats deck, kept here as engine scenarios.
 * - Panharmonicon doubles your abilities triggered by an artifact or creature entering, also when the creature is an opponent's; it does not double an
 *   opponent's abilities, nor an ability triggered by a land entering.
 * - Creatures entering at the same time see each other (Living Death returns two Soul Wardens and a Bears: each Warden triggers for the two others).
 * - Creatures dying at the same time see each other (Wrath of God): Blood Artist triggers for every creature, Zulaport Cutthroat for each of yours.
 * - Doomed Dissenter sacrificed to Viscera Seer with Blood Artist out: the order question names both, and the one put on the stack last resolves first.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, legalActions } from '../../src/index';
import { act, answer, castAuto, find, passBoth, scenario } from '../m3/scenario';

const card = (name: string, cost: string, type: string, text: string, pt: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard);
const DISSENTER = card('Doomed Dissenter', '{1}{B}', 'Creature — Human', 'When this creature dies, create a 2/2 black Zombie creature token.', ['1', '1']);
const SEER = card('Viscera Seer', '{B}', 'Creature — Vampire Wizard', 'Sacrifice a creature: Scry 1. (Look at the top card of your library. You may put that card on the bottom.)', ['1', '1']);
const TRACKER = card('Tireless Tracker', '{2}{G}', 'Creature — Human Scout', 'Landfall — Whenever a land you control enters, investigate. (Create a Clue token. It\'s an artifact with "{2}, Sacrifice this token: Draw a card.")\nWhenever you sacrifice a Clue, put a +1/+1 counter on this creature.', ['3', '2']);

const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const tokens = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token').length;
/** Resolve everything: orders as offered, targets the opponent, says yes. */
function settle(s: GameState): GameState {
  for (let i = 0; i < 80 && s.pending; i++) {
    const p = s.pending;
    if (p.kind === 'priority') { if (!s.zones.stack.length) break; s = act(s, { type: 'pass', player: p.player }); continue; }
    if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else throw new Error(`unexpected question ${p.kind}: ${p.prompt}`);
  }
  return s;
}
function toTurn2Main(s: GameState): GameState {
  for (let i = 0; i < 200 && !(s.turn.activePlayer === 'p2' && s.turn.step === 'main1'); i++) {
    const p = s.pending!;
    if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer);
    else s = act(s, { type: 'pass', player: p.player });
  }
  return s;
}

describe('your triggers from one event', () => {
  it('Panharmonicon: Raise the Alarm makes Soul Warden trigger four times', () => {
    let s = scenario(['Panharmonicon', 'Soul Warden', 'Raise the Alarm', 'Plains'], { p1: { hand: ['Raise the Alarm'], battlefield: ['Panharmonicon', 'Soul Warden', 'Plains', 'Plains'] } });
    s = settle(passBoth(castAuto(s, 'Raise the Alarm')));
    expect(life(s, 'p1')).toBe(24);
  });

  it('Panharmonicon: an opponent\'s creature entering doubles your Soul Warden, not theirs', () => {
    let s = scenario(['Panharmonicon', 'Soul Warden', 'Grizzly Bears', 'Forest'], { p1: { battlefield: ['Panharmonicon', 'Soul Warden'] }, p2: { hand: ['Grizzly Bears'], battlefield: ['Soul Warden', 'Forest', 'Forest'] } });
    s = toTurn2Main(s);
    s = settle(passBoth(castAuto(s, 'Grizzly Bears', { player: 'p2' })));
    expect(life(s, 'p1')).toBe(22);
    expect(life(s, 'p2')).toBe(21);
  });

  it('Panharmonicon: a land entering is not doubled (Tireless Tracker makes one Clue)', () => {
    let s = scenario(['Panharmonicon', 'Forest'], { p1: { hand: ['Forest'], battlefield: ['Panharmonicon', 'Tireless Tracker'] }, defs: [TRACKER] });
    const land = legalActions(s, 'p1').find((a) => (a.action as { card?: string }).card === find(s, 'Forest', 'hand'))!;
    s = settle(act(s, land.action));
    expect(tokens(s)).toBe(1);
  });

  it('CR 603.6a: two Soul Wardens returned by Living Death each see the other creatures enter', () => {
    let s = scenario(['Living Death', 'Soul Warden', 'Swamp', 'Grizzly Bears'], { p1: { hand: ['Living Death'], battlefield: Array<string>(5).fill('Swamp'), graveyard: ['Soul Warden', 'Soul Warden', 'Grizzly Bears'] } });
    s = settle(passBoth(castAuto(s, 'Living Death')));
    expect(life(s, 'p1')).toBe(24);
  });

  it('CR 603.10a: Wrath of God: Blood Artist sees all five deaths, Zulaport Cutthroat your four; Doomed Dissenter makes its Zombie', () => {
    let s = scenario(['Blood Artist', 'Zulaport Cutthroat', 'Wrath of God', "Ajani's Pridemate", 'Plains', 'Grizzly Bears'], {
      p1: { hand: ['Wrath of God'], battlefield: [...Array<string>(4).fill('Plains'), 'Blood Artist', 'Zulaport Cutthroat', 'Doomed Dissenter', "Ajani's Pridemate"] },
      p2: { battlefield: ['Grizzly Bears'] },
      defs: [DISSENTER],
    });
    s = passBoth(castAuto(s, 'Wrath of God'));
    expect(s.pending?.kind).toBe('order');
    s = settle(s);
    expect(life(s, 'p1')).toBe(29);
    expect(life(s, 'p2')).toBe(11);
    expect(tokens(s)).toBe(1);
  });

  it('CR 603.3b: Doomed Dissenter sacrificed with Blood Artist out: the order chosen is the order they resolve in', () => {
    let s = scenario(['Blood Artist', 'Plains'], { p1: { battlefield: ['Blood Artist', 'Viscera Seer', 'Doomed Dissenter'] }, defs: [DISSENTER, SEER] });
    const seer = find(s, 'Viscera Seer', 'battlefield');
    s = act(s, legalActions(s, 'p1').find((a) => (a.action as { source?: string }).source === seer)!.action);
    expect(s.pending?.kind).toBe('chooseObjects');
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Doomed Dissenter', 'battlefield')] });
    expect(s.pending?.kind).toBe('order');
    const items = s.pending!.kind === 'order' ? s.pending!.items : [];
    expect(items.map((x) => x.label.split(':')[0])).toEqual(['Blood Artist', 'Doomed Dissenter']);
    // Doomed Dissenter first (bottom), Blood Artist last: Blood Artist resolves first, before the Zombie exists
    s = answer(s, { kind: 'order', ids: [items[1]!.id, items[0]!.id] });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
    expect(s.zones.stack.map((id) => s.objects[id]!.stack?.sourceName)).toEqual(['Viscera Seer', 'Doomed Dissenter', 'Blood Artist']);
    s = act(act(s, { type: 'pass', player: 'p1' }), { type: 'pass', player: 'p2' });
    expect(life(s, 'p2')).toBe(19);
    expect(tokens(s)).toBe(0);
  });
});
