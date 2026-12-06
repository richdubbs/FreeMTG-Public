/**
 * Searching a large library with Scryfall pictures on (the cards apart, on many rows): the rows can be taller than the stage. They start at the top of the
 * stage's body and scroll inside it, so the top row does not slide under the title and the last rows are not cut off under OK / Clear.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(path.resolve(__dirname, '..', '..', 'src', 'prompts', 'prompts.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (selector: string): string | null => {
  const at = css.indexOf(`${selector} {`);
  return at < 0 ? null : css.slice(at, css.indexOf('}', at));
};

describe('a library search with many cards apart', () => {
  it('the stage body scrolls and keeps the first row at its top when the rows overflow', () => {
    const body = rule('.prompt-stage-body:has(> .prompt-search.is-apart)');
    expect(body).not.toBeNull();
    expect(body).toMatch(/overflow-y:\s*auto/);
    expect(body).toMatch(/align-items:\s*safe center/);
    const rows = rule('.prompt-stage-body > .prompt-search.is-apart');
    expect(rows).toMatch(/align-content:\s*safe center/);
  });
});
