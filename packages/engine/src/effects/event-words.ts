/**
 * What an event about to happen is, in a few words, for the questions a player answers about it (CR 616.1: the affected player chooses which replacement or
 * prevention effect applies first, and must know which event that is): "5 damage from Gisela, Blade of Goldnight to Gisela, Blade of Goldnight", "Mind Rot
 * being discarded". Undefined for an event without words here. A card is named only where the move shows it (a card leaving a library for a hidden zone is "a card").
 */
import type { Game } from '../core/game';
import type { Proposed } from './api';

const TO_WORDS: Record<string, string> = {
  graveyard: 'being put into a graveyard', exile: 'being exiled', hand: 'being put into a hand', library: 'being put into a library', battlefield: 'entering the battlefield',
  stack: 'being put on the stack', command: 'being put into the command zone',
};
const PUBLIC = new Set(['graveyard', 'exile', 'battlefield', 'stack', 'command']);

export function eventWords(g: Game, e: Proposed): string | undefined {
  const player = (p: string): string => g.s.players.find((x) => x.id === p)?.name ?? p;
  const plural = (n: number, w: string): string => `${n} ${w}${n === 1 ? '' : 's'}`;
  switch (e.ev) {
    case 'damage':
      return `${e.amount} damage from ${g.nameOf(e.source.id)} to ${typeof e.to === 'string' ? player(e.to) : g.nameOf(e.to.id)}`;
    case 'zoneChange': {
      // a card put face down is not named (manifest, cloak, foretell, "exile it face down", CR 708.2, 406.3)
      const hidden = e.destination.faceDown === true || e.destination.faceDownInfo !== undefined || ((e.from === 'library' || e.from === 'hand') && !PUBLIC.has(e.to) && e.destination.cause !== 'discard');
      const name = hidden ? 'a card' : g.nameOf(e.object.id);
      if (e.destination.cause === 'discard') return `${name} being discarded`;
      if (e.destination.cause === 'destroy') return `${name} being destroyed`;
      if (e.destination.cause === 'sacrifice') return `${name} being sacrificed`;
      const to = TO_WORDS[e.to];
      return to ? `${name} ${to}` : undefined;
    }
    case 'destroy':
      return `${g.nameOf(e.object.id)} being destroyed`;
    case 'draw':
      return `${player(e.player)} drawing a card`;
    case 'drawMany':
      return `${player(e.player)} drawing ${plural(e.count, 'card')}`;
    case 'mill':
      return `${player(e.player)} milling ${plural(e.count, 'card')}`;
    case 'life':
      return `${player(e.player)} ${e.change === 'gain' ? 'gaining' : 'losing'} ${e.amount} life`;
    case 'payLife':
      return `${player(e.player)} paying ${e.amount} life`;
    case 'counters':
      return `${plural(e.count, `${e.kind} counter`)} being ${e.change === 'put' ? 'put on' : 'removed from'} ${typeof e.on === 'string' ? player(e.on) : g.nameOf(e.on.id)}`;
    case 'createToken':
      return `${player(e.player)} creating ${plural(e.count, 'token')}`;
    default:
      return undefined;
  }
}
