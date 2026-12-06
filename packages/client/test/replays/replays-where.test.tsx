/** The Replays screen's plain line: where games are kept (browser storage or the desktop app's own data), how many, and how to save one for good. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NavProvider } from '../../src/app/nav';
import { ReplaysScreen, whereReplaysAre } from '../../src/replays/ReplaysScreen';
import { testEnv } from './helpers';

describe('where replays are kept', () => {
  it('says browser storage in a browser, the app data in the desktop app, with the number kept', () => {
    expect(whereReplaysAre('browser', 50)).toBe(
      "Your games are kept in this browser's storage on this computer, not as files in a folder. The newest 50 stay, plus every one marked Keep. To save one for good, press Keep, or Export to get a file you can copy or share.",
    );
    expect(whereReplaysAre('desktop', 200)).toContain("inside the FreeMTG app's own data on this computer");
    expect(whereReplaysAre('desktop', 200)).toContain('The newest 200 stay');
  });

  it('shows the line at the top of the screen, as plain text', () => {
    render(
      <NavProvider initial={{ screen: 'replays' }}>
        <ReplaysScreen env={testEnv()} platform="desktop" />
      </NavProvider>,
    );
    const line = screen.getByText(/^Your games are kept inside the FreeMTG app's own data/);
    expect(line.getAttribute('title')).toBeNull();
    expect(line.textContent).toContain('The newest 50 stay');
  });
});
