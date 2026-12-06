/**
 * What the computer may know (CR 400.2, 402.3): it reads only its own view, so the cards it can't see (the opponent's hand, every library) change nothing
 * it sees or does; and a card it has seen in the opponent's hand that exiles every attacker (Settle the Wreckage), which they can cast now, keeps it
 * from sending more than one creature into it.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, canSee, compileCard, createGame, legalActions, viewFor, type GameState, type OracleCard, type PlayerId } from '@openmtg/engine';
import { clone } from '../../engine/src/util/clone';
import { act, scenario } from '../../engine/test/m3/scenario';
import { toDeclareAttackers } from '../../engine/test/m4/helpers';
import { chooseAction } from '../src/index';
import { DECKS, gameConfig } from './decks';

const SETTLE = compileCard({
  name: 'Settle the Wreckage', layout: 'normal', mana_cost: '{2}{W}{W}', type_line: 'Instant', colors: ['W'],
  oracle_text: 'Exile all attacking creatures target player controls. That player may search their library for that many basic land cards, put those cards onto the battlefield tapped, then shuffle.',
} as OracleCard);
const FOG = compileCard({ name: 'Fog', layout: 'normal', mana_cost: '{G}', type_line: 'Instant', colors: ['G'], oracle_text: 'Prevent all combat damage that would be dealt this turn.' } as OracleCard);
const PEEK = compileCard({ name: 'Peek', layout: 'normal', mana_cost: '{U}', type_line: 'Instant', colors: ['U'], oracle_text: "Look at target player's hand.\nDraw a card." } as OracleCard);

/** Every card `viewer` can't see gets another hidden card's definition (within each player's hands and libraries). */
function scramble(s: GameState, viewer: PlayerId): GameState {
  const t = clone(s);
  for (const p of t.players) {
    const ids = [...(t.zones.hand[p.id] ?? []), ...(t.zones.library[p.id] ?? [])].filter((id) => t.objects[id]!.kind === 'card' && !canSee(s, s.objects[id]!, viewer));
    const defs = ids.map((id) => t.objects[id]!.defId);
    ids.forEach((id, i) => { t.objects[id]!.defId = defs[(i + 7) % defs.length]!; t.objects[id]!.face = 0; });
  }
  return t;
}

const attackCount = (s: GameState): number => {
  const v = viewFor(s, 'p1');
  const a = chooseAction(v, v.pending!, 'ai-known-cards-6-86');
  if (a.type !== 'answer' || a.answer.kind !== 'declareAttackers') throw new Error('not a declaration');
  return a.answer.attacks.length;
};

/** p1 (the computer) has three Grizzly Bears; p2 (20 life, no creatures) holds `card` with four untapped Plains (or `lands`), known to p1 or not. */
function board(card: 'Settle the Wreckage' | 'Fog', o: { known: boolean; lands?: number; tapped?: boolean }): GameState {
  const lands = Array.from({ length: o.lands ?? 4 }, () => ({ name: card === 'Fog' ? 'Forest' : 'Plains', tapped: o.tapped }));
  const s = scenario(['Grizzly Bears', 'Plains', 'Forest'], { defs: [SETTLE, FOG], p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: lands, hand: [card, 'Plains'] } });
  if (o.known) for (const id of s.zones.hand['p2']!) if (s.defs[s.objects[id]!.defId]!.name === card) Object.assign(s.objects[id]!, { revealedTo: ['p1'], seenEarlier: ['p1'] }); // a finished look (Peek), CR 701.20e
  return toDeclareAttackers(s);
}

describe('the computer reads only what its seat may see', () => {
  it('in whole computer games, scrambling every card it cannot see changes neither its view nor its choice', () => {
    let checked = 0;
    for (let g = 0; g < 3; g++) {
      let s = createGame(gameConfig(`known-6-86-${g}`, DECKS[g % 3]!, DECKS[(g + 1) % 3]!));
      for (let i = 0; i < 1200 && !s.result; i++) {
        const d = s.pending!;
        const v = viewFor(s, d.player);
        const a = chooseAction(v, v.pending!, `s${g}`);
        if (d.kind !== 'priority' || i % 7 === 0) {
          const t = scramble(s, d.player);
          const w = viewFor(t, d.player);
          expect(JSON.stringify(w)).toBe(JSON.stringify(v));
          expect(chooseAction(w, w.pending!, `s${g}`)).toEqual(a);
          checked++;
        }
        const r = applyAction(s, a);
        if (r.error) break;
        s = r.state;
      }
    }
    expect(checked).toBeGreaterThan(100);
  }, 120_000);
});

describe('the computer remembers a card it has seen in the opponent\'s hand', () => {
  it('sends at most one creature into a known Settle the Wreckage the opponent can cast', () => {
    expect(attackCount(board('Settle the Wreckage', { known: false }))).toBe(3);
    expect(attackCount(board('Settle the Wreckage', { known: true }))).toBe(1);
  });
  it('still attacks with everything when the opponent cannot pay for it, or the known card is only a Fog', () => {
    expect(attackCount(board('Settle the Wreckage', { known: true, tapped: true }))).toBe(3);
    expect(attackCount(board('Settle the Wreckage', { known: true, lands: 3 }))).toBe(3);
    expect(attackCount(board('Fog', { known: true, lands: 1 }))).toBe(3);
  });
  it('after its own Peek showed the Settle the Wreckage', () => {
    let s = scenario(['Grizzly Bears', 'Plains', 'Island'], {
      defs: [SETTLE, PEEK], p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Island'], hand: ['Peek'] }, p2: { battlefield: ['Plains', 'Plains', 'Plains', 'Plains'], hand: ['Settle the Wreckage', 'Plains'] },
    });
    const cast = legalActions(s, 'p1').find((a) => a.kind === 'cast')!.action;
    s = act(s, cast);
    for (let i = 0; i < 20 && s.zones.stack.length + (s.pending?.kind === 'priority' ? 0 : 1) > 0; i++) {
      const d = s.pending!;
      if (d.kind === 'priority') { s = act(s, { type: 'pass', player: d.player }); continue; }
      const v = viewFor(s, d.player);
      s = act(s, chooseAction(v, v.pending!, 'peek'));
    }
    expect(s.zones.graveyard['p1']!.length).toBe(1);
    const settle = s.zones.hand['p2']!.find((id) => s.objects[id]!.defId === SETTLE.id)!;
    expect(viewFor(s, 'p1').objects[settle]?.defId).toBe(SETTLE.id); // seen, so the computer's view shows it
    expect(attackCount(toDeclareAttackers(s))).toBe(1);
  });
});
