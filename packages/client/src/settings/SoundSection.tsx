/**
 * Settings, Sound (docs/design/sound.md): sound effects on or off, the sound set switcher (Arcane Sanctum, Spell & Action or Original), a quick sample board of key
 * game actions, the master volume and one per sound category (catalog.ts SoundCategory), each with a Test button, and "All sounds": every sound of
 * the catalog by recipe group with what it must tell the player and a Play button. Volumes are stored from 0 to 1; the page's engine re-reads them
 * on every change (audio/sfx.ts subscribes to the settings store), so a test or Play plays at the volumes and sound set on screen.
 */
import { useEffect } from 'react';
import { SOUND_GROUPS, SOUND_IDS, soundGroup, soundMeta, type SoundId } from '../audio/catalog';
import { sanctumMusic, useSanctumMusicState } from '../audio/sanctumMusic';
import { sfx, soundEngine } from '../audio/sfx';
import type { SettingsStore, SoundPack, SoundSettings } from './settings';

type Volume = Exclude<keyof SoundSettings, 'enabled' | 'pack' | 'yourMove'>;

export const SOUND_PACK_OPTIONS: readonly { id: SoundPack; label: string; description: string }[] = [
  {
    id: 'sanctum',
    label: 'Arcane Sanctum',
    description: 'Harp, lute, bronze bells, a stone-hall choir, war drums, steel, spellfire and vellum, played in the echo of the Sanctum.',
  },
  {
    id: 'action',
    label: 'Retro RPG (Spell & Action)',
    description: 'Crisp 16-bit fantasy card-RPG sound effects built from scratch—dry chip pulses, lute & horn wavetables, steel clangs, and stepped spell arpeggios.',
  },
  {
    id: 'original',
    label: 'Original',
    description: 'The original digital grid sound set.',
  },
];

export const SAMPLE_SOUNDS: readonly { id: SoundId; label: string }[] = [
  { id: 'card.draw', label: 'Draw card' },
  { id: 'game.shuffle', label: 'Shuffle deck' },
  { id: 'card.land', label: 'Play land' },
  { id: 'card.tap', label: 'Tap card' },
  { id: 'card.enterHeavy', label: 'Big creature' },
  { id: 'impact.fire', label: 'Fire spell' },
  { id: 'impact.lightning', label: 'Lightning' },
  { id: 'spell.countered', label: 'Counterspell' },
  { id: 'combat.attack', label: 'Attack' },
  { id: 'combat.block', label: 'Shield block' },
  { id: 'hit.heavy', label: 'Heavy hit' },
  { id: 'life.gain', label: 'Gain life' },
  { id: 'card.destroy', label: 'Destroy' },
  { id: 'card.exile', label: 'Exile' },
  { id: 'game.coin', label: 'Flip coin' },
  { id: 'game.dice', label: 'Roll die' },
];

/** What each volume covers, printed under its slider (the catalog's SoundCategory of each sound). */
export const VOLUME_HINTS: Record<Volume, string> = {
  master: 'Every sound at once. At 0% nothing plays.',
  interface: 'Buttons, menus, screen changes, error and notice chimes, and the deck builder.',
  game: 'Everything at the table: cards, spells, mana, combat, life, the online notices and the end of the game. Also the "Your turn" and "your move" sounds that tell you the game waits for you; at 0% only the screen shows it.',
};

const VOLUMES: { key: Volume; label: string; test?: SoundId }[] = [
  { key: 'master', label: 'Master' },
  { key: 'interface', label: 'Interface', test: 'ui.confirm' },
  { key: 'game', label: 'Game', test: 'turn.mine' },
];

/** The recipe groups (catalog.ts SOUND_GROUPS) as the list names them. */
const GROUP_LABELS: Record<string, string> = {
  ui: 'Interface and decks',
  flow: 'Game flow',
  moments: 'Big moments, online',
  spells: 'Spells',
  magic: 'Mana, spells resolving, abilities',
  combat: 'Combat, life, counters',
  cards: 'Cards moving',
  zones: 'Cards changing, zones, targets',
  other: 'Other',
};

/** Every sound by group, in the catalog's order. */
export function soundsByGroup(): { group: string; ids: SoundId[] }[] {
  const order = [...Object.keys(SOUND_GROUPS), 'other'];
  return order.map((group) => ({ group, ids: SOUND_IDS.filter((id) => soundGroup(id) === group) })).filter((g) => g.ids.length > 0);
}

export function SoundSection({ sound, store }: { sound: SoundSettings; store: SettingsStore }) {
  const music = useSanctumMusicState();
  const setVolume = (key: Volume, percent: number) => store.update((cur) => ({ sound: { ...cur.sound, [key]: percent / 100 } }));
  const activePack = SOUND_PACK_OPTIONS.find((p) => p.id === sound.pack) ?? SOUND_PACK_OPTIONS[0]!;

  useEffect(() => {
    soundEngine().prerender(
      SAMPLE_SOUNDS.map((s) => s.id),
      sound.pack,
    );
  }, [sound.pack]);

  return (
    <section className="hud-panel settings-sound" aria-labelledby="settings-sound">
      <h2 id="settings-sound">Sound</h2>
      <label className="settings-check">
        <input type="checkbox" checked={sound.enabled} onChange={(e) => store.update((cur) => ({ sound: { ...cur.sound, enabled: e.target.checked } }))} />
        <span>Sound effects</span>
      </label>
      <label className="settings-check">
        <input type="checkbox" checked={music.enabled} onChange={(e) => sanctumMusic().setEnabled(e.target.checked)} />
        <span>Music</span>
      </label>
      {!sound.enabled && <p className="settings-hint">Sound is off: nothing plays, the tests and the list below included.</p>}

      <div className="settings-sound-packs">
        <span id="settings-sound-set" className="settings-subhead">
          Sound set
        </span>
        <div role="radiogroup" aria-labelledby="settings-sound-set" className="settings-pack-choices">
          {SOUND_PACK_OPTIONS.map((opt) => {
            const active = sound.pack === opt.id;
            return (
              <label key={opt.id} className={`settings-pack-card${active ? ' is-active' : ''}`}>
                <input
                  type="radio"
                  name="soundPack"
                  checked={active}
                  onChange={() => store.update((cur) => ({ sound: { ...cur.sound, pack: opt.id } }))}
                />
                <span className="settings-pack-text">
                  <b>{opt.label}</b>
                  <small>{opt.description}</small>
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="settings-samples" aria-label="Sample game actions">
        <span className="settings-subhead">Sample game actions ({activePack.label})</span>
        <div className="settings-sample-grid">
          {SAMPLE_SOUNDS.map(({ id, label }) => (
            <button key={id} type="button" className="settings-test settings-sample-btn" onClick={() => sfx(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="settings-volumes">
        {VOLUMES.map(({ key, label, test }) => {
          const percent = Math.round(sound[key] * 100);
          const id = `settings-volume-${key}`;
          return (
            <div key={key} className="settings-volume">
              <label htmlFor={id}>{label}</label>
              <input
                id={id}
                type="range"
                min={0}
                max={100}
                step={1}
                value={percent}
                aria-describedby={`${id}-hint`}
                onChange={(e) => setVolume(key, Number(e.target.value))}
              />
              <output htmlFor={id}>{percent}%</output>
              {test ? (
                <button type="button" className="settings-test" aria-label={`Test the ${label.toLowerCase()} sounds`} onClick={() => sfx(test)}>
                  Test
                </button>
              ) : (
                <span aria-hidden="true" />
              )}
              <small id={`${id}-hint`} className="settings-volume-hint">
                {VOLUME_HINTS[key]}
              </small>
            </div>
          );
        })}
      </div>
      <label className="settings-check">
        <input type="checkbox" checked={sound.yourMove} onChange={(e) => store.update((cur) => ({ sound: { ...cur.sound, yourMove: e.target.checked } }))} />
        <span>"Your move" sound</span>
      </label>
      <p className="settings-hint">
        The short chime when the game waits for a decision of yours. Off: only that chime stops; the other table sounds and the "Your turn" sound still play,
        and the screen (the question at the bottom, the window title) still shows it.
      </p>
      <details className="settings-sounds">
        <summary>All sounds</summary>
        <p className="settings-hint">Every sound in FreeMTG, played at the volumes above, with what it must tell you and when it plays.</p>
        {soundsByGroup().map(({ group, ids }) => (
          <section key={group} className="settings-sound-group" aria-label={GROUP_LABELS[group] ?? group}>
            <h3>
              {GROUP_LABELS[group] ?? group} <span className="count">({ids.length})</span>
            </h3>
            <ul>
              {ids.map((id) => {
                const meta = soundMeta(id);
                return (
                  <li key={id} className="settings-sound-row">
                    <code>{id}</code>
                    <span className="settings-sound-purpose">
                      {meta.purpose}
                      <small className="settings-sound-when">Plays: {meta.when}</small>
                    </span>
                    <button type="button" className="settings-test" aria-label={`Play ${id}`} onClick={() => sfx(id)}>
                      Play
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </details>
    </section>
  );
}
