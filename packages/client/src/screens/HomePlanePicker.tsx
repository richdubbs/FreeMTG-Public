/**
 * Compact upper-right Mana plane switcher on the Home screen: lets the player jump between the five color planes (White, Blue, Black, Red, Green)
 * or toggle 15-second auto-cycling. Renders inline geometric SVG crests for each color plane.
 */
import type { CSSProperties, ReactNode } from 'react';
import { TEMPLATES, type TemplateId } from '../profiles/profiles';
import { homePlaneStore, MANA_PLANE_IDS, PLANE_INFO, useHomePlane, type HomePlaneStore, type ManaPlaneId } from './planes/types';

const CRESTS: Readonly<Record<ManaPlaneId, ReactNode>> = {
  // Radiant 8-point sun compass diamond
  W: (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="hpl-icon">
      <circle cx="12" cy="12" r="3.4" fill="currentColor" />
      <path
        d="M12 2.2 13.7 7.1 12 8.2 10.3 7.1ZM12 21.8 13.7 16.9 12 15.8 10.3 16.9ZM2.2 12 7.1 10.3 8.2 12 7.1 13.7ZM21.8 12 16.9 10.3 15.8 12 16.9 13.7Z"
        fill="currentColor"
      />
      <path
        d="M5.1 5.1 8.5 7.4 7.4 8.5ZM18.9 5.1 16.6 8.5 15.5 7.4ZM5.1 18.9 7.4 15.5 8.5 16.6ZM18.9 18.9 15.5 16.6 16.6 15.5Z"
        fill="currentColor"
      />
    </svg>
  ),
  // Faceted drop-prism with inner wave arcs
  U: (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="hpl-icon">
      <path d="M12 2.5 18.5 12.2A6.5 6.5 0 1 1 5.5 12.2Z" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M8.1 14.3c1.3-1.4 2.6-1.4 3.9 0 1.3 1.4 2.6 1.4 3.9 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12" cy="9.5" r="1.4" fill="currentColor" />
    </svg>
  ),
  // Eclipsed crescent crown above an inverted spire
  B: (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="hpl-icon">
      <path d="M12 3a6.2 6.2 0 1 0 5.6 8.9 4.7 4.7 0 1 1-5.6-6.2A6.2 6.2 0 0 0 12 3Z" fill="currentColor" />
      <path d="M12 13.5 16 17 12 21.5 8 17Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  ),
  // Twin jagged volcanic peaks with a rising spark diamond
  R: (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="hpl-icon">
      <path d="M3 19.5 8.8 8.2 12.4 14.5 15.8 6.5 21 19.5Z" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M11.6 3.1 13 5.2 11.6 7.3 10.2 5.2Z" fill="currentColor" />
    </svg>
  ),
  // Ancient arched canopy crown over trilithon roots
  G: (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="hpl-icon">
      <path d="M5 13.5a7 7 0 0 1 14 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 4.2 15.2 8.2 12 10.8 8.8 8.2Z" fill="currentColor" />
      <path d="M8.5 13.5v6.5M15.5 13.5v6.5M6.5 16.5h11" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  ),
};

export interface HomePlanePickerProps {
  activeTemplate: TemplateId;
  store?: HomePlaneStore;
}

export function HomePlanePicker({ activeTemplate, store = homePlaneStore() }: HomePlanePickerProps) {
  const state = useHomePlane(store);
  const showingPlanes = activeTemplate === 'sanctum' || state.overrideTemplate;

  return (
    <aside className="home-planes hud-panel" aria-label="Mana plane">
      <header className="hpl-head">
        <h2 className="hpl-title neon-title">Mana plane</h2>
        <button type="button" className="hpl-cycle" aria-pressed={state.cycle} onClick={() => store.setCycle(!state.cycle)}>
          Cycle
        </button>
      </header>
      <div className="hpl-row" role="group" aria-label="Color planes">
        {MANA_PLANE_IDS.map((id) => {
          const item = PLANE_INFO[id];
          const active = showingPlanes && state.plane === id;
          const vars = { '--hpl-color': item.swatch, '--hpl-glow': item.glow } as CSSProperties;
          return (
            <button
              key={id}
              type="button"
              className={active ? 'hpl-chip is-active' : 'hpl-chip'}
              style={vars}
              aria-pressed={active}
              aria-label={`${item.colorName}: ${item.title}`}
              title={`${item.colorName} — ${item.title}`}
              onClick={() => store.selectPlane(id)}
            >
              {CRESTS[id]}
            </button>
          );
        })}
      </div>
      {activeTemplate !== 'sanctum' && state.overrideTemplate && (
        <button type="button" className="hpl-back" onClick={() => store.resetToTheme()}>
          Use {TEMPLATES[activeTemplate].name} scene
        </button>
      )}
    </aside>
  );
}
