/**
 * A player's mana pool (CR 106.4): units grouped by type, with a count; restricted or snow mana is marked with an asterisk (CR 106.6, 107.4h), and the unit's
 * accessible name says the restriction in the words of the card that made it, and how many units are snow. The "?" note says the same as visible text, and
 * whether the mana stays as this step ends (Upwelling, "until end of turn").
 */
import { manaRestrictionWords, poolAtStepEnd, type GameView, type ManaType, type ManaUnit } from '@openmtg/engine';
import { glyphOf } from '../cards';
import { ManaTypeGlyph } from './ManaSymbols';
import { stateOfView } from './model';
import { useMarkHelp } from './markHelp';

const ORDER: readonly ManaType[] = ['W', 'U', 'B', 'R', 'G', 'C'];

export function ManaPool({ pool, ownerName, view, owner }: { pool: readonly ManaUnit[]; ownerName: string; view?: GameView; owner?: string }) {
  const help = useMarkHelp(pool.length === 0 ? undefined : { manaPool: poolNow(pool, view, owner) });
  if (pool.length === 0) return null;
  const s = view !== undefined ? stateOfView(view) : undefined;
  const groups = ORDER.map((t) => ({ t, units: pool.filter((u) => u.type === t) })).filter((g) => g.units.length > 0);
  return (
    <>
    <div className="mana-pool" role="list" aria-label={`${ownerName}'s mana pool`}>
      {groups.map(({ t, units }) => {
        const special = units.filter((u) => u.restriction || u.snow).length;
        const restrictedCount = units.filter((u) => u.restriction).length;
        const snowCount = units.filter((u) => u.snow).length;
        const words = s === undefined ? [] : [...new Set(units.map((u) => manaRestrictionWords(s, u)).filter((w): w is string => w !== undefined))];
        const restricted = words.length > 0 ? `: ${words.join(' ')}` : '';
        // CR 106.6 (a spending restriction) and CR 107.4h (snow mana pays {S}) are different things, so each is said on its own
        const notes = [...(restrictedCount > 0 ? [`${restrictedCount} with a spending restriction${restricted}`] : []), ...(snowCount > 0 ? [`${snowCount} from a snow source`] : [])];
        return (
          <span key={t} role="listitem" className="pool-unit" aria-label={`${units.length} ${glyphOf(t).name.replace(/^one /, '')}${notes.length > 0 ? `, ${notes.join(', ')}` : ''}`}>
            <ManaTypeGlyph type={t} />
            <span className="count">×{units.length}</span>
            {special > 0 && <span className="pool-note">*</span>}
          </span>
        );
      })}
      <button className="pool-help stat-mark" {...help.mark('manaPool')} aria-label={`What ${ownerName}'s mana pool holds`}>
        ?
      </button>
    </div>
    {help.note}
    </>
  );
}

/** The note's sentence about this pool: each restricted or snow unit in the words of the card that made it, and whether it empties as this step ends. */
function poolNow(pool: readonly ManaUnit[], view: GameView | undefined, owner: string | undefined): string {
  const s = view !== undefined ? stateOfView(view) : undefined;
  const parts: string[] = [];
  for (const t of ORDER) {
    const units = pool.filter((u) => u.type === t);
    const words = s === undefined ? [] : [...new Set(units.map((u) => manaRestrictionWords(s, u)).filter((w): w is string => w !== undefined))];
    const restricted = units.filter((u) => u.restriction).length;
    const snow = units.filter((u) => u.snow).length;
    if (restricted > 0) parts.push(`${restricted} {${t}}: ${words.length > 0 ? words.join(' ') : 'has a spending restriction'}`);
    if (snow > 0) parts.push(`${snow} {${t}} from a snow source (can pay {S})`);
  }
  const stays = s !== undefined && owner !== undefined ? poolAtStepEnd(s, owner, s.turn.step).stays.length : 0;
  const end = stays === 0 ? 'All of it empties when this step ends.' : stays === pool.length ? 'All of it stays when this step ends.' : `${stays} of it stays when this step ends; the rest empties.`;
  return `${parts.length > 0 ? `${parts.join('. ')}. ` : ''}${end}`;
}
