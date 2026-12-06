/**
 * The FreeMTG desktop app (Electron main process; built by scripts/build-installer.mjs into an NSIS installer). FreeMTG runs as its own program: the
 * local server (packages/server) runs inside this process and one app window shows the client it serves, with no console and no address bar.
 *
 * - Card data, the compiled cache and rules packs live in the user's profile, %APPDATA%\FreeMTG\data (the install folder is not writable). The first
 *   start downloads the card data from Scryfall, with a waiting screen; later starts take seconds. A launch whose card data is more than a day old
 *   refreshes it in the background (cardData.ts), so new cards show up without pressing Check for updates.
 * - Port 47600 only (port.ts): when another program holds it, the player is told so and the app closes. A second start of the app focuses the open window.
 * - Links to other sites open in the default browser, never inside the app. F11 toggles full screen.
 * - Ctrl and + / - / 0 zoom the page in, out and back to 100%, as in a browser (zoom.ts).
 * - Updates at every launch (update.ts): a newer version on the GitHub Releases of the app's release repository is downloaded and installed before the game
 *   starts, and the new version opens by itself. Offline or no newer release: the app starts as it is. A download that takes more than 3 minutes goes
 *   on in the background (the window title says so) and installs when the player closes FreeMTG. %APPDATA%\FreeMTG\update.log has the latest
 *   launch's check.
 */
import { app, BrowserWindow, dialog, Menu, session, shell } from 'electron';
import electronUpdater from 'electron-updater';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { CardDatabase, defaultCacheDir } from '@openmtg/cards';
import { contextFrom, startServer, warmCardCache, type RunningServer, type ServerOptions } from '@openmtg/server';
import { startOnAppPort } from './port';
import { cardDownloadFailure, cardIndexComplete, cardIndexFilesPresent, migrateLegacyUserData, startFailureText, waitingLine, WEB_PREFERENCES } from './startup';
import { confirmLeave } from './leave';
import { zoomFor } from './zoom';
import { acceptPublishers, BACKGROUND_NOTE, launchLog, updateAtLaunch } from './update';

declare const __OPENMTG_VERSION__: string;

const { autoUpdater, CancellationToken } = electronUpdater;
const BACKGROUND = '#02050c';

// Allow the soundtrack and UI sounds to start immediately when FreeMTG opens without waiting for a first click.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

migrateLegacyUserData(app.getPath('userData'));
if (!process.env.OPENMTG_CACHE_DIR?.trim()) process.env.OPENMTG_CACHE_DIR = path.join(app.getPath('userData'), 'data', 'scryfall');

let win: BrowserWindow | null = null;
let running: RunningServer | null = null;
/** A note after the window title (an update downloading in the background), or ''. */
let titleNote = '';

function setTitleNote(note: string): void {
  titleNote = note;
  win?.setTitle(note ? `FreeMTG - ${note}` : 'FreeMTG');
}

/** Whether `url` is a page of the app: the waiting screen or the local server (same origin: scheme, host and port), never another site. */
function isOurs(url: string): boolean {
  if (url.startsWith('data:')) return true;
  if (running === null) return false;
  try {
    return new URL(url).origin === new URL(running.url).origin;
  } catch {
    return false;
  }
}

/** The waiting screen shown before the server is up (a data: page, so it needs nothing from the server). */
function waitingPage(message: string): string {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>FreeMTG</title><style>
html,body{height:100%;margin:0;background:${BACKGROUND};color:#cfe9ff;font:16px 'Segoe UI',system-ui,sans-serif}
body{display:flex;align-items:center;justify-content:center;text-align:center}
h1{margin:0 0 14px;font-size:30px;letter-spacing:.14em;color:#f2fbff;text-shadow:0 0 10px rgba(31,184,255,.9),0 0 28px rgba(31,184,255,.5)}
p{margin:6px 0;opacity:.85}#log{font-size:13px;opacity:.6;min-height:1.4em}</style></head>
<body><div><h1>FREEMTG</h1><p id="msg">${message}</p><p id="log"></p></div></body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function showLog(line: string): void {
  void win?.webContents.executeJavaScript(`document.getElementById('log') && (document.getElementById('log').textContent = ${JSON.stringify(line)})`).catch(() => undefined);
}

/** Changes the waiting screen's message (plain text) and the small line under it. */
function showMessage(message: string, detail = ''): void {
  void win?.webContents.executeJavaScript(`document.getElementById('msg') && (document.getElementById('msg').textContent = ${JSON.stringify(message)})`).catch(() => undefined);
  showLog(detail);
}

function createWindow(): BrowserWindow {
  const w = new BrowserWindow({
    width: 1600,
    height: 960,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: BACKGROUND,
    title: 'FreeMTG',
    show: false,
    autoHideMenuBar: true,
    webPreferences: { ...WEB_PREFERENCES },
  });
  w.once('ready-to-show', () => w.show());
  w.on('page-title-updated', (e, title) => {
    if (!titleNote) return;
    e.preventDefault();
    w.setTitle(`${title} - ${titleNote}`);
  });
  const openOutside = (url: string) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
  };
  w.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: 'deny' };
  });
  w.webContents.on('will-navigate', (e, url) => {
    if (isOurs(url)) return;
    e.preventDefault();
    openOutside(url);
  });
  w.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      w.setFullScreen(!w.isFullScreen());
      e.preventDefault();
    }
    const zoom = zoomFor(input, w.webContents.getZoomFactor());
    if (zoom !== null) {
      w.webContents.setZoomFactor(zoom);
      e.preventDefault();
    }
  });
  w.webContents.on('will-prevent-unload', (e) => {
    confirmLeave(e, (options) => dialog.showMessageBoxSync(w, options));
  });
  w.on('closed', () => {
    win = null;
  });
  return w;
}

async function startFreeMTG(): Promise<void> {
  Menu.setApplicationMenu(null);
  // no spell check, so no dictionary download from Google's servers (WEB_PREFERENCES)
  session.defaultSession.setSpellCheckerEnabled(false);
  win = createWindow();
  await win.loadURL(waitingPage('Starting...'));

  if (app.isPackaged) {
    autoUpdater.logger = launchLog(path.join(app.getPath('userData'), 'update.log'));
    // an update signed under DigiDice LLC's certificate is accepted as well as one signed as before (update.ts UPDATE_PUBLISHERS)
    acceptPublishers(autoUpdater);
    const update = await updateAtLaunch({
      updater: autoUpdater,
      newCancellationToken: () => new CancellationToken(),
      show: showMessage,
      attemptFile: path.join(app.getPath('userData'), 'update-attempt.json'),
    });
    // The installer has started: this copy closes for it.
    if (update === 'installing') {
      app.quit();
      return;
    }
    if (update === 'background') {
      setTitleNote(BACKGROUND_NOTE);
      autoUpdater.once('update-downloaded', () => setTitleNote('Update ready, installs when you close FreeMTG'));
      autoUpdater.once('error', () => setTitleNote(''));
    }
  }

  const cacheDir = defaultCacheDir();
  const complete = cardIndexComplete(cacheDir);
  if (!complete) {
    await win.loadURL(
      waitingPage('Preparing card data.<br>First start only: this takes a few minutes.'),
    );
    mkdirSync(cacheDir, { recursive: true });
    const db = await CardDatabase.open({ allowEmpty: true, allowBroken: true, log: (line) => {
      const shown = waitingLine(line);
      if (shown !== null) showLog(shown);
    } });
    await db.refresh({ force: false, index: {} }).catch((e: unknown) => {
      // the last complete index is still there (offline, or a refresh cut off before it recorded the new one): start with it
      if (!cardIndexFilesPresent(cacheDir)) throw cardDownloadFailure(e);
    });
  }

  showMessage('Starting...');
  // The built client lives inside app.asar when packaged and in client/ inside the staging folder otherwise.
  const clientDist = path.join(app.getAppPath(), 'client');
  const opts: ServerOptions = { clientDist, version: __OPENMTG_VERSION__ };
  running = await startOnAppPort((port) => startServer({ ...opts, port }));
  void warmCardCache(contextFrom(opts));
  if (win) await win.loadURL(running.url);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.on('window-all-closed', () => {
    void (running ? running.close() : Promise.resolve()).finally(() => app.quit());
  });
  app
    .whenReady()
    .then(startFreeMTG)
    .catch((e: unknown) => {
      dialog.showErrorBox('FreeMTG could not start', startFailureText(e));
      app.quit();
    });
}
