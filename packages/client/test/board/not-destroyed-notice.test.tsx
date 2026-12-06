/**
 * A destruction that did not happen is shown in the notice above the prompt (game/TriggerOutcomeNotice.tsx), not only in the log: Murder on an
 * indestructible Darksteel Myr (CR 702.12b), on a creature with a shield counter (CR 122.1c), on River Boa that regenerates (CR 701.19a).
 */
import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { compileCard, legalActions, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { TriggerOutcomeNotice, triggerOutcomeLines } from '../../src/game/TriggerOutcomeNotice';
import { act, answer, castAuto, find, passBoth, scenario } from '../../../engine/test/m3/scenario';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as OracleCard).name === name)!) as OracleCard);

function murder(target: string, opts: { counters?: Record<string, number>; regenerate?: boolean } = {}): GameState {
  let s = scenario(['Swamp', 'Forest'], {
    p1: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp'] },
    p2: { battlefield: [{ name: target, ...(opts.counters ? { counters: opts.counters } : {}) }, 'Forest'] },
    defs: [indexCard('Murder'), indexCard(target)],
  });
  const t = find(s, target, 'battlefield', 'p2');
  s = castAuto(s, 'Murder', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: t }] }] });
  if (opts.regenerate) {
    s = act(s, { type: 'pass', player: 'p1' });
    const hit = legalActions(s, 'p2').find((l) => l.kind === 'activate' && l.object === t)!;
    s = act(s, { type: 'activate', player: 'p2', source: t, ability: (hit.action as { ability: string }).ability } as never);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
  }
  for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = passBoth(s);
  return s;
}

describe('a destruction that did not happen, above the prompt', () => {
  it('Murder on Darksteel Myr: it is indestructible, to both players', () => {
    const s = murder('Darksteel Myr');
    for (const p of ['p1', 'p2'] as const) expect(triggerOutcomeLines(viewFor(s, p))).toContain('Murder resolves: Darksteel Myr is indestructible and is not destroyed.');
    render(<TriggerOutcomeNotice view={viewFor(s, 'p1')} />);
    expect(screen.getByRole('status').textContent).toContain('Darksteel Myr is indestructible');
  });
  it('Murder on a Grizzly Bears with a shield counter: the counter is removed instead', () => {
    const s = murder('Grizzly Bears', { counters: { shield: 1 } });
    expect(triggerOutcomeLines(viewFor(s, 'p1'))).toContain('Grizzly Bears is not destroyed: a shield counter is removed from it instead.');
  });
  it('Murder on River Boa that regenerates', () => {
    const s = murder('River Boa', { regenerate: true });
    expect(triggerOutcomeLines(viewFor(s, 'p1')).some((l) => l.includes('River Boa regenerates'))).toBe(true);
  });
  it('Murder that destroys: nothing shown', () => {
    const s = murder('Grizzly Bears');
    expect(triggerOutcomeLines(viewFor(s, 'p1'))).toEqual([]);
  });
});
