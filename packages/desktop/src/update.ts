/**
 * The update at launch (packages/desktop): before OpenMTG starts its server, electron-updater looks at the GitHub Releases of the
 * app's release repository for a newer version. When there is one, it downloads it (the waiting screen shows the progress) and installs it silently,
 * and the installer opens the new version by itself: no question, no installer pages. No network, no newer release, a check that takes more than
 * 10 s, a download that stops moving or a download that fails its signature check: OpenMTG starts as it is and tries again at the next launch.
 * A download still running after 3 minutes is left to finish in the background: OpenMTG starts as it is, and the update installs when the player
 * closes OpenMTG. An installer that cannot start leaves OpenMTG running as it is; one that started at an earlier launch without installing the
 * version is not started again at launch, and the update installs when the player closes OpenMTG. A copy whose app-update.yml names no publisher
 * (an unsigned build) would install an update without checking its signature, so it installs none.
 *
 * No Electron import here, so the tests drive it with a fake updater.
 */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import type { AppUpdater, CancellationToken, Logger, ProgressInfo } from 'electron-updater';

export interface LaunchUpdateOptions {
  updater: AppUpdater;
  /** A new electron-updater CancellationToken (passed in: the class comes from electron-updater at run time). */
  newCancellationToken: () => CancellationToken;
  /** Shows a message on the waiting screen; `detail` is the smaller line under it. */
  show: (message: string, detail?: string) => void;
  /** How long the check may take before OpenMTG starts without it. */
  checkTimeoutMs?: number;
  /** How long the download may go without progress before OpenMTG gives up on it for this launch. */
  stallTimeoutMs?: number;
  /** How long the player waits for the download in all; after that it finishes in the background and installs when OpenMTG closes. */
  downloadCapMs?: number;
  /** How long the "Installing" message stays up before OpenMTG closes for the installer. */
  installPauseMs?: number;
  /** How long a started installer may take to report that it could not start before OpenMTG closes for it. */
  installWatchMs?: number;
  /** Where the version whose installer was started is recorded, so a later launch that still finds it does not start it again. */
  attemptFile?: string;
}

/**
 * `installing`: the installer has started and OpenMTG must close for it (start nothing). `background`: the download goes on while OpenMTG runs and the update
 * installs when OpenMTG closes (BACKGROUND_NOTE). Otherwise OpenMTG starts as it is.
 */
export type LaunchUpdateOutcome = 'up-to-date' | 'skipped' | 'installing' | 'background';

const CHECK_TIMEOUT_MS = 10_000;
const STALL_TIMEOUT_MS = 60_000;
const DOWNLOAD_CAP_MS = 3 * 60_000;
const INSTALL_PAUSE_MS = 400;
const INSTALL_WATCH_MS = 250;

/** The one-line note while an update downloads in the background (the waiting screen, then the window title). */
export const BACKGROUND_NOTE = 'Update downloading, installs when you close FreeMTG';

const MB = 1024 * 1024;

/** "Downloading: 45% (58 of 128 MB)". */
export function progressLine(p: Pick<ProgressInfo, 'percent' | 'transferred' | 'total'>): string {
  return `Downloading: ${Math.floor(p.percent)}% (${Math.round(p.transferred / MB)} of ${Math.round(p.total / MB)} MB)`;
}

/**
 * The names an update's signature may carry (its certificate's subject name, CN), besides the one the build was signed under, which electron-builder
 * writes into the installed copy's app-update.yml (scripts/build-installer.mjs, SIGNING). A copy accepts both, so the signing certificate can change to
 * one of these names without stopping the updates of the copies that have this version.
 */
export const UPDATE_PUBLISHERS: readonly string[] = ['DigiDice LLC'];

type VerifySignature = (publisherNames: string[], file: string) => Promise<string | null>;

/**
 * Makes `updater`'s signature check (electron-updater's Windows updater, `verifyUpdateCodeSignature`) accept `names` as well as the ones its
 * app-update.yml names. The check itself is electron-updater's own; only the list of accepted names grows. An updater without the check is left alone
 * (and updateAtLaunch installs nothing with it: requiredPublishers).
 */
export function acceptPublishers(updater: object, names: readonly string[] = UPDATE_PUBLISHERS): void {
  const u = updater as { verifyUpdateCodeSignature?: VerifySignature };
  const verify = u.verifyUpdateCodeSignature;
  if (typeof verify !== 'function') return;
  u.verifyUpdateCodeSignature = (given, file) => verify([...new Set([...given, ...names])], file);
}

/**
 * The names the installed copy's app-update.yml requires of an update's signature (`publisherName`, written by scripts/build-installer.mjs from the
 * signing settings), or null when there is no such check: electron-updater's Windows updater then installs an update WITHOUT checking its signature
 * (NsisUpdater.verifySignature answers "fine" when app-update.yml has no publisherName), and an updater without `verifyUpdateCodeSignature` checks
 * nothing either. `configOnDisk` is electron-updater's (untyped) lazy read of app-update.yml.
 */
export async function requiredPublishers(updater: object): Promise<string[] | null> {
  const u = updater as { verifyUpdateCodeSignature?: unknown; configOnDisk?: { value: Promise<{ publisherName?: unknown } | null> } };
  if (typeof u.verifyUpdateCodeSignature !== 'function' || !u.configOnDisk) return null;
  try {
    const given = (await u.configOnDisk.value)?.publisherName;
    const names = (Array.isArray(given) ? given : [given]).filter((n): n is string => typeof n === 'string' && n.trim() !== '');
    return names.length > 0 ? names : null;
  } catch {
    return null; // no app-update.yml, or one that does not read
  }
}

/** electron-updater's logger writing to `file`, which holds the latest launch only: what to read when an update did not arrive. */
export function launchLog(file: string): Logger {
  try {
    writeFileSync(file, '');
  } catch {
    // no log rather than no game
  }
  const line = (level: string) => (message?: unknown) => {
    try {
      appendFileSync(file, `${new Date().toISOString()} ${level} ${message instanceof Error ? (message.stack ?? message.message) : String(message)}\n`);
    } catch {
      // as above
    }
  };
  return { info: line('info'), warn: line('warn'), error: line('error') };
}

export async function updateAtLaunch(o: LaunchUpdateOptions): Promise<LaunchUpdateOutcome> {
  const { updater } = o;
  const log = (message: string) => updater.logger?.info(`[launch] ${message}`);
  updater.autoDownload = false;
  // An 'error' event with no listener would throw. Every failure also rejects the call that met it, which is handled below.
  updater.on('error', () => undefined);

  // Without a publisher name an update would be installed unchecked. Such a copy (an unsigned build) installs none.
  if ((await requiredPublishers(updater)) === null) {
    updater.logger?.warn('[launch] this copy has no publisher name to check an update signature against (resources/app-update.yml): no update; starting as it is');
    return 'skipped';
  }

  o.show('Checking for updates...');
  const checkMs = o.checkTimeoutMs ?? CHECK_TIMEOUT_MS;
  let checkTimer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<'timeout'>((resolve) => {
    checkTimer = setTimeout(() => resolve('timeout'), checkMs);
  });
  const check = await Promise.race([updater.checkForUpdates().catch(() => null), timedOut]);
  clearTimeout(checkTimer);
  if (check === 'timeout') log(`no answer in ${checkMs / 1000} s: starting as it is`);
  if (check === 'timeout' || check === null) return 'skipped';
  if (!check.isUpdateAvailable) return 'up-to-date';

  const { version } = check.updateInfo;
  o.show(`Updating FreeMTG to ${version}...`, 'Starting the download');
  const token = o.newCancellationToken();
  const stallMs = o.stallTimeoutMs ?? STALL_TIMEOUT_MS;
  let stallTimer: ReturnType<typeof setTimeout> | undefined;
  let stalled: () => void = () => undefined;
  const stall = new Promise<never>((_, reject) => {
    stalled = () => {
      token.cancel();
      reject(new Error(`The download made no progress for ${stallMs / 1000} s`));
    };
  });
  stall.catch(() => undefined);
  const watch = () => {
    clearTimeout(stallTimer);
    stallTimer = setTimeout(stalled, stallMs);
  };
  const onProgress = (p: ProgressInfo) => {
    watch();
    o.show(`Updating FreeMTG to ${version}...`, progressLine(p));
  };
  updater.on('download-progress', onProgress);
  watch();
  const failure = (e: unknown) => (e instanceof Error ? e.message : String(e));
  const download = updater.downloadUpdate(token);
  // A download left to the background (below) reports its end here; electron-updater installs it when FreeMTG closes (autoInstallOnAppQuit).
  let background = false;
  download.then(
    () => background && log(`download of ${version} finished in the background: it installs when FreeMTG closes`),
    (e: unknown) => background && log(`background download of ${version} failed: ${failure(e)}`),
  );
  const capMs = o.downloadCapMs ?? DOWNLOAD_CAP_MS;
  let capTimer: ReturnType<typeof setTimeout> | undefined;
  const capped = new Promise<'capped'>((resolve) => {
    capTimer = setTimeout(() => resolve('capped'), capMs);
  });
  try {
    background = (await Promise.race([download, stall, capped])) === 'capped';
  } catch (e) {
    log(`download of ${version} failed: ${failure(e)}; starting as it is`);
    return 'skipped';
  } finally {
    clearTimeout(stallTimer);
    clearTimeout(capTimer);
    updater.off('download-progress', onProgress);
  }
  if (background) {
    updater.autoInstallOnAppQuit = true;
    log(`download of ${version} not finished in ${capMs / 1000} s: starting as it is; it goes on in the background and installs when FreeMTG closes`);
    o.show(BACKGROUND_NOTE);
    return 'background';
  }

  // An installer that started at an earlier launch and did not install this version (blocked, quarantined, elevation refused): this launch starts
  // as it is, so a failing installer never closes FreeMTG at every launch; the update installs when the player closes FreeMTG.
  if (o.attemptFile && readAttempt(o.attemptFile) === version) {
    updater.autoInstallOnAppQuit = true;
    log(`the installer for ${version} already ran at an earlier launch and did not install it: starting as it is; it installs when FreeMTG closes`);
    return 'skipped';
  }
  // A failure to start the installer is reported only after it is spawned (electron-updater's spawn 'error', later the elevation or shell fallback):
  // install() starts it without closing FreeMTG, and FreeMTG closes only when no failure is reported within installWatchMs.
  const install = (updater as unknown as { install?: (isSilent: boolean, isForceRunAfter: boolean) => boolean }).install;
  if (typeof install !== 'function') {
    log(`this updater cannot start the installer for ${version} without closing FreeMTG: starting as it is; it installs when FreeMTG closes`);
    updater.autoInstallOnAppQuit = true;
    return 'skipped';
  }
  o.show(`Installing FreeMTG ${version}...`, 'FreeMTG closes and opens again by itself in a few seconds.');
  await new Promise((resolve) => setTimeout(resolve, o.installPauseMs ?? INSTALL_PAUSE_MS));
  if (o.attemptFile) writeAttempt(o.attemptFile, version);
  let failed = false;
  const onInstallError = () => {
    failed = true;
  };
  updater.on('error', onInstallError);
  try {
    if (!install.call(updater, true, true)) failed = true;
    await new Promise((resolve) => setTimeout(resolve, o.installWatchMs ?? INSTALL_WATCH_MS));
  } catch {
    failed = true;
  } finally {
    updater.off('error', onInstallError);
  }
  if (failed) log(`the installer for ${version} did not start; starting as it is`);
  return failed ? 'skipped' : 'installing';
}

/** The version whose installer an earlier launch started (`file`, written before the installer starts), or null. */
function readAttempt(file: string): string | null {
  try {
    const v = (JSON.parse(readFileSync(file, 'utf8')) as { version?: unknown }).version;
    return typeof v === 'string' ? v : null;
  } catch {
    return null;
  }
}

function writeAttempt(file: string, version: string): void {
  try {
    writeFileSync(file, `${JSON.stringify({ version })}\n`);
  } catch {
    // without the record a failing installer is tried again at the next launch
  }
}
