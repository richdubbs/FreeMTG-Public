/**
 * Online errors in words a player can act on (milestone 9): the server's reply errors (`OnlineError`, packages/server/src/online/api.ts) and the link's
 * own (OnlineLink.ts), each with what to check. The server's own message is kept as the detail: it names the port, the address or the deck problem.
 * M12-5b: a 3-4 player game's `gameFull` (a seat taken, its code spent) and `notStarted` (every seat must be taken) have their own words.
 */
import type { OnlineError } from '@openmtg/server/online';
import { formatOption } from '../decks/formats';

export interface ExplainedError {
  /** One sentence: what went wrong. */
  message: string;
  /** What to do about it (absent when the message says it all). */
  hint?: string;
  /** Lines to list (a deck's problems). */
  details?: string[];
}

/**
 * `port`: the UDP port the guest tried or the host chose, for the port-forwarding hint. `hosting`: the error answers this player's own Host game (a
 * refused deck is then the host's own, for the format they picked).
 */
export function explainOnlineError(e: OnlineError, ctx: { port?: number; hosting?: boolean } = {}): ExplainedError {
  const port = ctx.port !== undefined ? `UDP ${ctx.port}` : 'the game port (UDP)';
  const details = e.details?.length ? { details: [...e.details] } : {};
  switch (e.code) {
    case 'badCode':
      return {
        message: 'Wrong join code: the host did not accept it.',
        hint: 'Check the code with the host (four groups of four letters and digits). A host who leaves and hosts again gets a new code.',
      };
    case 'timeout':
      // a request this page's own FreeMTG server did not answer (OnlineLink's command timeout): nothing to do with the host's address or router
      if (/^The local (?:FreeMTG|OpenMTG) server did not answer/.test(e.message)) {
        return { message: 'Your FreeMTG server did not answer in time.', hint: 'Check that FreeMTG is still running, then try again: what you asked for may have gone through.' };
      }
      return {
        message: 'The host did not answer in time.',
        hint:
          `Check the address and the port, and that the host is still on the "Waiting for the other player" screen. The host's router must forward ${port} ` +
          "to the host's PC, and the host's firewall must allow FreeMTG (Node.js) on that port. Both PCs must be connected to the internet (or to the same " +
          'home network, using the host PC\'s local address).',
      };
    case 'hostNotFound':
      return {
        message: 'That address could not be found.',
        hint: `${e.message} Check the address the host gave you: an IP address such as 203.0.113.7, or a name. Check also that this PC is connected to the internet: without a connection no name can be found.`,
      };
    case 'version':
      return {
        message: 'The two FreeMTG versions do not match.',
        hint: `${e.message} Both players need the same FreeMTG version: update the older one, then try again.`,
      };
    case 'rulesPack':
      return { message: 'The two rules packs do not match.', hint: `${e.message} Both players need the same rules pack: update the older one.` };
    case 'gameFull':
      // M12-5b: in a 3-4 player game each join code admits one player into its seat; a code that seated someone already is spent.
      return /seat/i.test(e.message)
        ? { message: 'That seat is taken.', hint: `${seatTaken(e.message)}Each join code admits one player: ask the host for the code of a seat that is still open.` }
        : { message: 'The host already has another player in this game.', hint: 'The game may have started already. Ask the host to host a new game for you.' };
    case 'deckRejected':
      if (ctx.hosting) {
        return { message: 'Your deck does not fit the format you picked.', hint: `${withFormatName(e.message)} Choose another deck or another format, then host again.`, ...details };
      }
      return { message: 'The deck was refused for this game.', hint: `${withFormatName(e.message)} Choose another deck and join again.`, ...details };
    case 'portInUse':
      return { message: e.message, hint: 'Pick another port (and forward that one on the router instead), or close the program that uses it.' };
    case 'noCardData':
      return { message: 'Hosting needs the card data on this PC.', hint: e.message };
    case 'busy':
      return { message: 'A game is already open on this FreeMTG server.', hint: 'Return to it, or leave it first.' };
    case 'disconnected':
      return { message: e.message || 'Lost the connection.', hint: 'Check that FreeMTG is still running; the game waits for a short while.' };
    case 'closed':
      return { message: e.message || 'The game is closed.' };
    case 'stale':
      return { message: 'The game moved on before that action arrived.', hint: 'Look at the board again and choose once more.' };
    case 'notStarted':
      return { message: /every seat/i.test(e.message) ? 'The game starts when every seat is taken.' : 'The game starts when the other player joins.' };
    case 'rateLimited':
      return { message: 'Too many actions at once; wait a moment.' };
    case 'manualRejected':
      return { message: e.message || 'The host did not accept your adjustments by hand.' };
    case 'badMessage':
      return { message: e.message, ...details };
    default:
      return { message: e.message, ...details };
  }
}

/** The seat number of the host's "Seat N is taken (...)" refusal as a sentence of its own, so the hint does not repeat the refusal's own wording. */
function seatTaken(message: string): string {
  const m = /\bSeat (\d+)\b/.exec(message);
  return m ? `Seat ${m[1]} already has its player. ` : '';
}

/** The host names its format by its id ("for commander."): the format's own name instead ("for Commander."). */
function withFormatName(message: string): string {
  return message.replace(/\bfor ([a-z]+)\.$/, (_, id: string) => `for ${formatOption(id).name}.`);
}

/**
 * Why a guest was turned away, as the host's own server reports it (a 'refused' notice: "Refused a connection: <the words the guest was told>"), in words
 * for the host: the host's waiting screen shows it, so a host whose friend could not get in sees why.
 */
export function refusedJoinText(notice: string): string {
  const reason = notice.replace(/^Refused a connection:\s*/, '').trim();
  const deck = /^Your deck cannot be used for ([a-z]+)\.$/.exec(reason);
  if (deck) return `A player tried to join, but their deck cannot be used for ${formatOption(deck[1]!).name}. They need to choose another deck.`;
  if (/^Seat \d+ is taken|^This seat is taken/.test(reason)) return 'A player tried to join with the code of a seat that is already taken. Give them the code of a seat that is still open.';
  if (/already has two players|Another player is joining/.test(reason)) return 'Another player tried to join, but this game already has its player.';
  if (/join code/i.test(reason)) return 'A player tried to join with a wrong join code.';
  return `A player tried to join and was turned away: ${reason}`;
}

/** A closed game's reason ("host left: the host left the game", the guest's link layer's wording): the reason once, in plain words. */
export function closedReasonText(reason: string | undefined, fallback: string): string {
  if (!reason) return fallback;
  const host = /^host left:\s*(.*)$/.exec(reason);
  if (host) return /host/i.test(host[1]!) ? host[1]! : host[1] ? `the host left (${host[1]})` : 'the host left the game';
  return reason;
}
