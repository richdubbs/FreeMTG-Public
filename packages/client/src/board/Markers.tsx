/**
 * The status markers of a card, drawn in a strip outside the card image. Each marker carries its rule in its tooltip. A permanent's power/toughness,
 * loyalty, defense and counters are drawn on the card itself (CardOverlay.tsx).
 */
import type { CardDef, GameObject, GameView } from '@openmtg/engine';
import { faceDownHow, faceDownRule, preparedCopyOf, statusLines } from '../cards/objectStatus';
import { stripRuleCitations } from '../cards/stripRules';
import { changedColorText } from './colorMarker';
import { useBoard } from './context';
import { grantDuration, grantSource } from './lasting';
import { tokenCopyExtrasText } from './tokenCopyExtras';
import { copyEffectText, objectName, targetName, type PermanentInfo } from './model';
import { stackItems } from './model';

export interface Marker {
  key: string;
  /** The accessible text (always read by screen readers). */
  text: string;
  /** Visual kind (CSS class `marker-<kind>`). */
  kind: 'damage' | 'shield' | 'attacking' | 'blocking' | 'sick' | 'tapped' | 'facedown' | 'phased' | 'target' | 'automation' | 'pending' | 'layout' | 'granted' | 'lasting' | 'source';
  rule?: string;
  /** A symbol drawn before the text, so colour is never the only signal (design 10.5). */
  icon?: string;
  /** Show only the icon; the text stays for screen readers and in the tooltip. */
  compact?: boolean;
  /** Shown instead of `text` on one line after the icon, cut to the card's width (the whole `text` stays in the title and for screen readers). */
  short?: string;
  /** Drawn as a warning (amber): a partly automated card, which may not work as written. */
  warning?: boolean;
  /** A granted ability's marker: the ability's reading alone, without "Has:" and its duration (cardSymbols.tsx matches keywords on it). */
  ability?: string;
  /** A granted ability's duration when it is not permanent ("until end of turn"). */
  until?: string;
  /** The card, spell or ability that granted it, when known ("Rancor", "Jump"). */
  from?: string;
  /** Drawn but not read by screen readers: a state almost every card has, which would only repeat on every card read out. */
  silent?: boolean;
}

const LEVEL_BADGE = {
  full: { icon: '✓', text: 'Fully automated', rule: 'The engine plays all of this card\'s text', compact: true, silent: true },
  // A partly automated card warns that it may not work as written (cards/AutomationBadge.tsx PARTIAL_WARNING).
  partial: { icon: '⚠', text: 'Partial: may not function', rule: 'Partly automated: some of this card\'s text is resolved by hand, so it may not work as written', compact: false, warning: true },
  // U+270B with the text presentation selector: a plain glyph, not a colour emoji.
  manual: { icon: '✋︎', text: 'Resolve by hand', rule: 'This card\'s text is resolved by hand', compact: false },
} as const;

/**
 * How well the engine understands a card (design 10.5): a badge for every level, for every player (rules knowledge, not hidden information), on cards in
 * hand and on the stack. Never on the battlefield: there the zoom shows the level.
 */
export function automationMarkers(def: CardDef | null): Marker[] {
  if (!def || def.automation.level === 'full') return [];
  const b: { icon: string; text: string; rule: string; compact: boolean; warning?: boolean; silent?: boolean } = LEVEL_BADGE[def.automation.level];
  return [{ key: 'auto', kind: 'automation', text: b.text, icon: b.icon, rule: b.rule, compact: b.compact, ...(b.warning ? { warning: true } : {}), ...(b.silent ? { silent: true } : {}) }];
}

/** The badge of a spell or ability on the stack: the card's level for a spell, the printed ability's own level for an ability when it is known. */
export function stackAutomationMarkers(view: GameView, o: GameObject): Marker[] {
  const def = view.defs[o.defId];
  // M6-11, CR 708.2a: a face-down spell has no text, so no level applies to it (and another player's has only the pseudo-definition)
  if (!def || o.faceDown) return [];
  if (o.kind !== 'ability') return automationMarkers(def);
  const ref = o.stack?.abilityRef;
  // Granted or inline abilities: no per-ability level is known from the card, so no badge rather than a wrong one. What a printed keyword or layout block
  // stands for (prowess's trigger, cycling, a Class level-up) is always carried inline on the stack; its level is that printed ability's own.
  if (!ref || (ref.source !== 'printed' && ref.source !== 'keyword') || (o.stack?.inline && ref.source !== 'keyword')) return [];
  const level = def.automation.faces?.[ref.face]?.abilities[ref.index]?.level;
  return level ? automationMarkers({ ...def, automation: { ...def.automation, level } }) : [];
}

/**
 * The chips under (for the opponents: above) a permanent. Power/toughness, loyalty, defense and counters are drawn ON the card
 * (CardOverlay.tsx), an attachment is drawn tucked under its host (CardSlot.tsx), and no automation badge is drawn on the battlefield (the zoom and the
 * "Triggers to check" list keep the level and the by-hand triggers): what remains here is damage, combat, summoning sickness and the face-down and
 * phased-out states.
 */
export function permanentMarkers(info: PermanentInfo, nameOf: (id: string) => string): Marker[] {
  const o = info.obj;
  const out: Marker[] = [];
  if (o.damage > 0) out.push({ key: 'damage', kind: 'damage', text: `${o.damage} damage`, rule: 'Damage marked on this permanent (CR 120.3e, 120.6)' });
  if (info.regenShields > 0) {
    const n = info.regenShields;
    out.push({ key: 'regen', kind: 'shield', text: n === 1 ? 'Regeneration shield' : `${n} regeneration shields`, rule: 'The next time it would be destroyed this turn, it is tapped, removed from combat and its damage removed instead (CR 701.19a)' });
  }
  if (info.combat.attacking) {
    const d = info.combat.attacking.defender;
    // CR 506.4c: the planeswalker or battle it attacked left combat; the creature is still attacking but deals no combat damage to it.
    const where = d === null ? '(its target left combat)' : nameOf(d);
    // CR 800.4a, 800.4e: the player it attacked left the game; it stays attacking but its combat damage isn't assigned
    const leftBy = info.combat.attacking.leftPlayer;
    if (leftBy !== undefined) {
      out.push({ key: 'atk', kind: 'attacking', text: `Attacking ${nameOf(leftBy)}, who left the game (no combat damage)`, rule: 'A player who left the game is dealt no combat damage (CR 800.4a, 800.4e)', icon: '⚔︎', compact: true });
    } else {
      // CR 702.22c: a band is public: blocking one of its creatures blocks the whole band (CR 702.22h)
      const band = info.combat.attacking.band !== undefined ? ` (band ${info.combat.attacking.band})` : '';
      out.push({ key: 'atk', kind: 'attacking', text: `Attacking ${where}${band}${info.combat.attacking.blocked ? ' (blocked)' : ''}`, rule: band ? 'Attacking creature in a band: a creature that blocks one creature of the band blocks them all (CR 508.1, 702.22c, 702.22h)' : 'Attacking creature (CR 508.1, 509.1h, 506.4c)', icon: '⚔︎', compact: true });
    }
  }
  if (info.combat.blocking) {
    out.push({ key: 'blk', kind: 'blocking', text: `Blocking ${info.combat.blocking.map(nameOf).join(', ')}`, rule: 'Blocking creature (CR 509.1)', icon: '🛡︎', compact: true });
  }
  if (o.tapped) out.push({ key: 'tap', kind: 'tapped', text: 'Tapped', rule: 'CR 701.26' });
  if (info.summoningSick) out.push({ key: 'sick', kind: 'sick', text: 'Summoning sick', rule: 'Can\'t attack or use {T} abilities yet (CR 302.6)', icon: 'zZ', compact: true });
  if (o.faceDown) {
    // M6-11: how it came to be face down is public (CR 708.6; a megamorph is announced as a morph to the other players, CR 702.37b-c)
    const how = faceDownHow(o);
    out.push({ key: 'fd', kind: 'facedown', text: how ? `Face down (${how})` : 'Face down', rule: `${faceDownRule(o)}: only its controller may look at it (CR 708.5)` });
  }
  if (o.phasedOut) out.push({ key: 'ph', kind: 'phased', text: 'Phased out', rule: 'Treated as though it does not exist (CR 702.26b)' });
  // Ownership is public (CR 108.3): a permanent controlled by another player says whose card it is, since it goes to its owner's graveyard, hand or library (CR 400.3)
  if (o.owner !== o.controller) out.push({ key: 'owner', kind: 'layout', text: `Owned by ${nameOf(o.owner)}`, rule: `Controlled by ${nameOf(o.controller)}; when it leaves the battlefield it goes to its owner's zone (CR 108.3, 400.3)` });
  return out;
}

/**
 * M6-11 (m6 design 3.6, 3.7): the layout and double-faced states of a visible permanent or spell (objectStatus.ts#statusLines): which face is up, what a
 * melded permanent is made of, a Saga's chapter, a Class's or leveler's level, a Case's solved state, prototyped, prepared; and the copy of a prepare spell
 * waiting in exile (CR 723.3c).
 */
export function layoutMarkers(view: GameView, o: GameObject): Marker[] {
  const out: Marker[] = statusLines(view, o).map((l) => ({ key: `l:${l.key}`, kind: 'layout' as const, text: l.text, rule: l.rule }));
  const copy = copyEffectText(view, o);
  if (copy !== null) out.push({ key: 'l:copy', kind: 'layout', text: copy, rule: 'A copy effect gives it the copied object\'s name, text and picture (CR 707.2)' });
  const prepared = preparedCopyOf(view, o);
  if (prepared !== null) out.push({ key: 'l:prepare-copy', kind: 'layout', text: `Prepare spell of ${prepared}`, rule: 'CR 723.3c: castable while that permanent stays prepared' });
  const color = changedColorText(view, o);
  if (color !== null) out.push({ key: 'l:color', kind: 'layout', text: color, rule: 'An effect changed its colors (CR 105.3, 613.1e)' });
  const extras = tokenCopyExtrasText(view, o);
  if (extras !== null) out.push({ key: 'l:copy-extras', kind: 'layout', text: extras, rule: 'The token copy was made with exceptions the picture does not show (CR 707.9a, 707.9b)' });
  return out;
}

/**
 * The abilities a permanent has from another effect and not from its own text (CR 613.1f, layer 6: "gains protection from red until end of turn",
 * "creatures you control have flying", a card's own "has haste as long as ..."): the card picture and the zoom show only the printed text, so each granted ability gets a marker with its reading.
 * From the view's characteristics summary (`GameView.chars`, keys `g:`); none for a view without one.
 */
export function grantedMarkers(view: GameView, o: GameObject): Marker[] {
  const abilities = view.chars?.[o.id]?.abilities;
  if (!abilities) return [];
  const seen = new Set<string>();
  const out: Marker[] = [];
  const granted = abilities.filter((a) => a.key.startsWith('g:'));
  for (const a of granted) {
    if (a.text === '' || seen.has(a.text)) continue;
    // A granted keyword's expansion (key `<keyword key>:<n>`, statics/abilities.ts) is the keyword's own text, not a second ability.
    if (granted.some((k) => k !== a && a.key.startsWith(`${k.key}:`))) continue;
    // The abilities a Class level, a leveler band or a solved Case gives the permanent itself (key `g:live:<own id>:x:...`, statics/levels.ts) are printed on
    // the card, and the level, band and solved markers already say which apply (CR 717.2a, 711.2a, 720.3a).
    if (a.key.startsWith(`g:live:${o.id}:x:`)) continue;
    seen.add(a.text);
    const until = grantDuration(view, a.key);
    const from = grantSource(view, a.key, o.id);
    out.push({ key: `g:${a.text}`, kind: 'granted', text: `Has: ${a.text}${until ? ` ${until}` : ''}`, ability: a.text, rule: `Gained from ${from ?? 'an effect'}, not printed on the card (CR 613.1f)`, ...(until ? { until } : {}), ...(from ? { from } : {}) });
  }
  return out;
}

export function MarkerStrip({ markers, id }: { markers: readonly Marker[]; id?: string }) {
  if (markers.length === 0) return null;
  return (
    <ul className="marker-strip" aria-label="Status" id={id} aria-hidden={markers.every((m) => m.silent) ? true : undefined}>
      {markers.map((m) => {
        const cleanRule = m.rule ? stripRuleCitations(m.rule) : '';
        return (
          <li key={m.key} aria-hidden={m.silent ? true : undefined} className={`marker marker-${m.kind}${m.compact ? ' is-compact' : ''}${m.warning ? ' is-warning' : ''}${m.short !== undefined && !m.compact ? ' has-short' : ''}`} title={cleanRule ? `${m.text}: ${cleanRule}` : m.text}>
            {m.icon && (
              <span className="marker-icon" aria-hidden="true">
                {m.icon}
              </span>
            )}
            {m.short !== undefined && !m.compact ? (
              <>
                <span className="marker-text" aria-hidden="true">
                  {m.short}
                </span>
                <span className="sr-only">{m.text}</span>
              </>
            ) : (
              <span className={m.compact ? 'sr-only' : 'marker-text'}>{m.text}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The current decision's own mark for an object or player (a pending attack or block, a click order), from the prompt; none when it has no mark. */
export function usePromptMark(id: string): Marker[] {
  const { interaction } = useBoard();
  const text = interaction.marks?.[id];
  return text ? [promptMark(text)] : [];
}

/** The marker of a prompt's mark: a pending attack or block shows the sword or the shield of a declared one and the name it is for (`short`). */
export function promptMark(text: string): Marker {
  const mark: Marker = { key: 'prompt', kind: 'pending', text, rule: 'Your choice in the current decision, not made yet' };
  const combat = /^(attacking|blocking) (.+)$/.exec(text);
  return combat ? { ...mark, icon: combat[1] === 'attacking' ? '⚔︎' : '🛡︎', short: combat[2]! } : mark;
}

/** At most this many "Target of" markers on one object or player; the rest are counted in one more. */
export const TARGET_MARKERS_MAX = 3;

/**
 * "Target of <spell>" markers for an object or player that spells or abilities on the stack target (CR 115.1). Spells and abilities of one name share a
 * marker with their count ("Target of Lightning Bolt ×15"), and past TARGET_MARKERS_MAX names the rest share one ("Target of 4 more"), so a long stack
 * never grows the strip past a few lines (the stack panel lists every item).
 */
export function targetMarkers(view: GameView, sources: readonly string[]): Marker[] {
  const byText = new Map<string, { key: string; n: number }>();
  for (const s of sources) {
    const text = `Target of ${objectName(view, s)}`;
    const hit = byText.get(text);
    if (hit) hit.n++;
    else byText.set(text, { key: `t:${s}`, n: 1 });
  }
  const rule = 'CR 115.1, 601.2c';
  const all = [...byText].map(([text, { key, n }]) => ({ key, kind: 'target' as const, text: n > 1 ? `${text} ×${n}` : text, rule, n }));
  const shown = all.length > TARGET_MARKERS_MAX ? all.slice(0, TARGET_MARKERS_MAX - 1) : all;
  const rest = all.slice(shown.length).reduce((t, m) => t + m.n, 0);
  const out: Marker[] = shown.map(({ n: _n, ...m }) => m);
  if (rest > 0) out.push({ key: 't:more', kind: 'target', text: `Target of ${rest} more`, rule: `${rule}; the stack lists each one` });
  return out;
}

/** "Its ability is on the stack" / "Its trigger is on the stack (×2)" on the card a waiting activated or triggered ability comes from (CR 113.7, 603.3a). */
export function sourceMarkers(view: GameView, id: string): Marker[] {
  const items = stackItems(view).filter((i) => i.sourceId === id);
  if (items.length === 0) return [];
  const kind = items.every((i) => i.kind === 'triggered') ? 'trigger' : items.every((i) => i.kind === 'activated') ? 'ability' : 'abilities';
  const text = kind === 'abilities' ? `Its abilities are on the stack (${items.length})` : `Its ${kind} is on the stack${items.length > 1 ? ` ×${items.length}` : ''}`;
  return [{ key: 'src', kind: 'source', text, rule: 'An activated or triggered ability of this card is waiting on the stack (CR 113.7, 405.1)' }];
}

/** The "Target of" markers of an object or player (targetMarkers). */
export function useTargetMarkers(id: string): Marker[] {
  const { view, targeted } = useBoard();
  return targetMarkers(view, targeted.get(id) ?? []);
}

export function useNameOf(): (id: string) => string {
  const { view } = useBoard();
  return (id: string) => targetName(view, id);
}
