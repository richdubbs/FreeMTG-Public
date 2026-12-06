/**
 * Cards of another player's hand the viewer knows (CR 400.2, 402.3, 701.20a): a card the viewer saw go into that hand (returned from the battlefield, or
 * revealed by a search) stays face up for the viewer as a remembered card, never for anyone else, and is forgotten as soon as a card leaves that hand
 * unseen (the viewer can no longer tell which card left). Thoughtseize and Duress leave the rest of the hand remembered the same way.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard, PlayerId } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { knowsCard } from '../../src/core/view';
import { act, answer, castAuto, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const THOUGHTSEIZE = card('Thoughtseize', 'Sorcery', 'Target player reveals their hand. You choose a nonland card from it. That player discards that card. You lose 2 life.', '{0}');
const DURESS = card('Duress', 'Sorcery', 'Target opponent reveals their hand. You choose a noncreature, nonland card from it. That player discards that card.', '{0}');
const UNSUMMON = card('Unsummon', 'Instant', "Return target creature to its owner's hand.", '{0}');
const LAY = card('Lay of the Land', 'Sorcery', 'Search your library for a basic land card, reveal it, put it into your hand, then shuffle.', '{0}');
const BRAINSTORM = card('Brainstorm', 'Instant', 'Draw three cards, then put two cards from your hand on top of your library in any order.', '{0}');
const defs = [THOUGHTSEIZE, DURESS, UNSUMMON, LAY, BRAINSTORM];

/** Runs the spell on the stack to the end: targets (`target`, else player p2), payment, the first options of each choice, any order. */
function run(s: GameState, target?: string): GameState {
  for (let i = 0; i < 30 && s.pending; i++) {
    const d = s.pending as any;
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [target ? { kind: 'object', id: target } : { kind: 'player', id: 'p2' }] } as DecisionAnswer);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else if (d.kind === 'priority') break;
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(1, d.min ?? 0)) } as DecisionAnswer);
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) } as DecisionAnswer);
    else s = answer(s, { kind: 'ok' } as unknown as DecisionAnswer);
  }
  return s;
}
const cast = (s: GameState, name: string, target?: string): GameState => run(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), target);
/** The names `viewer` sees in `owner`'s hand ("?" for a card back). */
const handAs = (s: GameState, viewer: PlayerId | null, owner: PlayerId): string[] => {
  const v = viewFor(s, viewer as PlayerId);
  return (v.zones.hand[owner] ?? []).map((id: string) => String(v.objects[id]?.defId ?? '')).map((d) => (d.startsWith('__') ? '?' : d)).sort();
};

describe('known cards in another player\'s hand', () => {
  it('Unsummon: the returned creature stays face up for the other player, remembered, and hidden from a spectator', () => {
    let s = scenario(['Grizzly Bears', 'Island'], { p1: { hand: ['Unsummon'] }, p2: { hand: ['Island'], battlefield: ['Grizzly Bears'] }, defs });
    s = cast(s, 'Unsummon', find(s, 'Grizzly Bears', 'battlefield', 'p2'));
    expect(handAs(s, 'p1', 'p2')).toEqual(['?', 'Grizzly Bears']);
    expect(handAs(s, null, 'p2')).toEqual(['?', '?']);
    const bears = s.objects[find(s, 'Grizzly Bears', 'hand', 'p2')]!;
    expect(bears.seenEarlier).toEqual(['p1']);
    expect(knowsCard(s, bears, 'p1')).toBe(false); // a memory: it does not name the card its owner later picks from that hand
  });

  it('Lay of the Land: the revealed land is known in its hand to the other player', () => {
    let s = scenario(['Forest', 'Island'], { p1: { hand: ['Lay of the Land'], library: ['Forest', 'Island', 'Island'] }, defs });
    s = cast(s, 'Lay of the Land');
    expect(handAs(s, 'p2', 'p1')).toEqual(['Forest']);
    expect(handAs(s, null, 'p1')).toEqual(['?']);
  });

  it('Thoughtseize, then Brainstorm by its victim: the rest of the hand is known, then forgotten once two cards go back unseen', () => {
    let s = scenario(['Lightning Bolt', 'Grizzly Bears', 'Island'], {
      p1: { hand: ['Thoughtseize'] }, p2: { hand: ['Lightning Bolt', 'Grizzly Bears', 'Plains', 'Brainstorm'], library: ['Island', 'Island', 'Island', 'Island'] }, defs });
    s = cast(s, 'Thoughtseize');
    expect(handAs(s, 'p1', 'p2')).toEqual(['Brainstorm', 'Grizzly Bears', 'Plains']);
    expect(handAs(s, null, 'p2')).toEqual(['?', '?', '?']);
    s = pass(s);
    s = run(castAuto(s, 'Brainstorm', { player: 'p2' }));
    expect(handAs(s, 'p1', 'p2').every((n) => n === '?')).toBe(true);
  });

  it('Duress with nothing to take: the revealed hand stays known', () => {
    let s = scenario(['Grizzly Bears'], { p1: { hand: ['Duress'] }, p2: { hand: ['Grizzly Bears', 'Plains'] }, defs });
    s = cast(s, 'Duress');
    expect(handAs(s, 'p1', 'p2')).toEqual(['Grizzly Bears', 'Plains']);
  });
});
