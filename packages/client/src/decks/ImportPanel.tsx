/**
 * Import a deck (docs/design/decks-and-formats.md "Import"): paste or upload a decklist (Arena, MTGO or plain text), or paste a deck-site link. The
 * text goes to POST /api/decks/resolve on the local server; a link is never fetched: the player gets that site's export-and-paste steps
 * (docs/research/deck-sites.md). Unknown names are listed with suggestions before anything is saved; a suggestion can be accepted, which rewrites that
 * line and reads the list again. Maybeboard cards are left out, and the player is told how many. A failure sounds ui.error; a list that needs a look
 * first (unknown names, a link's steps) ui.notify; the saved import is the library's ui.success.
 */
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { ResolveResponse } from '@openmtg/server/api';
import { sfx } from '../audio/sfx';
import { FORMAT_OPTIONS, formatOption } from './formats';
import { withSideboardReading, type Deck } from './model';
import { GENERIC_LINK_STEPS, deckFromResolve, ignoredText, looksLikeLink, readDeckHeader, replaceLineName, resolvedCount } from './textio';
import { describeApiError, type DecksApi } from './context';

type Stage =
  | { kind: 'edit' }
  | { kind: 'busy' }
  | { kind: 'error'; message: string }
  | { kind: 'link'; links: { site: string; url: string; exportSteps: string[] }[] }
  | { kind: 'review'; res: ResolveResponse; saving?: boolean };

const MAX_FILE_BYTES = 1_000_000;

/** A file's text (FileReader where Blob.text is missing, as in older browsers). */
function readText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ''));
    r.onerror = () => reject(r.error ?? new Error(`Could not read ${file.name}`));
    r.readAsText(file);
  });
}

/**
 * An MTGO list of a commander deck has its commander (and companion) in the sideboard. The format check reads them so (CR 903.3, 702.139a); the
 * imported deck gets them in the Commander (Companion) section, so the game plays it as the check judged it. A check that fails changes nothing.
 */
export async function withCheckedSections(api: Pick<DecksApi, 'validate'>, deck: Deck): Promise<Deck> {
  if (!formatOption(deck.format).commander || deck.commander.length > 0 || deck.sideboard.length === 0) return deck;
  try {
    return withSideboardReading(deck, (await api.validate(deck, deck.format)).fromSideboard);
  } catch {
    return deck;
  }
}

export function ImportPanel({
  api,
  now,
  onImported,
  onClose,
}: {
  api: DecksApi;
  now: () => string;
  /** Save the deck; `ignored` maybeboard cards were left out. Resolves true when it was saved. */
  onImported: (deck: Deck, ignored: number) => Promise<boolean>;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [format, setFormat] = useState('');
  const [stage, setStage] = useState<Stage>({ kind: 'edit' });
  const importButton = useRef<HTMLButtonElement>(null);
  const listBox = useRef<HTMLTextAreaElement>(null);
  // The Import button is disabled while the list is read, which drops its focus to the page: when the read ends, the focus comes back to the button
  // (or to the list, when the button is still disabled).
  useEffect(() => {
    if (stage.kind === 'busy' || (document.activeElement !== document.body && document.activeElement !== null)) return;
    const button = importButton.current;
    (button && !button.disabled ? button : listBox.current)?.focus({ preventScroll: true });
  }, [stage.kind]);

  const fail = (message: string) => {
    setStage({ kind: 'error', message });
    sfx('ui.error');
  };
  /** A result the player has to read before anything is saved. */
  const notify = (next: Stage) => {
    setStage(next);
    sfx('ui.notify');
  };

  /** Save once: the review's import button is disabled while saving, so a double click cannot save the deck twice. */
  const save = async (res: ResolveResponse, listText: string) => {
    setStage({ kind: 'review', res, saving: true });
    const header = readDeckHeader(listText);
    const deckName = name.trim() || header.name || fileName?.replace(/\.[^.]+$/, '') || 'Imported deck';
    const built = deckFromResolve(res, {
      name: deckName,
      // A list with a Commander section and no format named is a Commander deck (Arena and Moxfield exports name no format).
      format: format || header.format || (res.cards.some((c) => c.section === 'commander') ? 'commander' : 'casual'),
      now: now(),
      ...(header.notes ? { notes: header.notes } : {}),
      ...(header.cover ? { cover: header.cover } : {}),
    });
    const deck = await withCheckedSections(api, built);
    if (!(await onImported(deck, res.ignored))) setStage({ kind: 'review', res });
  };

  const submit = async (listText = text) => {
    if (!listText.trim()) return;
    setStage({ kind: 'busy' });
    let res: ResolveResponse;
    try {
      res = await api.resolve(listText);
    } catch (e) {
      if (looksLikeLink(listText)) notify({ kind: 'link', links: [{ site: 'this site', url: listText.trim(), exportSteps: GENERIC_LINK_STEPS }] });
      else fail(describeApiError(e));
      return;
    }
    if (res.links.length && !res.cards.length) return notify({ kind: 'link', links: res.links });
    if (!res.cards.length && !res.unknown.length && looksLikeLink(listText)) return notify({ kind: 'link', links: [{ site: 'this site', url: listText.trim(), exportSteps: GENERIC_LINK_STEPS }] });
    if (res.unknown.length || res.errors.length || res.links.length || !res.cards.length) return notify({ kind: 'review', res });
    await save(res, listText);
  };

  /** The player accepted a suggested name: rewrite that line and read the list again. */
  const acceptSuggestion = (line: number, from: string, to: string) => {
    const next = replaceLineName(text, line, from, to);
    setText(next);
    void submit(next);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return fail(`${file.name} is too large for a decklist.`);
    try {
      setText(await readText(file));
      setFileName(file.name);
      setStage({ kind: 'edit' });
    } catch (err) {
      fail(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <section className="deck-panel" aria-label="Import a deck">
      <h2>Import a deck</h2>
      <p className="muted">Paste a decklist (Arena, MTGO or plain text), upload a .txt or MTGO .dek file, or paste a link to a deck on a deck site.</p>
      <textarea
        ref={listBox}
        aria-label="Decklist or deck link"
        rows={10}
        value={text}
        placeholder={'4 Lightning Bolt\n20 Mountain\n\nSideboard\n2 Pyroblast'}
        onChange={(e) => {
          setText(e.target.value);
          if (stage.kind !== 'busy') setStage({ kind: 'edit' });
        }}
      />
      <div className="panel-row">
        <label>
          Upload a file <input type="file" accept=".txt,.dec,.dek,text/plain" aria-label="Upload a decklist file" onChange={(e) => void onFile(e)} />
        </label>
      </div>
      <div className="panel-row">
        <label>
          Deck name <input value={name} onChange={(e) => setName(e.target.value)} placeholder="From the list, or “Imported deck”" />
        </label>
        <label>
          Format{' '}
          <select aria-label="Format" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="">From the list (else Casual)</option>
            {FORMAT_OPTIONS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="panel-actions">
        <button type="button" className="button-primary" ref={importButton} disabled={!text.trim() || stage.kind === 'busy'} onClick={() => void submit()}>
          Import deck
        </button>
        <button type="button" className="button-link" onClick={onClose}>
          Cancel
        </button>
      </div>

      {/* Always there, so a screen reader hears the review that follows the reading (the review itself is not a live region). */}
      <p role="status" className={stage.kind === 'busy' ? undefined : 'sr-only'}>
        {stage.kind === 'busy' ? 'Reading the list…' : stage.kind === 'review' && !stage.saving ? reviewSummary(stage.res) : stage.kind === 'link' ? LINK_SUMMARY : ''}
      </p>
      {stage.kind === 'error' && (
        <p role="alert" className="deck-error">
          Import failed: {stage.message}
        </p>
      )}
      {stage.kind === 'link' && <LinkSteps links={stage.links} />}
      {stage.kind === 'review' && <Review res={stage.res} saving={stage.saving === true} onImport={() => void save(stage.res, text)} onUse={acceptSuggestion} />}
    </section>
  );
}

function LinkSteps({ links }: { links: { site: string; url: string; exportSteps: string[] }[] }) {
  return (
    <div className="link-steps" role="region" aria-label="Deck link">
      {links.map((l) => (
        <div key={l.url}>
          <p>
            FreeMTG does not download decks from {l.site}. To import this deck, copy it as text:
          </p>
          <ol>
            {l.exportSteps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

/** What a screen reader is told about a link pasted as a list. */
export const LINK_SUMMARY = 'This is a link to a deck site: the steps below say how to copy the deck as text.';

/** What a screen reader is told when the list needs a look before anything is saved: what is wrong, and what can be done now. */
export function reviewSummary(res: ResolveResponse): string {
  const n = resolvedCount(res);
  const plural = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const wrong = [
    res.unknown.length > 0 ? `${plural(res.unknown.length, 'name was', 'names were')} not found` : '',
    res.errors.length > 0 ? `${plural(res.errors.length, 'line', 'lines')} could not be read` : '',
    res.links.length > 0 ? 'the list has a link to a deck site' : '',
  ].filter(Boolean);
  const what = wrong.length ? `Check the list: ${wrong.join(', ')}.` : 'Check the list.';
  const next = n > 0 ? ` Import the ${n} card${n === 1 ? '' : 's'} found, or change the list and import it again.` : ' No cards were found in the list.';
  return what + next;
}

/** What a readable list looks like, for a list that gave no cards or has spreadsheet rows. */
export const LIST_SHAPE_HINT =
  'Put one card on each line, with the number of copies first, like “4 Lightning Bolt”. Spreadsheet (comma-separated) lists are not read: export the deck as text instead.';

/**
 * A comma-separated spreadsheet row ("4,Lightning Bolt,M10", "Count,Name,Edition"), read as one unknown name: a leading count with a comma, or a comma
 * right before a letter or quote. Card names put a space after their commas ("Krenko, Mob Boss") or sit between digits ("Borrowing 100,000 Arrows").
 */
export function looksLikeSpreadsheetRow(name: string): boolean {
  return /^\d+\s*,|,["A-Za-z]/.test(name);
}

function Review({
  res,
  saving,
  onImport,
  onUse,
}: {
  res: ResolveResponse;
  saving: boolean;
  onImport: () => void;
  onUse: (line: number, from: string, to: string) => void;
}) {
  const n = resolvedCount(res);
  const spreadsheet = res.unknown.some((u) => looksLikeSpreadsheetRow(u.name));
  return (
    <div className="import-review" role="region" aria-label="Import review">
      {res.links.length > 0 && <LinkSteps links={res.links} />}
      {res.unknown.length > 0 && (
        <>
          <p className="deck-error">These names were not found and will be left out:</p>
          <ul>
            {res.unknown.map((u, i) => (
              <li key={i}>
                Line {u.line}: {u.count} {u.name}
                {u.ambiguous?.length ? ` (could be: ${u.ambiguous.join(', ')})` : u.suggestions.length ? ` (did you mean: ${u.suggestions.join(', ')}?)` : ''}
                {(u.ambiguous?.length ? u.ambiguous : u.suggestions).map((s) => (
                  <button key={s} type="button" className="button-link suggestion" disabled={saving} onClick={() => onUse(u.line, u.name, s)} aria-label={`Use ${s} for line ${u.line}`}>
                    Use {s}
                  </button>
                ))}
              </li>
            ))}
          </ul>
        </>
      )}
      {res.errors.length > 0 && (
        <>
          <p className="deck-error">These lines could not be read:</p>
          <ul>
            {res.errors.map((e, i) => (
              <li key={i}>
                Line {e.line}: “{e.text}”: {e.message}
              </li>
            ))}
          </ul>
        </>
      )}
      {res.ignored > 0 && <p className="muted">{ignoredText(res.ignored, 'will be')}</p>}
      {n > 0 ? (
        <button type="button" className="button-primary" onClick={onImport} disabled={saving}>
          Import the {n} card{n === 1 ? '' : 's'} found
        </button>
      ) : (
        <p>No cards were found in the list.</p>
      )}
      {(n === 0 || spreadsheet) && <p className="muted">{LIST_SHAPE_HINT}</p>}
    </div>
  );
}
