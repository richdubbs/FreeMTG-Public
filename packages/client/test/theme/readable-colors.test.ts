/**
 * Readable labels across the looks: the LCARS darker menu blocks pick an ink that reads on them in every preset, the LCARS log count takes its
 * button's ink, and disabled buttons in the prompt and game bar are not faded twice in Neon Grid and Reality Fracture.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LCARS_SOFT_SHARE, TEMPLATES, inkOn, lookVars, shadeHex, templateLook } from '../../src/profiles/profiles';
import { contrastRatio } from '../../src/theme/theme';

const css = (file: string) => readFileSync(path.join(__dirname, '../../src/theme', file), 'utf8');

describe('LCARS darker blocks with labels', () => {
  it('shadeHex matches color-mix with black', () => {
    expect(shadeHex('#ff9c00', 0.8)).toBe('#cc7d00');
    expect(shadeHex('#000000', 0.8)).toBe('#000000');
  });

  it('every preset gives the soft frame and panel blocks an ink of at least 4.5:1', () => {
    for (const preset of TEMPLATES.lcars.presets) {
      const look = { ...templateLook('lcars'), colors: preset.colors };
      const vars = lookVars(look);
      for (const slot of ['frame', 'panel'] as const) {
        const face = shadeHex(preset.colors[slot]!, LCARS_SOFT_SHARE);
        const ink = vars[`--lc-${slot}-soft-ink`]!;
        expect(ink).toBe(inkOn(face));
        expect(contrastRatio(face, ink), `${preset.name} ${slot}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('the stylesheet mixes the soft blocks with the same share and uses them for the labelled blocks', () => {
    const sheet = css('lcars.css');
    const pct = `${Math.round(LCARS_SOFT_SHARE * 100)}%`;
    expect(sheet).toContain(`--lc-frame-soft: color-mix(in srgb, var(--lc-frame) ${pct}, #000);`);
    expect(sheet).toContain(`--lc-panel-soft: color-mix(in srgb, var(--lc-panel) ${pct}, #000);`);
    expect(sheet).not.toMatch(/\.app-nav-tab:nth-child\(5n \+ [35]\) \{\s*--lc-face: var\(--lc-(frame|panel)-dim\)/);
    expect(sheet).not.toMatch(/\.home-secondary > :nth-child\(3\) \{\s*--lc-face: var\(--lc-frame-dim\)/);
  });

  it('the log count is its own rule (never part of the pressed-button selector list)', () => {
    expect(css('lcars.css')).toMatch(/\n:root\[data-ui='lcars'\] \.log-count \{\s*color: inherit;\s*\}/);
  });
});

describe('disabled buttons stay readable', () => {
  it('Neon Grid and Reality Fracture lift the extra fade in the prompt and game bar', () => {
    for (const [file, ui] of [['neon-grid.css', 'grid'], ['fracture.css', 'fracture']] as const) {
      expect(css(file)).toContain(`:root[data-ui='${ui}'] :is(.prompt-bar, .prompt-actions, .game-bar-actions) button:disabled {\n  opacity: 1;\n}`);
    }
  });

  it('the Neon Grid disabled label reads at 4.5:1 on the disabled face', () => {
    const m = css('styles.css').match(/button:disabled,\n\.button\[aria-disabled='true'\] \{[^}]*--btn-text: rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/);
    expect(m).not.toBeNull();
    const [r, g, b, a] = m!.slice(1).map(Number) as [number, number, number, number];
    const face = [0x17, 0x26, 0x40];
    const hex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
    const text = [r, g, b].map((v, i) => v * a + face[i]! * (1 - a));
    expect(contrastRatio(hex(text), hex(face))).toBeGreaterThanOrEqual(4.5);
  });
});
