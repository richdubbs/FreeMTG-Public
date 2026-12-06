/**
 * Cloud r3-mech: the clauses of its ops. `fromOutside` (CR 400.11b): "reveal a creature card you own from outside the game and put it into your hand", "put a card
 * you own from outside the game into your hand" (the `may` around it is the caller's).
 */
import { plain, type Clause } from './clause';
import { K } from './kernel';
import type { RenderState } from './state';
import type { StepOf } from './steps-util';
import { NoRenderer, numWord } from './text';

export const CLAUSES_R3MECH = {
  fromOutside: (s: StepOf<'fromOutside'>, st: RenderState): Clause => {
    if (s.who.ref !== 'you') throw new NoRenderer('a card from outside the game for another player');
    // edh-j-507 (CR 400.11b, 701.24a; Research // Development): "shuffle up to four cards you own from outside the game into your library"
    if (s.shuffleIn !== undefined) {
      if (s.reveal || s.exactly !== undefined || s.top === true || s.castFree === true || s.filter !== undefined || s.differentNames !== undefined || s.chooser !== undefined) throw new NoRenderer('a shuffle from outside the game other than up to a number of any cards');
      return plain(`shuffle up to ${numWord(s.shuffleIn)} cards you own from outside the game into your library`, { standalone: true });
    }
    // std-rx30 (CR 400.11b, 201.2, 608.2d): "reveal exactly two cards you own with different names from outside the game. An opponent chooses one of them. You put that
    // card into your hand." (Extrapolate the Impossible)
    if (s.exactly !== undefined || s.differentNames !== undefined || s.chooser !== undefined) {
      if (s.exactly === undefined || s.differentNames !== true || s.chooser?.ref !== 'anOpponent' || !s.reveal || s.filter !== undefined) throw new NoRenderer('another choice among cards revealed from outside the game');
      return plain(`reveal exactly ${numWord(s.exactly)} cards you own with different names from outside the game. an opponent chooses 1 of them. you put that card into your hand`, { standalone: true });
    }
    // edh-j-359 (CR 400.11b, 118.9a; Spawnsire of Ulamog): "cast any number of Eldrazi spells from among cards you own outside the game without paying their mana costs"
    if (s.castFree === true || s.anyNumber === true) {
      const kinds = s.filter?.subtypes ?? s.filter?.types;
      if (s.castFree !== true || s.anyNumber !== true || s.reveal || s.exactly !== undefined || s.top === true || s.filter === undefined || Object.keys(s.filter).length !== 1 || kinds?.length !== 1) throw new NoRenderer('a cast from outside the game other than any number of spells of one type or subtype without paying their mana costs');
      return plain(`cast any number of ${kinds[0]!} spells from among cards you own outside the game without paying their mana costs`, { standalone: true });
    }
    // "a card you own named Legion Angel" (only a name): Oracle puts the name after "you own"
    const named = s.filter !== undefined && Object.keys(s.filter).length === 1 && s.filter.name !== undefined;
    const card = s.filter === undefined || named ? 'a card' : K.np(s.filter, st, { det: 'a', head: 'card' });
    const owned = `${card} you own${named ? ` named ${s.filter!.name!}` : ''}`;
    // edh-e-41 (CR 400.11b, 401.4; The Raven's Warning): on top of your library (never revealed)
    if (s.top === true) {
      if (s.reveal) throw new NoRenderer('a revealed card from outside the game put on top of a library');
      return plain(`put ${owned} from outside the game on top of your library`);
    }
    return plain(s.reveal ? `reveal ${owned} from outside the game and put it into your hand` : `put ${owned} from outside the game into your hand`);
  },
};
