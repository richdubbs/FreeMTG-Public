/**
 * Player settings (docs/design/m8-client.md screen 9): Scryfall images (on by default, ARCHITECTURE.md "Card images" B), default stops,
 * full control, animation speed, sound (docs/design/sound.md), the default player names and (M12-4b) the multiplayer table's layout and camera. Kept in this browser's localStorage only; every read and write is wrapped in try/catch
 * (private windows, blocked storage, quota), and anything stored that is not understood falls back to the default for that field.
 */
import type { Step, StopSettings } from '@openmtg/engine';

/**
 * The engine's turn order (STEP_ORDER, CR 500.1) and its Arena-like default stops (DEFAULT_STOPS), repeated here so the page's first chunk (main.tsx reads
 * the settings) does not load the rules engine; test/c6-integration.test.tsx ("settings without the engine in the first chunk") checks that both equal
 * the engine's.
 */
export const ENGINE_STEP_ORDER: readonly Step[] = [
  'untap', 'upkeep', 'draw', 'main1', 'beginCombat', 'declareAttackers', 'declareBlockers', 'combatDamage', 'endCombat', 'main2', 'end', 'cleanup',
];
export const ENGINE_DEFAULT_STOPS: StopSettings = {
  ownTurn: ['main1', 'declareBlockers', 'main2'], opponentTurn: ['declareAttackers', 'declareBlockers', 'end'], fullControl: false,
};

export type AnimationSpeed = 'off' | 'fast' | 'normal' | 'slow';
export const ANIMATION_SPEEDS: readonly AnimationSpeed[] = ['off', 'fast', 'normal', 'slow'];
/**
 * M12-1 (docs/design/m12-multiplayer.md 4.6, 5.1-5.2): how a game with more than two players is drawn: the shared table with a camera that follows the mouse
 * every opponent across the top (the default), or one focused opponent with the others as strips. Read by nothing
 * until M12-4a; a two-player game looks the same in every layout.
 */
export type TableLayout = 'shared' | 'acrossTop' | 'focused';
export const TABLE_LAYOUTS: readonly TableLayout[] = ['shared', 'acrossTop', 'focused'];

/**
 * "Moving home picture" (screens/homeMotion.ts): 'auto' moves it and draws it still for good if its frames come too slowly on this computer ('slow');
 * 'on' and 'off' are the player's own choice.
 */
export type HomePictureMode = 'auto' | 'on' | 'off' | 'slow';
const HOME_PICTURE_MODES: readonly HomePictureMode[] = ['auto', 'on', 'off', 'slow'];

export type SoundPack = 'sanctum' | 'original' | 'action';
export const SOUND_PACKS: readonly SoundPack[] = ['sanctum', 'original', 'action'];

/** Sound effects (docs/design/sound.md): on or off, sound pack, and three volumes from 0 to 1 (the master and one per sound category of audio/catalog.ts). */
export interface SoundSettings {
  enabled: boolean;
  pack: SoundPack;
  master: number;
  interface: number;
  game: number;
  /** The "your move" chime (priority.mine) when a decision of the player appears; off silences only that sound. */
  yourMove: boolean;
}

export const DEFAULT_SOUND: SoundSettings = { enabled: true, pack: 'sanctum', master: 0.8, interface: 0.8, game: 1, yourMove: true };

export interface Settings {
  /** "Show card images from Scryfall": the browser hot-links image URLs from the local index. On by default. */
  showScryfallImages: boolean;
  /** Always true: marks a record written since the images became on by default (images/settings.ts DEFAULT_ON_MARK). */
  scryfallDefaultOn: true;
  /** Steps where a player stops (receives priority) with nothing obvious to do; the engine's Arena-like defaults (DEFAULT_STOPS) unless changed. */
  stops: { ownTurn: Step[]; opponentTurn: Step[] };
  /** Never auto-pass priority (CR 117: every priority is the player's to pass). */
  fullControl: boolean;
  animationSpeed: AnimationSpeed;
  sound: SoundSettings;
  /**
   * Default names of players 1 to 4 on the New game screen (M12-4b, m12 design 5.3 item 1: four seats; a two-player game uses the first two). Stored
   * settings from before milestone 12 hold two: the other two take their defaults.
   */
  playerNames: PlayerNames;
  /** M12-1: the table layout of a multiplayer game (TableLayout; read by the board). */
  tableLayout: TableLayout;
  /** Always true: marks a record written since opponents across the top became the default layout, so an older stored layout is not kept. */
  acrossTopDefault: true;
  /**
   * M12-4b (m12 design 5.1 "Reduced motion"): the shared table's camera follows the mouse (on by default). Off: a static camera that frames the whole table,
   * zoom and pan by keys and buttons (GameBoardProps.cameraFollow).
   */
  cameraFollow: boolean;
  /**
   * The game board's right rail as the player sized it by dragging its left edge (board/RailResize.tsx): its width in pixels, RAIL_WIDTH_MIN to
   * RAIL_WIDTH_MAX; null for the default width. The rail never changes size by itself.
   */
  railWidth: number | null;
  /** The share of the rail's two halves the bottom one (the prompt: attackers, blockers, choices) takes, RAIL_SHARE_MIN to RAIL_SHARE_MAX; null for half. */
  railPromptShare: number | null;
  /**
   * Always true: a hot-seat game or a game against the computer runs its rules engine and the computer's thinking in a Web Worker
   * (connection/WorkerConnection.ts), so the board never stutters. A browser without workers runs it on the page. Read when a game starts.
   */
  gameInBackground: boolean;
  /**
   * A development setting (Settings shows it only on the development server): "Run the game in the server" (off by default): a
   * hot-seat game or a game against the computer runs in the local OpenMTG server, over its table channel (connection/TableConnection.ts).
   * Read when a game starts; if the server cannot run it, the game runs as `gameInBackground` says.
   */
  gameInServer: boolean;
  /** The picture behind Home moves (HomePictureMode). */
  homePicture: HomePictureMode;
  /**
   * What each player last started a New game with (format, the seats and their decks), keyed by player 1's name in lower case (lastGameKey), so
   * the next New game starts from it. At most MAX_LAST_GAMES players are kept.
   */
  lastGames: Record<string, LastGameChoice>;
}

/** One seat of a remembered game: a person or the computer, and the deck (id and name; '' when none was chosen). */
export interface LastGameSeat {
  by: 'person' | 'computer';
  deckId: string;
  deckName: string;
}

/** The choices a New game was last started with. */
export interface LastGameChoice {
  format: string;
  seats: LastGameSeat[];
}

export const MAX_LAST_GAMES = 8;

/** The key of a player's remembered game: their name, trimmed, in lower case. */
export function lastGameKey(name: string): string {
  return name.trim().toLowerCase();
}

function cleanLastGames(v: unknown): Record<string, LastGameChoice> {
  const out: Record<string, LastGameChoice> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [key, raw] of Object.entries(v as Record<string, unknown>)) {
    if (Object.keys(out).length >= MAX_LAST_GAMES) break;
    if (!key || !raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    if (typeof r.format !== 'string' || !Array.isArray(r.seats) || r.seats.length < 2 || r.seats.length > 4) continue;
    const seats = r.seats.map((x: unknown): LastGameSeat | null => {
      if (!x || typeof x !== 'object') return null;
      const st = x as Record<string, unknown>;
      if (st.by !== 'person' && st.by !== 'computer') return null;
      return { by: st.by, deckId: typeof st.deckId === 'string' ? st.deckId : '', deckName: typeof st.deckName === 'string' ? st.deckName.slice(0, 200) : '' };
    });
    if (seats.some((x) => x === null)) continue;
    out[key] = { format: r.format, seats: seats as LastGameSeat[] };
  }
  return out;
}

export const RAIL_WIDTH_MIN = 220;
export const RAIL_WIDTH_MAX = 720;
export const RAIL_SHARE_MIN = 0.2;
export const RAIL_SHARE_MAX = 0.8;

/** M12-4b: the four default player names (Settings.playerNames). */
export type PlayerNames = [string, string, string, string];

export const SETTINGS_KEY = 'openmtg.settings.v1';
export const MAX_NAME_LENGTH = 24;

/**
 * Steps a stop can be set on. A player never receives priority in the untap step (CR 502.4) and normally not in the cleanup step (CR 514.3), so those
 * two are not offered.
 */
export const STOP_STEPS: readonly Step[] = ENGINE_STEP_ORDER.filter((s) => s !== 'untap' && s !== 'cleanup');

export const DEFAULT_SETTINGS: Settings = {
  showScryfallImages: false,
  scryfallDefaultOn: true,
  stops: { ownTurn: [...ENGINE_DEFAULT_STOPS.ownTurn], opponentTurn: [...ENGINE_DEFAULT_STOPS.opponentTurn] },
  fullControl: false,
  animationSpeed: 'normal',
  sound: { ...DEFAULT_SOUND },
  playerNames: ['Player 1', 'Player 2', 'Player 3', 'Player 4'],
  tableLayout: 'acrossTop',
  acrossTopDefault: true,
  cameraFollow: true,
  railWidth: null,
  railPromptShare: null,
  gameInBackground: true,
  gameInServer: false,
  homePicture: 'auto',
  lastGames: {},
};

/** A stored number kept to [min, max], or null when it is not a finite number. */
function cleanRange(v: unknown, min: number, max: number): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : null;
}

/** Milliseconds of one board animation at a speed (the game screen publishes it as the CSS variable --anim-ms). */
export function animationMs(speed: AnimationSpeed): number {
  return { off: 0, fast: 120, normal: 250, slow: 500 }[speed];
}

function cleanSteps(v: unknown, fallback: Step[]): Step[] {
  if (!Array.isArray(v)) return [...fallback];
  // Keep the turn order and drop duplicates and unknown names.
  return STOP_STEPS.filter((s) => v.includes(s));
}

function cleanVolume(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
}

function cleanSound(v: unknown): SoundSettings {
  const d = DEFAULT_SOUND;
  if (!v || typeof v !== 'object') return { ...d };
  const r = v as Record<string, unknown>;
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : d.enabled,
    pack: SOUND_PACKS.includes(r.pack as SoundPack) ? (r.pack as SoundPack) : d.pack,
    master: cleanVolume(r.master, d.master),
    interface: cleanVolume(r.interface, d.interface),
    game: cleanVolume(r.game, d.game),
    yourMove: typeof r.yourMove === 'boolean' ? r.yourMove : d.yourMove,
  };
}

function cleanName(v: unknown, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  const name = v.trim().slice(0, MAX_NAME_LENGTH);
  return name === '' ? fallback : name;
}

/** Any stored value -> valid settings: each field that is missing or not understood takes its default. */
export function sanitizeSettings(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  if (!raw || typeof raw !== 'object') return structuredClone(d);
  const r = raw as Record<string, unknown>;
  const stops = r.stops && typeof r.stops === 'object' ? (r.stops as Record<string, unknown>) : {};
  const names = Array.isArray(r.playerNames) ? r.playerNames : [];
  return {
    showScryfallImages: false,
    scryfallDefaultOn: true,
    stops: { ownTurn: cleanSteps(stops.ownTurn, d.stops.ownTurn), opponentTurn: cleanSteps(stops.opponentTurn, d.stops.opponentTurn) },
    fullControl: r.fullControl === true,
    animationSpeed: ANIMATION_SPEEDS.includes(r.animationSpeed as AnimationSpeed) ? (r.animationSpeed as AnimationSpeed) : d.animationSpeed,
    sound: cleanSound(r.sound),
    playerNames: [cleanName(names[0], d.playerNames[0]), cleanName(names[1], d.playerNames[1]), cleanName(names[2], d.playerNames[2]), cleanName(names[3], d.playerNames[3])],
    tableLayout: r.acrossTopDefault === true && TABLE_LAYOUTS.includes(r.tableLayout as TableLayout) ? (r.tableLayout as TableLayout) : d.tableLayout,
    acrossTopDefault: true,
    cameraFollow: r.cameraFollow !== false,
    railWidth: cleanRange(r.railWidth, RAIL_WIDTH_MIN, RAIL_WIDTH_MAX),
    railPromptShare: cleanRange(r.railPromptShare, RAIL_SHARE_MIN, RAIL_SHARE_MAX),
    gameInBackground: true,
    gameInServer: r.gameInServer === true,
    homePicture: HOME_PICTURE_MODES.includes(r.homePicture as HomePictureMode) ? (r.homePicture as HomePictureMode) : d.homePicture,
    lastGames: cleanLastGames(r.lastGames),
  };
}

/** The engine's stop settings for a new game (PlayerConfig.stops). */
export function stopSettings(s: Settings): StopSettings {
  return { ownTurn: [...s.stops.ownTurn], opponentTurn: [...s.stops.opponentTurn], fullControl: s.fullControl };
}

/** The browser's localStorage, or null when it cannot be reached (private mode, sandboxing, no DOM). */
export function browserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * The default stops from before the declare-blockers step was added on both sides. Saved settings from that time hold exactly these, which
 * the player never chose; loading them upgrades to ENGINE_DEFAULT_STOPS (see upgradeStoredStops).
 */
export const PRE_MRE_DEFAULT_STOPS: { readonly ownTurn: readonly Step[]; readonly opponentTurn: readonly Step[] } = {
  ownTurn: ['main1', 'main2'], opponentTurn: ['declareAttackers', 'end'],
};

/**
 * Marker written next to the settings once they are stored with the current default stops in mind. Stored settings without it predate the upgrade, so
 * old default stops in them are upgraded; with it, the same stops are the player's own choice and are kept.
 */
export const STOPS_DEFAULTS_VERSION_KEY = 'stopsDefaultsVersion';
export const STOPS_DEFAULTS_VERSION = 2;

function sameSteps(v: unknown, expected: readonly Step[]): boolean {
  return Array.isArray(v) && v.length === expected.length && expected.every((s, i) => v[i] === s);
}

/**
 * Stored settings (parsed JSON) -> the same, with the stops upgraded to ENGINE_DEFAULT_STOPS when they are exactly the old defaults (PRE_MRE_DEFAULT_STOPS)
 * and were saved before this upgrade existed (no STOPS_DEFAULTS_VERSION_KEY). Customized stops, and stops saved after the upgrade, are left alone.
 */
export function upgradeStoredStops(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const r = raw as Record<string, unknown>;
  if (r[STOPS_DEFAULTS_VERSION_KEY] === STOPS_DEFAULTS_VERSION) return raw;
  const stops = r.stops && typeof r.stops === 'object' ? (r.stops as Record<string, unknown>) : null;
  if (!stops || !sameSteps(stops.ownTurn, PRE_MRE_DEFAULT_STOPS.ownTurn) || !sameSteps(stops.opponentTurn, PRE_MRE_DEFAULT_STOPS.opponentTurn)) return raw;
  return { ...r, stops: { ...stops, ownTurn: [...ENGINE_DEFAULT_STOPS.ownTurn], opponentTurn: [...ENGINE_DEFAULT_STOPS.opponentTurn] } };
}

/** Marker written next to the settings once the Arcane Sanctum sound set is the default; stored settings without it predate that set. */
export const SOUND_SET_VERSION_KEY = 'soundSetVersion';
export const SOUND_SET_VERSION = 2;

/**
 * Stored settings (parsed JSON) -> the same, with the former default sound set ('action') moved to the Arcane Sanctum set when they were saved before
 * it existed (no SOUND_SET_VERSION_KEY). 'original', and any set chosen after that, is left alone.
 */
export function upgradeStoredSound(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const r = raw as Record<string, unknown>;
  if (r[SOUND_SET_VERSION_KEY] === SOUND_SET_VERSION) return raw;
  const sound = r.sound && typeof r.sound === 'object' ? (r.sound as Record<string, unknown>) : null;
  if (!sound || sound.pack !== 'action') return raw;
  return { ...r, sound: { ...sound, pack: DEFAULT_SOUND.pack } };
}

export function loadSettings(storage: Storage | null = browserStorage()): Settings {
  try {
    const text = storage?.getItem(SETTINGS_KEY);
    return sanitizeSettings(upgradeStoredSound(upgradeStoredStops(text ? JSON.parse(text) : null)));
  } catch {
    return sanitizeSettings(null);
  }
}

/** Returns false when the settings could not be stored (they still apply until the page is closed). */
export function saveSettings(s: Settings, storage: Storage | null = browserStorage()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(SETTINGS_KEY, JSON.stringify({ ...s, [STOPS_DEFAULTS_VERSION_KEY]: STOPS_DEFAULTS_VERSION, [SOUND_SET_VERSION_KEY]: SOUND_SET_VERSION }));
    return true;
  } catch {
    return false;
  }
}

/**
 * The settings of this page, shared by every screen (useSyncExternalStore-shaped like GameConnection). `get()` returns the same object until an
 * update; `update` stores the new settings and tells the subscribers.
 */
export class SettingsStore {
  private current: Settings;
  private readonly listeners = new Set<() => void>();
  /** False after a write failed: the screen says the settings last only until the page is closed. */
  persisted = true;

  constructor(private readonly storage: Storage | null = browserStorage()) {
    this.current = loadSettings(storage);
  }

  readonly get = (): Settings => this.current;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly update = (change: Partial<Settings> | ((s: Settings) => Partial<Settings>)): void => {
    const patch = typeof change === 'function' ? change(this.current) : change;
    this.current = sanitizeSettings({ ...this.current, ...patch });
    this.persisted = saveSettings(this.current, this.storage);
    for (const l of [...this.listeners]) l();
  };

  readonly reset = (): void => this.update(structuredClone(DEFAULT_SETTINGS));
}

/** The page-wide store (created on first use, so tests can replace localStorage before it is read). */
let shared: SettingsStore | null = null;
export function settingsStore(): SettingsStore {
  shared ??= new SettingsStore();
  return shared;
}

/** Tests only: forget the page-wide store so the next `settingsStore()` reads storage again. */
export function resetSettingsStoreForTests(store: SettingsStore | null = null): void {
  shared = store;
}

/**
 * The page-wide store as the source of the "Show card images from Scryfall" setting (images/settings.ts ScryfallSettingSource).
 * main.tsx connects it once, so the Images screen's switch, the cards and the Settings screen share one copy; without it the store's in-memory record
 * would overwrite a choice made on the Images screen at its next save.
 */
export function scryfallSettingSource(store: SettingsStore): { get(): boolean; set(on: boolean): void; subscribe(listener: () => void): () => void } {
  return {
    get: () => store.get().showScryfallImages,
    set: (on) => store.update({ showScryfallImages: on }),
    subscribe: store.subscribe,
  };
}
