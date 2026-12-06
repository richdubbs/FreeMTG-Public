/**
 * A player's identity disc (Arena-style avatar): life (CR 119) large in a glowing disc, the name with the turn and priority badges, poison
 * counters (CR 122.1f) and other player counters (CR 122.1), designations (monarch CR 726, initiative CR 727, city's blessing CR 702.131c, an enduring story, Storied reminder text), speed (CR 702.179,
 * shown once the player has speed; "max" at 4, CR 702.179e), and the mana
 * pool (CR 106.4). Clickable when the current decision lets the player pick this player (a target, CR 115.1): the whole disc is the click target and the
 * name chip is the keyboard's button. The fx layer aims hits at the disc (`data-fx="avatar"`).
 *
 * The piles beside it (`Piles`): library (CR 401.3: any player may count it; the cards are never shown, CR 400.2), graveyard, exile and command zone
 * viewers (CR 404, 406, 408), each drawn as a small pile of cards the animations fly into, and the hand count (CR 402). In a replay's open view
 * (`view.open`, replays design 6), where nothing is hidden, the library is a zone viewer too, its cards in order, top first.
 *
 * M11-2 (m11 design 5.2, 5.4): in a Commander game the player's commanders have their own place beside the piles (CommandZone.tsx; the command pile keeps
 * emblems and the like), and the disc lists the combat damage each commander has dealt this player, "N / 21" (CR 903.10a, 704.6c), highlighted from 15 and
 * popped by the animator on each `commanderDamage` event; no line when the variant has no commander damage rule (its `damageLimit` is null).
 * CR 702.139a: a player's revealed companion beside the piles too, for every viewer (CompanionSlot.tsx).
 */
import { FitName } from './FitName';
import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { decidingPlayer, dungeonOfObject, topCardRevealed, waitingActivity, type GameState, type GameView, type PlayerState } from '@openmtg/engine';
import { useBoard } from './context';
import { CardBack } from './cardRenderer';
import { OwnerSleeve } from './sleeves';
import { ManaPool } from './ManaPool';
import { MarkerStrip, usePromptMark, useTargetMarkers } from './Markers';
import { playerShieldMarkers, playerSkipMarkers, playerTurnMarkers } from './lasting';
import { commanderDamageLines, commanderDamageTable, discDamageLines } from './commander';
import { CommandZone } from './CommandZone';
import { CompanionSlot } from './CompanionSlot';
import { attachmentsOf, cardCount, isHidden, objectName, playerName } from './model';
import { PileTop, ZoneViewer } from './ZoneViewer';
import { usePlayerDeckName, DeckColorMarks, usePlayerDeckExtra } from './deckNames';
import { counterMark, useMarkHelp } from './markHelp';
import { whoseOf } from '../cards/objectStatus';

/** A life total as the disc draws it: the last whole number it had while a value is missing or not a number, never "NaN" (CR 119.1: a number). */
export function useShownLife(life: unknown): number | null {
  const last = useRef<number | null>(null);
  if (typeof life === 'number' && Number.isFinite(life)) last.current = life;
  return last.current;
}

/**
 * The deciding badge's tooltip for another player's decision, from the view's stand-in (core/view.ts redactDecision): who decides and, when its kind is
 * public, what ("Carol has priority", "Bob is deciding: declare blockers"), never the stand-in's "the other player", which reads wrong with 3-4 players.
 */
export function othersDecisionTitle(view: GameView): string {
  const d = view.pending;
  if (!d) return 'This player is deciding';
  const who = playerName(view, decidingPlayer(d));
  const forWhom = d.decidedBy !== undefined && d.decidedBy !== d.player ? ` for ${playerName(view, d.player)}` : '';
  if (d.kind === 'priority' && d.prompt.startsWith('Waiting for the other player: priority')) return `${who} has priority${forWhom}: they may act or pass`;
  const doing = waitingActivity(d);
  return `${who} is deciding${forWhom}${doing ? `: ${doing}` : ''}`;
}

export function PlayerPanel({ player, position }: { player: PlayerState; position: 'top' | 'bottom' }) {
  const board = useBoard();
  const life = useShownLife(player.life);
  const { view, interaction, watching } = board;
  const targetMarkers = useTargetMarkers(player.id);
  const promptMark = usePromptMark(player.id);
  const deckName = usePlayerDeckName(player.id);
  const deckExtra = usePlayerDeckExtra(player.id);
  const id = player.id;
  // CR 103.1: before the play order is chosen (turn 0: coin flip, mulligans) nobody is the active player yet, whatever the engine's placeholder says.
  const active = view.turn.number > 0 && view.turn.activePlayer === id;
  // the player who answers: another player who makes this player's decisions (Master Warcraft, Odric, CR 724.1) when one does
  const deciding = view.pending !== null && view.pending !== undefined && decidingPlayer(view.pending) === id;
  // CR 117: only the viewer's own decision is known. The view turns every other player's decision into a 'priority' stand-in (core/view.ts), so for them
  // the badge says only that they are deciding; the stand-in's prompt goes in the tooltip.
  // CR 724.5: a controlled player's decision is the controller's to make
  const decider = view.pending ? decidingPlayer(view.pending) : null;
  const ownPriority = deciding && view.viewer === decider && view.pending?.kind === 'priority';
  const decidingTitle = view.viewer === decider ? 'You must act or decide now' : othersDecisionTitle(view);
  const d = view.designations;
  const you = view.viewer === id;
  // The player's dungeon in the command zone and the room their venture marker is on (CR 309.4), and the dungeons they completed (CR 309.7)
  const dungeonObj = view.zones.command.map((o) => view.objects[o]).find((o) => o !== undefined && o.owner === id && dungeonOfObject(o) !== undefined);
  const dungeon = dungeonOfObject(dungeonObj);
  const room = dungeon && dungeonObj ? dungeon.rooms[dungeonObj.ventureRoom ?? 0] : undefined;
  const completed = d.completedDungeons?.[id] ?? [];

  const selectable = board.selectable.has(id);
  const selected = board.selected.has(id);
  const focused = board.focusStack !== null && (board.targeted.get(id) ?? []).includes(board.focusStack);
  const clickable = interaction.onPlayerClick !== undefined && (selectable || selected);
  const highlight = selected ? 'selected' : focused ? 'focus' : selectable ? 'selectable' : targetMarkers.length ? 'targeted' : undefined;
  const click = () => interaction.onPlayerClick?.(id);
  // A pointer click anywhere on a choosable player's disc picks the player, except on the panel's own controls; the name chip stays the keyboard's button.
  const panelClick = (e: MouseEvent) => {
    if (!clickable || (e.target as Element).closest('button, [role="button"], [role="dialog"]')) return;
    click();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      click();
    }
  };
  const status = player.conceded ? 'Conceded' : player.hasLost ? 'Lost' : view.result?.winner === id ? 'Won' : null;
  const extraCounters = Object.entries(player.counters).filter(([, n]) => n > 0);
  const lifeTone = life === null ? '' : life <= 5 ? ' is-critical' : life <= 10 ? ' is-low' : '';
  // A name longer than the disc can show on two lines is also written in full beside the disc.
  const longName = isLongName(player.name);
  const allDamage = commanderDamageLines(view, player);
  // M12-4a (C18): with many commanders at the table the disc shows the highest three and "+N"; the popover has the whole table.
  const { shown: damage, more: moreDamage } = discDamageLines(allDamage);
  const [tableOpen, setTableOpen] = useState(false);
  const speed = d.speed?.[id];
  // CR 701.54c: how many times the Ring has tempted this player (The Ring emblem has one more ability per temptation, up to four)
  const tempted = d.ring?.[id]?.tempted ?? 0;
  const ringBearerId = d.ring?.[id]?.bearer;
  const ringBearerName =
    ringBearerId !== undefined && view.objects[ringBearerId]?.zone === 'battlefield' ? objectName(view, ringBearerId) : undefined;
  const ringWho = you && !watching ? 'you' : player.name;
  const ringNow =
    tempted > 0
      ? `The Ring has tempted ${ringWho} ${tempted} time${tempted === 1 ? '' : 's'}${ringBearerName ? ` (Ring-bearer: ${ringBearerName})` : ''}.`
      : undefined;
  // the game-wide marks are buttons: a click opens a note under the marks saying what the mark does (markHelp.tsx)
  const help = useMarkHelp(ringNow ? { ring: ringNow } : undefined);
  // CR 303.4, 702.5a: Auras attached to this player (a Curse) are drawn on their controller's side; the enchanted player's panel names them.
  const enchantedBy = attachmentsOf(view, id);
  // CR 702.40a, 702.117a, 702.108a: the spells this player cast this turn (storm counts every player's; surge, prowess and "second spell each turn" read it)
  const spellsThisTurn = player.turnStats?.spellsCast ?? 0;
  const hasStats = enchantedBy.length > 0 || player.poison > 0 || extraCounters.length > 0 || d.monarch === id || d.initiative === id || d.citysBlessing?.includes(id) || d.enduringStory?.includes(id) || speed !== undefined || tempted > 0 || room !== undefined || completed.length > 0;

  return (
    <section
      className={`player-panel panel-${position}${you ? ' is-you' : ''}${active ? ' is-active' : ''}${deciding ? ' is-deciding' : ''}${highlight ? ` hl-${highlight}` : ''}`}
      aria-label={`${player.name}${you && !watching ? ' (you)' : ''}`}
      data-player-id={id}
      data-highlight={highlight}
      data-fx="avatar"
      onClick={panelClick}
    >
      <div className={`avatar-disc${lifeTone}`}>
        <span className="avatar-ring" aria-hidden="true" />
        <span className="stat stat-life" role="img" aria-label={`Life ${life ?? 'unknown'}`} title="Life total">
          {life ?? '–'}
        </span>
        <div
          className={`player-id${clickable ? ' is-clickable' : ''}`}
          {...(clickable ? { role: 'button', tabIndex: 0, onClick: click, onKeyDown: onKey, 'aria-pressed': selected, 'aria-label': `Choose ${player.name}` } : {})}
        >
          <span className={`player-name${longName ? ' is-long' : ''}`}>
            <FitName name={player.name} />
          </span>
        </div>
        {(damage.length > 0 || moreDamage > 0) && (
          <div className="disc-commander-damage">
            {damage.map((l) => (
              <button
                key={l.commander}
                type="button"
                className={`stat stat-commander-damage${l.high ? ' is-high' : ''}`}
                data-commander-damage={l.commander}
                aria-label={`Commander damage from ${l.name}: ${l.amount} of ${l.limit}`}
                title={`Commander damage from ${l.name}: ${l.amount} / ${l.limit} (${l.limit} or more from one commander loses the game)`}
                onClick={(e) => {
                  e.stopPropagation();
                  setTableOpen((o) => !o);
                }}
              >
                <span className="commander-damage-icon" aria-hidden="true">♛</span>
                {l.amount}
              </button>
            ))}
            {moreDamage > 0 && (
              <button
                type="button"
                className="stat stat-commander-more"
                aria-expanded={tableOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setTableOpen((o) => !o);
                }}
                title="Commander damage of the whole table"
              >
                +{moreDamage}
              </button>
            )}
          </div>
        )}
        {(active || deciding || status) && (
          <div className="disc-badges">
            {active && (
              <span className="badge badge-turn" title="Active player">
                Turn
              </span>
            )}
            {deciding && (
              <span className="badge badge-deciding" title={decidingTitle}>
                {ownPriority ? 'Priority' : 'Deciding'}
              </span>
            )}
            {status && <span className="badge badge-status">{status}</span>}
          </div>
        )}
      </div>
      <div className="player-meta">
        {longName && <span className="player-fullname">{player.name}{you && !watching ? ' (you)' : ''}</span>}
        {(hasStats || spellsThisTurn > 0) && (
          <div className="player-stats">
            {player.poison > 0 && (
              <button {...help.mark('poison')} className="stat stat-poison stat-mark" aria-label={`Poison ${player.poison} of 10`} title={poisonTitle(player.poison)}>
                ☠ {player.poison}/10
              </button>
            )}
            {extraCounters.map(([name, n]) => {
              const key = counterMark(name);
              const title = name === 'rad' ? RAD_TITLE : `${name} counters`;
              return key ? (
                <button key={name} {...help.mark(key)} className="stat stat-mark" title={title}>
                  {name} {n}
                </button>
              ) : (
                <span key={name} className="stat" title={title}>
                  {name} {n}
                </span>
              );
            })}
            {enchantedBy.map((o) => (
              <span key={o} className="stat stat-enchanted-by" data-object-id={o} title={`Attached to ${player.name}`}>
                Enchanted by {objectName(view, o)}
                {/* whose it is: with several opponents, the player its triggers pay (CR 303.4e, 800.4) */}
                {view.objects[o]?.controller !== undefined && ` (${whoseOf(view, view.objects[o]!.controller)})`}
              </span>
            ))}
            {d.monarch === id && (
              <button {...help.mark('monarch')} className="stat stat-mark" title="The monarch: at the beginning of the monarch's end step, they draw a card. Whenever a creature deals combat damage to the monarch, its controller becomes the monarch.">
                Monarch
              </button>
            )}
            {d.initiative === id && (
              <button {...help.mark('initiative')} className="stat stat-mark" title="The initiative: whenever one or more creatures a player controls deal combat damage to the player with the initiative, that player takes the initiative. Whenever a player takes the initiative and at the beginning of their upkeep, they venture into Undercity.">
                Initiative
              </button>
            )}
            {dungeon && room && (
              <button {...help.mark('dungeon')} className="stat stat-dungeon stat-mark" title={`Venture marker: ${dungeon.name}, ${room.name}: ${room.text}`}>
                <span className="stat-dungeon-name">{dungeonShortName(dungeon.name)}:</span> <span className="stat-dungeon-room">{room.name}</span>
              </button>
            )}
            {completed.length > 0 && (
              <span className="stat" title={`Completed dungeons: ${completed.join(', ')}`}>
                Dungeons {completed.length}: {completed.join(', ')}
              </span>
            )}
            {d.citysBlessing?.includes(id) && (
              <button {...help.mark('citysBlessing')} className="stat stat-mark" title="City's blessing: kept for the rest of the game. Ascend: a player who controls ten or more permanents gets the city's blessing.">
                City's blessing
              </button>
            )}
            {d.enduringStory?.includes(id) && (
              <button {...help.mark('enduringStory')} className="stat stat-mark" title="Enduring story: kept for the rest of the game (Storied: three or more artifacts, legendaries and/or Sagas)">
                Enduring story
              </button>
            )}
            {tempted > 0 && (
              <button {...help.mark('ring')} className="stat stat-ring stat-mark" title={`The Ring has tempted ${player.name} ${tempted} time${tempted === 1 ? '' : 's'}; The Ring emblem has ${Math.min(4, tempted)} of its 4 abilities`}>
                The Ring {Math.min(4, tempted)}/4
              </button>
            )}
            {spellsThisTurn > 0 && (
              <span className="stat stat-spells-cast" aria-label={`Spells cast this turn: ${spellsThisTurn}`} title="Spells this player cast this turn (storm counts the spells of every player)">
                {spellsThisTurn} {spellsThisTurn === 1 ? 'spell' : 'spells'} this turn
              </span>
            )}
            {speed !== undefined && (
              <button {...help.mark('speed')} className="stat stat-speed stat-mark" aria-label={`Speed ${speed}`} title="Speed: increases once on each of your turns when an opponent loses life; max speed is 4">
                Speed {speed >= 4 ? `${speed} (max)` : speed}
              </button>
            )}
          </div>
        )}
        {help.note}
        <ManaPool pool={player.manaPool} ownerName={player.name} view={view} owner={id} />
        <MarkerStrip markers={[...targetMarkers, ...promptMark, ...playerShieldMarkers(view, id), ...playerSkipMarkers(view, id), ...playerTurnMarkers(view, id)]} />
        {tableOpen && moreDamage > 0 && <CommanderDamageTable onClose={() => setTableOpen(false)} />}
      </div>
    </section>
  );
}

/** M12-4a (m12 design 5.3 item 3): every player's combat damage from every commander (CR 903.10a), highlighted from the limit minus 6 as on the discs. */
function CommanderDamageTable({ onClose }: { onClose: () => void }) {
  const { view } = useBoard();
  const t = commanderDamageTable(view);
  return (
    <div className="commander-table" role="dialog" aria-label="Commander damage" onClick={(e) => e.stopPropagation()}>
      <table>
        <thead>
          <tr>
            <th scope="col">Player</th>
            {t.commanders.map((c) => (
              <th key={c.card} scope="col">
                {c.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.rows.map((r) => (
            <tr key={r.player}>
              <th scope="row">{r.name}</th>
              {r.cells.map((n, i) => (
                <td key={t.commanders[i]!.card} className={n >= t.limit - 6 ? 'is-high' : undefined}>
                  {n > 0 ? `${n} / ${t.limit}` : '-'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" onClick={onClose}>
        Close
      </button>
    </div>
  );
}

/**
 * A player's library as a pile of card backs with its count (CR 401.3). CR 401.5: the top card face up when this viewer may look at it ("You
 * may look at the top card of your library any time"); the engine's view holds it only for that player (core/view.ts#canSee), so everybody else still
 * sees a back. RPL-2 (replays design 6): in a replay's open view, which holds every library in order (core/view.ts#openView), it is a zone viewer that
 * lists the cards top first (`zones.library` is top first).
 */
/** A library with this many cards or fewer is flagged "Low" (CR 121.4, 704.5b: drawing from an empty library loses). */
export const LOW_LIBRARY = 5;

function LibraryPile({ player }: { player: PlayerState }) {
  const { view, playable, manaOnly, selectable, selected, interaction } = useBoard();
  const id = player.id;
  const library = view.zones.library[id] ?? [];
  if (view.open === true) return <ZoneViewer zoneKey={`${id}:library`} title="Library" ownerName={player.name} ids={library} rule="CR 401" pile="library" playerId={id} />;
  const libraryTop = library[0];
  const topSeen = libraryTop !== undefined && view.objects[libraryTop] !== undefined && !isHidden(view.objects[libraryTop]!);
  // The viewer's own library: "you may look at it" (CR 401.5); another player's library whose top card the viewer sees (revealed to all, Courser of Kruphix,
  // CR 701.20b; or only to the viewer, by a permission to look): it is seen, without saying by whom
  // "Play with the top card of your library revealed" (Future Sight, Courser of Kruphix; CR 401.2): every player sees it, its owner is told so too
  const topPublic = topSeen && topCardRevealed(view as unknown as GameState, libraryTop!, id);
  const topWords = topPublic ? 'top card revealed to every player' : view.viewer === id ? 'you may look at the top card' : 'top card seen';
  // The top card may be played or chosen from here (Future Sight, Courser of Kruphix: CR 401.5, 601.3, 305.1): flagged like a graveyard with playable
  // cards, and a click on the pile is a click on that card (the prompt opens its actions).
  const usable = topSeen && (playable.has(libraryTop!) || manaOnly.has(libraryTop!));
  // a playable top card is also clickable (selectable) while the player has priority: flagged once, as playable, so no question seems to wait (as ZoneViewer)
  const choosable = topSeen && !usable && (selectable.has(libraryTop!) || selected.has(libraryTop!));
  const explainTop = topSeen && interaction.explainable?.includes(libraryTop!) === true; // a top card it may be cast from that can't be cast now: a click says why (CR 601.3)
  const clickTop = (usable || choosable || explainTop) && interaction.onObjectClick !== undefined ? () => interaction.onObjectClick!(libraryTop!) : null;
  // CR 121.4, 704.5b: a player who must draw from an empty library loses the next time state-based actions are checked: said before it happens
  const empty = library.length === 0 && !view.result;
  // A library about to run out (LOW_LIBRARY cards or fewer) is flagged too, for every player, so the loss above is seen coming
  const low = !empty && library.length <= LOW_LIBRARY && !view.result;
  const flags = [usable ? 'playable' : null, choosable ? 'to choose' : null, empty ? 'Empty' : null, low ? 'Low' : null].filter((x): x is string => x !== null);
  return (
    <span
      className={`pile pile-library${usable ? ' has-playable' : ''}${choosable ? ' has-selectable' : ''}${empty ? ' is-empty-library' : ''}${low ? ' is-low-library' : ''}`}
      data-fx="pile"
      data-pile="library"
      data-player-id={id}
      {...(clickTop
        ? {
            role: 'button',
            tabIndex: 0,
            onClick: clickTop,
            onKeyDown: (e: KeyboardEvent) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              clickTop();
            },
          }
        : topSeen
          ? {}
          : { role: 'img' })}
      aria-label={`Library: ${cardCount(library.length)}${topSeen ? `; ${topWords}: ${view.defs[view.objects[libraryTop!]!.defId]?.name ?? 'a card'}` : ''}${usable ? ', playable' : ''}${choosable ? ', to choose' : ''}${empty ? '; empty: drawing a card from it loses the game' : ''}${low ? '; low: a draw from an empty library loses the game' : ''}`}
      title={`${topSeen ? `Cards in library; ${topWords}` : 'Cards in library'}${empty ? '; empty: a player who has to draw from an empty library loses the game' : ''}`}
    >
      {topSeen ? (
        <PileTop id={libraryTop} />
      ) : (
        <span className={`pile-art${library.length > 0 ? '' : ' is-empty'}`} aria-hidden="true">
          {library.length > 0 ? (
            <OwnerSleeve owner={id}>
              <CardBack size="small" />
            </OwnerSleeve>
          ) : (
            <span className="pile-empty" />
          )}
        </span>
      )}
      <span className="zone-title">Lib</span> <span className="count">{library.length}</span>
      {flags.map((f) => (
        <span key={f} className="zone-flag">
          {f}
        </span>
      ))}
    </span>
  );
}

/** CR 729.1: the rule of rad counters, which have an ability of their own. */
const RAD_TITLE =
  "Rad counters: at the beginning of this player's precombat main phase, they mill that many cards; for each nonland card milled, they lose 1 life and remove a rad counter.";

/** Library, graveyard, exile and command zone of one player as small card piles (the top card face up where the zone is public), and the hand count. */
export function Piles({ player }: { player: PlayerState }) {
  const { view, playable, interaction } = useBoard();
  const id = player.id;
  const handCount = view.zones.hand[id]?.length ?? 0;
  // A big own hand (more than seven cards) narrows its cards until they can't be told apart or counted: the count is then shown, with how many of them
  // can be played now (the same cards the hand marks as playable).
  const bigOwn = view.viewer === id && view.open !== true && handCount > 7;
  const ready = bigOwn && interaction.onObjectClick !== undefined ? (view.zones.hand[id] ?? []).filter((o) => playable.has(o)).length : 0;
  const graveyard = [...(view.zones.graveyard[id] ?? [])].reverse();
  const exile = [...view.zones.exile].filter((o) => view.objects[o]?.owner === id).reverse();
  // M11-2: commanders are shown by the command zone panel, not in this pile (only for a Commander game: nothing changes elsewhere).
  const commanderCards = new Set(view.players.flatMap((p) => (p.commanders ?? []).map((c) => c.card)));
  const command = view.zones.command.filter((o) => view.objects[o]?.owner === id && !(commanderCards.size > 0 && commanderCards.has(view.objects[o]?.cardId ?? '')));
  return (
    <div className="piles player-zones" data-player-id={id}>
      <LibraryPile player={player} />
      <ZoneViewer zoneKey={`${id}:graveyard`} title="Graveyard" ownerName={player.name} ids={graveyard} rule="CR 404" pile="graveyard" playerId={id} />
      <ZoneViewer zoneKey={`${id}:exile`} title="Exile" ownerName={player.name} ids={exile} rule="CR 406" pile="exile" playerId={id} />
      {command.length > 0 && (
        <span className="command-pile">
          <ZoneViewer zoneKey={`${id}:command`} title="Command" ownerName={player.name} ids={command} rule="CR 408" pile="command" playerId={id} />
          <span className="command-pile-caption">{commandPileCaption(view, command)}</span>
        </span>
      )}
      <CommandZone player={player} />
      <CompanionSlot player={player} />
      {/* more than seven cards: the own hand's cards get too narrow to count, so its count shows too (board.css) */}
      <span
        className={`zone-count pile-hand-count${bigOwn ? ' is-big' : ''}`}
        role="img"
        aria-label={`Hand: ${cardCount(handCount)}${bigOwn ? `, ${ready} playable now` : ''}`}
        title="Cards in hand"
        {...(handCount > 7 ? { 'data-many': '' } : {})}
      >
        <span>
          Hand <span className="count">{handCount}</span>
        </span>
        {bigOwn && <span className="pile-hand-ready">{ready} playable</span>}
      </span>
    </div>
  );
}

/** The poison stat's tooltip: the loss at ten (CR 704.5c) and, from three, that the corrupted abilities of this player's opponents are on. */
/** The dungeon's name without its leading words ("Dungeon of the Mad Mage" -> "Mad Mage"), so the disc says which dungeon a room is in. */
export function dungeonShortName(name: string): string {
  return name.replace(/^(Dungeon of the|Tomb of|Lost Mine of) /, '');
}

export function poisonTitle(poison: number): string {
  const base = `${poison} of 10 poison counters; ten or more loses the game.`;
  return poison >= 3 ? `${base} Three or more: corrupted abilities of this player's opponents are on.` : base;
}

/**
 * The visible words under a player's command pile (the pile's own name is for screen readers only): what the pile holds, so it is not taken for a fourth
 * graveyard. Emblems (CR 114), a dungeon (CR 309), conspiracies (CR 905; a face-down one too); anything else, or a mix, is "Command zone" (CR 408).
 */
export function commandPileCaption(view: GameView, ids: readonly string[]): string {
  const kinds = new Set(
    ids.map((oid) => {
      const o = view.objects[oid];
      const def = o ? view.defs[o.defId] : undefined;
      if (o && dungeonOfObject(o) !== undefined) return 'dungeon';
      if (def?.layout === 'emblem') return 'emblem';
      if (o?.faceDown || def?.faces[0]?.types.includes('Conspiracy')) return 'conspiracy';
      return 'other';
    }),
  );
  const only = kinds.size === 1 ? [...kinds][0] : 'other';
  const n = ids.length;
  if (only === 'emblem') return n === 1 ? 'Emblem' : 'Emblems';
  if (only === 'dungeon') return 'Dungeon';
  if (only === 'conspiracy') return n === 1 ? 'Conspiracy' : 'Conspiracies';
  return 'Command zone';
}

/** The most letters the disc shows on its name line; a longer name (counted by characters, an emoji as one) is also written out beside the disc. */
export const DISC_NAME_LETTERS = 10;
export const isLongName = (name: string): boolean => Array.from(name).length > DISC_NAME_LETTERS;
