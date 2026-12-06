// The Home screen's automation panel (screens/HomeProgress.tsx): the single "All cards" hero bar with the measured values from the stats file, and no roadmap.
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NavProvider } from '../src/app/nav';
import { HomeProgress, type CoverageStats } from '../src/screens/HomeProgress';
import { HomeScreen } from '../src/screens/HomeScreen';
import measured from '../src/screens/coverage-stats.json';

const STATS: CoverageStats = {
  measured: '2026-10-18',
  revision: 'abcdef12',
  all: { cards: 1000, full: 640, partial: 200, manual: 160 },
  formats: [
    { key: 'standard', label: 'Standard', cards: 200, full: 187, partial: 10, manual: 3 },
    { key: 'modern', label: 'Modern', cards: 500, full: 360, partial: 100, manual: 40 },
  ],
  standardSets: [
    { code: 'FDN', name: 'Foundations', released: '2024-11-15', cards: 100, full: 100, partial: 0, manual: 0 },
    { code: 'BLB', name: 'Bloomburrow', released: '2024-08-02', cards: 50, full: 40, partial: 8, manual: 2 },
  ],
};

describe('HomeProgress', () => {
  it('shows only the All cards hero bar without the old kicker text, and marks it complete at 100%', () => {
    const { rerender, container } = render(<HomeProgress stats={STATS} />);
    expect(screen.queryByText(/Rules engine progress/i)).toBeNull();
    expect(screen.getByRole('heading', { name: 'Cards automated' })).toBeTruthy();
    const bars = screen.getAllByRole('progressbar');
    expect(bars.map((b) => b.getAttribute('aria-label'))).toEqual(['All cards: cards fully automated']);
    expect(bars[0]!.getAttribute('aria-valuenow')).toBe('64');
    expect(screen.getByText('64.0%')).toBeTruthy();
    expect(screen.getByText(/360 to go/)).toBeTruthy();
    expect(container.querySelector('.hp-bar.is-done')).toBeNull();

    rerender(<HomeProgress stats={{ ...STATS, all: { cards: 1000, full: 1000, partial: 0, manual: 0 } }} />);
    const fullBar = screen.getByRole('progressbar', { name: 'All cards: cards fully automated' });
    expect(fullBar.getAttribute('aria-valuenow')).toBe('100');
    expect(fullBar.getAttribute('aria-valuetext')).toBe('100%, 1,000 of 1,000 cards');
    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.getByText(/complete/)).toBeTruthy();
    expect(container.querySelector('.hp-bar.is-done')).toBeTruthy();
  });

  it('Home shows card automation progress and omits the roadmap panel', () => {
    render(
      <NavProvider>
        <HomeScreen />
      </NavProvider>,
    );
    expect(screen.getByRole('complementary', { name: 'Card automation progress' })).toBeTruthy();
    expect(screen.queryByRole('complementary', { name: 'Roadmap' })).toBeNull();
    expect(screen.queryByText(/Rules engine progress/i)).toBeNull();
  });

  it('reads the checked-in stats file at 100%', () => {
    const stats = measured as CoverageStats;
    expect(stats.formats[0]!.key).toBe('standard');
    expect(stats.all.full).toBe(stats.all.cards);
    expect(stats.all.partial).toBe(0);
    expect(stats.all.manual).toBe(0);
    for (const s of stats.standardSets) expect(s.full + s.partial + s.manual).toBe(s.cards);
    expect(stats.measured >= '2026-11-08').toBe(true);
    render(<HomeProgress />);
    expect(screen.getAllByRole('progressbar').length).toBe(1);
    expect(screen.getByText('100%')).toBeTruthy();
  });
});
