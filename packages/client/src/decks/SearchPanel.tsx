/**
 * Card search for the deckbuilder (docs/design/decks-and-formats.md "Deckbuilder"), through GET /api/cards/search; the filters are in searchQuery.ts.
 * The top row is Arena's: a search box with a clear button, round color toggles, a Filters button for everything else and an Advanced search button
 * (AdvancedSearch.tsx: Scryfall's search syntax, sent as the `scry` parameter and ANDed with the other filters). The search box takes Scryfall syntax
 * too: text with a Scryfall keyword (t:creature, s:dmu, mv<=2) goes out as `scry`, other text searches names and rules text (searchQuery.ts). The results are a grid of cards
 * (the shared card picture, nothing drawn over it); clicking a card adds it to the main deck, hovering or focusing it asks the deckbuilder for the big
 * preview. In a commander format the color identity filter starts at the commander's identity (CR 903.4). Previous / Next page through the search that
 * was submitted, not filters changed since; results stay on screen while the next page loads. With `autoSearch` (the app's default) the grid fills at
 * once and follows the filters as they change; without it, only the Search button searches.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { CardSummary, SearchResponse } from '@openmtg/server/api';
import { ApiRequestError } from '../api/http';
import { sfx } from '../audio/sfx';
import { AutomationBadge, CardPicture, ManaCost, modelFromSummary } from '../cards';
import { AdvancedSearch } from './AdvancedSearch';
import { Icon } from './chrome';
import { describeApiError, type DecksApi, type DeckSearchQuery } from './context';
import type { FormatOption } from './formats';
import type { DeckSection } from './model';
import { COLOR_FILTERS, EMPTY_FILTERS, effectiveIdentity, filterWords, legalityNote, sameSearch, searchQuery, toggleLetter, type SearchFilters } from './searchQuery';

export { EMPTY_FILTERS, searchQuery, type SearchFilters } from './searchQuery';

const isCompanion = (c: CardSummary) => c.faces.some((f) => /^Companion\s+—/m.test(f.oracleText));

/** Wait this long after the last change of a filter before searching again (typing). */
const LIVE_DELAY_MS = 320;
/** The server answered before a set's card list came from Scryfall (`setsPending`): ask again this long after. */
const SETS_RETRY_MS = 250;
/** A search still running after this long, with a set in it (s:dmu), says it is searching sets. */
const SLOW_MS = 500;
const SET_TERM = /(^|[\s(-])(s|set|e|edition)[:=]/i;

/** "No cards found.", with the filters the search applied by itself (the commander's color identity, CR 903.4; the format's legality), so a card hidden by them is not taken for a card the game lacks. */
export function noCardsText(byIdentity: boolean, byLegality: boolean, formatName: string): string {
  const why = [byIdentity ? "within your commander's color identity" : '', byLegality ? `legal in ${formatName}` : ''].filter(Boolean);
  return why.length ? `No cards found ${why.join(' and ')}: change this in Filters.` : 'No cards found.';
}

export function SearchPanel({
  api,
  format,
  commanderIdentity = '',
  images = false,
  autoSearch = false,
  inDeck,
  canCommand = () => false,
  onAdd,
  onPreview,
  onHover,
  onResults,
}: {
  api: DecksApi;
  format: FormatOption;
  /** The commander's color identity letters ('' without a commander). */
  commanderIdentity?: string;
  /** Ask for Scryfall image URLs (the player opted in). */
  images?: boolean;
  /** Search on open and whenever a filter changes. */
  autoSearch?: boolean;
  /** Copies of a card already in the deck (all sections). */
  inDeck: (name: string) => number;
  /** May this card be added as a commander now (useCommanderChoices: the deck check's own rule)? Only then is "Commander" offered. */
  canCommand?: (name: string) => boolean;
  onAdd: (card: CardSummary, section: DeckSection) => void;
  /** Pin the big preview (the name under a card). */
  onPreview: (card: CardSummary) => void;
  /** The pointer or keyboard focus is on a card (`el`), or left it (null): the deckbuilder shows the floating preview beside it. */
  onHover?: (card: CardSummary | null, el: HTMLElement | null) => void;
  onResults?: (cards: CardSummary[]) => void;
}) {
  const [filters, setFilters] = useState<SearchFilters>(EMPTY_FILTERS);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [submitted, setSubmitted] = useState<DeckSearchQuery | null>(null);
  const [busy, setBusy] = useState(false);
  /** The results lack the cards of the set the search text names: its list is still loading, and the search is asked again. */
  const [waitSets, setWaitSets] = useState(false);
  const [slow, setSlow] = useState(false);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The server did not understand the search (HTTP 400): the player's input, not an outage; 'scry' when it was the Scryfall query. */
  const [syntaxError, setSyntaxError] = useState<'scry' | 'plain' | false>(false);
  const [drawer, setDrawer] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const inflight = useRef<AbortController | null>(null);
  /** The last search failed (its ui.error was heard). */
  const failed = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const panel = useRef<HTMLElement>(null);
  /** The control in the results that has the keyboard focus, and its card. */
  const focusedPick = useRef<{ el: HTMLElement; card: string } | null>(null);

  useEffect(
    () => () => {
      inflight.current?.abort();
      if (retry.current) clearTimeout(retry.current);
    },
    [],
  );
  useEffect(() => {
    setSlow(false);
    if (!busy) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [busy]);

  // A press can take its own button away (setting a commander removes "Commander"; the commander's colors start a new search that replaces the results):
  // the focus would fall to the page and the next Tab start from the top. It goes to that card's picture button instead, or to the search box.
  useEffect(() => {
    const was = focusedPick.current;
    if (!was || was.el.isConnected) return;
    focusedPick.current = null;
    if (document.activeElement !== null && document.activeElement !== document.body) return;
    const root = panel.current;
    if (!root) return;
    const pick = [...root.querySelectorAll<HTMLElement>('li[data-card]')].find((li) => li.dataset.card === was.card);
    const next = pick?.querySelector<HTMLElement>('.deck-pick-art') ?? root.querySelector<HTMLElement>('input[type="search"]');
    next?.focus();
  });

  const identity = effectiveIdentity(filters, format, commanderIdentity);
  const current = searchQuery(filters, format, 1, { identity, images });
  const currentKey = JSON.stringify(current);

  const run = (query: DeckSearchQuery) => {
    inflight.current?.abort();
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
    const ctrl = new AbortController();
    inflight.current = ctrl;
    setBusy(true);
    setError(null);
    setSyntaxError(false);
    api.search(query, ctrl.signal).then(
      (r) => {
        if (ctrl.signal.aborted) return;
        failed.current = false;
        setResult(r);
        setBusy(false);
        setWaitSets(!!r.setsPending);
        if (r.setsPending) retry.current = setTimeout(() => run(query), SETS_RETRY_MS);
        onResults?.(r.cards);
        scroller.current?.scrollTo?.({ top: 0 });
      },
      (e: unknown) => {
        if (ctrl.signal.aborted) return;
        setBusy(false);
        setWaitSets(false);
        setError(describeApiError(e));
        // A query the server cannot read (a keyword it does not support, an unclosed quote) is input to correct: shown in words, without the error sound
        // that live search would repeat while the player is still typing.
        // The previous search's cards stay (live search meets such a query on every pause while a quote or a term is half typed), marked as the
        // previous search so they are not read as this one's results.
        if (e instanceof ApiRequestError && e.status === 400) {
          setSyntaxError(query.scry ? 'scry' : 'plain');
          return;
        }
        // Once per outage: live search retries on every pause in typing.
        if (!failed.current) sfx('ui.error');
        failed.current = true;
      },
    );
  };

  // Live search: the grid is never empty when the screen opens, and a color toggle or a typed word shows its cards without pressing Search.
  useEffect(() => {
    if (!autoSearch) return;
    const wait = first.current ? 0 : LIVE_DELAY_MS;
    first.current = false;
    const timer = setTimeout(() => {
      setSubmitted(current);
      run(current);
    }, wait);
    return () => clearTimeout(timer);
    // `current` is captured through `currentKey`.
  }, [autoSearch, currentKey]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // On a touch screen the on-screen keyboard stays up after Search and covers the results under the form: closing it shows them.
    if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    setSubmitted(current);
    run(current);
  };
  // A suggested name replaces the search text; live search follows the change, otherwise it is searched at once.
  const pickSuggestion = (name: string) => {
    const next = { ...filters, q: name };
    setFilters(next);
    if (autoSearch) return;
    const query = searchQuery(next, format, 1, { identity: effectiveIdentity(next, format, commanderIdentity), images });
    setSubmitted(query);
    run(query);
  };
  const toPage = (page: number) => submitted && run({ ...submitted, page });
  const set = <K extends keyof SearchFilters>(k: K, v: SearchFilters[K]) => setFilters((f) => ({ ...f, [k]: v }));

  const pages = result ? Math.max(1, Math.ceil(result.total / Math.max(1, result.pageSize))) : 0;
  const changed = !autoSearch && result !== null && submitted !== null && !sameSearch(current, submitted);
  // Filters behind the Filters button, counted so a closed drawer still says something is set.
  // What the shown count counts, in words: the submitted search's filters (the current ones with live search).
  const submittedWords = submitted && sameSearch(current, submitted) ? filterWords(filters, format, identity) : [];
  const active = [filters.identity !== null, !!filters.types.trim(), !!filters.keywords.trim(), !!filters.mv.trim(), !!filters.pow.trim(), !!filters.tou.trim(), !!filters.automation, !filters.legalOnly && !!format.legalityKey].filter(Boolean).length;

  return (
    <section className="deck-search" aria-label="Card search" ref={panel}>
      <form
        onSubmit={submit}
        className="deck-search-form"
        onKeyDown={(e) => {
          if (e.key === 'Escape' && (drawer || advanced)) {
            e.stopPropagation();
            setDrawer(false);
            setAdvanced(false);
          }
        }}
      >
        <div className="deck-search-bar">
          <div className="deck-searchbox">
            <Icon name="search" size={18} />
            <input
              type="search"
              enterKeyHint="search"
              aria-label="Name or rules text"
              placeholder="Search cards, or t:creature s:dmu mv<=3"
              title="A name or rules text, or Scryfall syntax: t:creature o:draw s:dmu mv<=3 (see Advanced search)"
              value={filters.q}
              onChange={(e) => set('q', e.target.value)}
              spellCheck={false}
            />
            {filters.q && (
              <button type="button" className="deck-clear" onClick={() => set('q', '')} aria-label="Clear search">
                <Icon name="clear" size={14} />
                <span className="deck-clear-word">Clear</span>
              </button>
            )}
          </div>
          <fieldset className="color-filters">
            <legend className="sr-only">Colors</legend>
            {COLOR_FILTERS.map((c) => (
              <label key={c.letter} title={c.name} className="deck-toggle">
                <input type="checkbox" checked={filters.colors.includes(c.letter)} onChange={() => set('colors', toggleLetter(filters.colors, c.letter))} aria-label={c.name} />
                <span className={`deck-mana deck-mana-${c.letter}`}>{c.letter}</span>
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            className="deck-filter-toggle"
            onClick={() => {
              setDrawer((v) => !v);
              setAdvanced(false);
            }}
            aria-expanded={drawer}
            aria-controls="deck-filter-drawer"
          >
            <Icon name="filter" size={16} /> Filters{active > 0 && <span className="deck-filter-count">{active}</span>}
          </button>
          <button
            type="button"
            className="deck-filter-toggle deck-advanced-toggle"
            onClick={() => {
              setAdvanced((v) => !v);
              setDrawer(false);
            }}
            aria-expanded={advanced}
            aria-controls="deck-advanced-drawer"
          >
            Advanced search{filters.scry.trim() !== '' && <span className="deck-filter-count" title="An advanced search is set">on</span>}
          </button>
          <button type="submit" className="button-primary deck-search-go">
            Search
          </button>
        </div>
        <div className="deck-filter-drawer" id="deck-filter-drawer" hidden={!drawer}>
          <fieldset className="color-filters">
            <legend>Color identity</legend>
            {COLOR_FILTERS.map((c) => (
              <label key={c.letter} title={`Identity ${c.name}`} className="deck-toggle">
                <input type="checkbox" checked={identity.includes(c.letter)} onChange={() => set('identity', toggleLetter(identity, c.letter))} aria-label={`Identity ${c.name}`} />
                <span className={`deck-mana deck-mana-${c.letter}`}>{c.letter}</span>
              </label>
            ))}
          </fieldset>
          {format.commander && filters.identity === null && commanderIdentity && <p className="muted deck-hint">Showing cards within your commander&apos;s color identity.</p>}
          <div className="deck-search-row">
            <input aria-label="Types" placeholder="Types: creature, elf" value={filters.types} onChange={(e) => set('types', e.target.value)} />
            <input aria-label="Keywords" placeholder="Keywords: flying, lifelink" value={filters.keywords} onChange={(e) => set('keywords', e.target.value)} />
          </div>
          <div className="deck-search-row">
            <input aria-label="Mana value" placeholder="Mana value: 3, <=2" value={filters.mv} onChange={(e) => set('mv', e.target.value)} size={8} />
            <input aria-label="Power" placeholder="Power: >=3" value={filters.pow} onChange={(e) => set('pow', e.target.value)} size={6} />
            <input aria-label="Toughness" placeholder="Toughness" value={filters.tou} onChange={(e) => set('tou', e.target.value)} size={6} />
          </div>
          <div className="deck-search-row">
            {format.legalityKey && (
              <label>
                <input type="checkbox" checked={filters.legalOnly} onChange={(e) => set('legalOnly', e.target.checked)} /> Legal in {format.name}
              </label>
            )}
            <label>
              Automation{' '}
              <select aria-label="Automation" value={filters.automation} onChange={(e) => set('automation', e.target.value as SearchFilters['automation'])}>
                <option value="">Any</option>
                <option value="full">Full</option>
                <option value="partial">Partial</option>
                <option value="manual">Manual</option>
              </select>
            </label>
          </div>
        </div>
        <div className="deck-filter-drawer deck-advanced-drawer" id="deck-advanced-drawer" hidden={!advanced}>
          <AdvancedSearch value={filters.scry} onChange={(v) => set('scry', v)} error={syntaxError === 'scry' ? error : null} {...(api.sets ? { loadSets: api.sets } : {})} />
        </div>
      </form>

      <div className="deck-search-status">
        {(busy || waitSets) && (
          <p role="status" className="deck-searching">
            {waitSets || (slow && SET_TERM.test(submitted?.scry ?? '')) ? 'Searching sets…' : 'Searching…'}
          </p>
        )}
        {error && (
          <p role="alert" className="deck-error">
            {syntaxError ? `This search can't run: ${error}` : `Search failed: ${error}`}
          </p>
        )}
        {/* Always there, so a screen reader reads each new count (a status that arrives already filled is often not read). */}
        <p className="muted" role="status">
          {result && (
            <>
              {syntaxError ? 'Previous search: ' : ''}
              {result.total === 0 ? noCardsText(format.commander && filters.identity === null && !!commanderIdentity, filters.legalOnly && !!format.legalityKey, format.name) : `${result.total} card${result.total === 1 ? '' : 's'}${pages > 1 ? `, page ${result.page} of ${pages}` : ''}`}
            </>
          )}
        </p>
        {result && !syntaxError && result.total === 0 && !!result.suggestions?.length && (
          <p className="deck-suggestions">
            Did you mean:{' '}
            {result.suggestions.map((name) => (
              <button key={name} type="button" className="deck-mini" onClick={() => pickSuggestion(name)}>
                {name}
              </button>
            ))}
          </p>
        )}
        {result?.setsOffline && !syntaxError && <p className="deck-hint">Set names need an internet connection the first time: showing name and rules-text matches only.</p>}
        {result && !syntaxError && submittedWords.length > 0 && <p className="muted deck-filter-words">Showing: {submittedWords.join('; ')}</p>}
        {changed && <p className="deck-hint">Filters changed: press Search to apply them.</p>}
        {(busy || waitSets) && <span className="deck-progress" aria-hidden="true" />}
      </div>
      {result && (
        <div className="deck-pool-scroll" ref={scroller} aria-busy={busy}>
          <ul
            className="search-results"
            aria-label={syntaxError ? 'Results of the previous search' : 'Search results'}
            onFocus={(e) => {
              const card = e.target.closest<HTMLElement>('li[data-card]')?.dataset.card;
              focusedPick.current = card !== undefined ? { el: e.target, card } : null;
            }}
          >
            {result.cards.map((c) => (
              <SearchResult key={c.oracleId || c.name} card={c} legality={legalityNote(c.legalities, format)} count={inDeck(c.name)} commander={canCommand(c.name)} onAdd={onAdd} onPreview={onPreview} onHover={onHover} />
            ))}
          </ul>
          {pages > 1 && (
            <div className="pager">
              <button type="button" disabled={result.page <= 1} onClick={() => toPage(result.page - 1)}>
                Previous
              </button>
              <span className="muted">
                {result.page} / {pages}
              </span>
              <button type="button" disabled={result.page >= pages} onClick={() => toPage(result.page + 1)}>
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function SearchResult({
  card,
  legality,
  count,
  commander,
  onAdd,
  onPreview,
  onHover,
}: {
  card: CardSummary;
  /** "Not legal in Modern" and the like, for a card the deck's format does not allow (shown when "Legal in" is off); null when it is legal. */
  legality: string | null;
  count: number;
  /** Offer "Commander" (the card may be added as a commander now). */
  commander: boolean;
  onAdd: (card: CardSummary, section: DeckSection) => void;
  onPreview: (card: CardSummary) => void;
  onHover: ((card: CardSummary | null, el: HTMLElement | null) => void) | undefined;
}) {
  const face = card.faces[0];
  const model = useMemo(() => modelFromSummary(card), [card]);
  return (
    <li className="deck-pick" aria-label={card.name} data-card={card.name}>
      <button
        type="button"
        className="deck-pick-art"
        onClick={() => onAdd(card, 'main')}
        onMouseEnter={(e) => onHover?.(card, e.currentTarget)}
        onMouseLeave={() => onHover?.(null, null)}
        onFocus={(e) => onHover?.(card, e.currentTarget)}
        onBlur={() => onHover?.(null, null)}
        aria-label={`Add ${card.name} to main deck`}
      >
        <span className="deck-pick-img">
          <CardPicture card={model} />
        </span>
      </button>
      <button type="button" className="button-link card-name deck-pick-name" onClick={() => onPreview(card)} title={`Show ${card.name} large`}>
        {card.name}
      </button>
      <span className="deck-pick-line">
        <ManaCost cost={face?.manaCost ?? null} />
        <AutomationBadge level={card.automation} />
      </span>
      {legality && <span className="deck-pick-legality">{legality}</span>}
      <span className="deck-pick-actions">
        {count > 0 && <span className="in-deck">{count} in deck</span>}
        <button type="button" className="deck-mini" onClick={() => onAdd(card, 'sideboard')} aria-label={`Add ${card.name} to sideboard`}>
          + Side
        </button>
        {commander && (
          <button type="button" className="deck-mini" onClick={() => onAdd(card, 'commander')} aria-label={`Set ${card.name} as commander`}>
            Commander
          </button>
        )}
        {isCompanion(card) && (
          <button type="button" className="deck-mini" onClick={() => onAdd(card, 'companion')} aria-label={`Set ${card.name} as companion`}>
            Companion
          </button>
        )}
      </span>
    </li>
  );
}
