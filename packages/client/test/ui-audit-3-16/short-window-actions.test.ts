/**
 * A short landscape window with the rail beside the table (1280x720, 1024x768, 800x700): the action plate stays inside the window with its main button
 * in sight, and the pile on the table stands clear of the action column and the hand (jsdom does no layout: the rules are checked on the stylesheet; the
 * layout itself was measured in Chromium at 800x600, 800x700, 1024x768, 1280x720, 1366x768 and 1920x1080).
 */
import { describe, expect, it } from 'vitest';
import { cssRules } from '../board/css';

const SHORT = '(min-width: 701px) and (orientation: landscape) and (max-height: 900px)';
const rule = (selector: string) => cssRules().find((r) => r.media?.includes(SHORT) && r.selectors.includes(selector))?.decls;

describe('the table in a short landscape window', () => {
  it('the action plate scrolls in its own box, never taller than half the table, its main button pinned at the bottom', () => {
    expect(rule('.table-actions')).toMatchObject({ 'max-height': '50cqh', 'overflow-y': 'auto' });
    expect(rule('.table-actions .button-primary')).toMatchObject({ position: 'sticky', bottom: '0' });
  });

  it('the pile on the table is smaller and stands left of the action column', () => {
    const pile = rule('.table-stack');
    expect(pile?.['--ts-cw']).toContain('16cqw');
    expect(pile?.right).toContain('24%');
  });

  it('the hand stays at the bottom edge when a tall plate makes its row taller', () => {
    expect(rule('.side-bottom .hand-own')).toMatchObject({ 'align-self': 'end' });
  });
});
