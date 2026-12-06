/**
 * Mana symbols as our own lettered circles (docs/design/m8-client.md "Visual design": no Wizards mana symbols; a "2" circle, a green "G" circle).
 * The mana pool uses the card component's glyph (`ManaTypeGlyph`); the cost circles below are drawn only by the board's own `PlaceholderCard`,
 * the default renderer for screens and tests without the card component's picture (the game screen always passes it).
 */
import { formatManaSymbol, type ManaCost, type ManaSymbol, type ManaType } from '@openmtg/engine';
import type { CSSProperties } from 'react';
import { ManaGlyph as CardManaGlyph, glyphOf, manaCostName } from '../cards';

const COLOR_CLASS: Record<ManaType, string> = { W: 'mana-w', U: 'mana-u', B: 'mana-b', R: 'mana-r', G: 'mana-g', C: 'mana-c' };

function symbolClass(s: ManaSymbol): string {
  switch (s.kind) {
    case 'colored': case 'phyrexian': case 'monoHybrid': case 'colorlessHybrid': return COLOR_CLASS[s.color];
    case 'hybrid': case 'hybridPhyrexian': return 'mana-hybrid';
    case 'colorless': return 'mana-c';
    default: return 'mana-generic';
  }
}

/** The symbol's text inside the circle: "2", "G", "W/U", "G/P", "X", "S". */
function symbolText(s: ManaSymbol): string {
  return formatManaSymbol(s).slice(1, -1);
}

/** A two-color hybrid is split between its own two colors (the class alone paints every hybrid white and green); white text with a dark outline reads on both halves. */
function symbolStyle(s: ManaSymbol): CSSProperties | undefined {
  if (s.kind !== 'hybrid' && s.kind !== 'hybridPhyrexian') return undefined;
  const [a, b] = s.colors.map((c) => `var(--mana-${c.toLowerCase()})`);
  return { background: `linear-gradient(135deg, ${a} 0 50%, ${b} 50% 100%)`, color: '#fff', textShadow: '0 0 2px #000, 0 0 1px #000' };
}

export function ManaGlyph({ symbol }: { symbol: ManaSymbol }) {
  const text = symbolText(symbol);
  return (
    <span className={`board-mana-glyph ${symbolClass(symbol)}`} style={symbolStyle(symbol)} title={glyphOf(text).name} aria-hidden="true" data-symbol={text}>
      {text}
    </span>
  );
}

/** A mana cost; the accessible name is the spoken cost ("1 generic mana, one green mana"), `data-cost` the cost text ("{1}{G}"). */
export function ManaCostView({ cost }: { cost: ManaCost | null }) {
  if (!cost || cost.length === 0) return null;
  const text = cost.map(formatManaSymbol).join('');
  return (
    <span className="board-mana-cost" role="img" aria-label={manaCostName(text)} data-cost={text}>
      {cost.map((s, i) => (
        <ManaGlyph key={i} symbol={s} />
      ))}
    </span>
  );
}

/** One unit of mana of a type (pool display), drawn by the card component's mana glyph (one card component everywhere). */
export function ManaTypeGlyph({ type }: { type: ManaType }) {
  return <CardManaGlyph glyph={glyphOf(type)} />;
}
