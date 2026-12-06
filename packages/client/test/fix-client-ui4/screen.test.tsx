/**
 * Game screen labels: what a permanent chose as it entered is shown on it (CR 614.12a, 607.2d), an attack target says whose planeswalker it is (CR 508.1b),
 * a copy of an ability is labelled as an ability (CR 707.10), a permanent controlled by another than its owner says whose it is (CR 108.3), and a payment
 * under "can't pay life" offers no life (CR 119.4, 119.8).
 */
import { act as reactAct, fireEvent, render, screen } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { statusLines } from '../../src/cards/objectStatus';
import { GameBoard } from '../../src/board/GameBoard';
import { stackItems } from '../../src/board/model';
import { distinctLabels } from '../../src/prompts/names';
import { act, answer, castAuto, click, find, passBoth, renderPrompt, scenario, toDeclareAttackers, tweak } from '../prompts/harness';
import { legal } from '../../../engine/test/m3/scenario';
import { mpScenario } from '../../../engine/test/m12/rules/helpers';
import { inStack } from '../board/stack-zoom';

const oracle = (o: Record<string, unknown>): CardDef => compileCard({ colors: [], ...o } as unknown as OracleCard);
const RESONATOR = oracle({
  name: 'Strionic Resonator', layout: 'normal', mana_cost: '{2}', type_line: 'Artifact', cmc: 2,
  oracle_text: '{2}, {T}: Copy target triggered ability you control. You may choose new targets for the copy. (A triggered ability uses the words "when," "whenever," or "at.")',
});

describe('CR 614.12a, 607.2d: what Pithing Needle named is on the permanent', () => {
  it('both players see "Named: Jace Beleren"', () => {
    let s = scenario(['Pithing Needle', 'Plains', 'Jace Beleren'], { p1: { battlefield: ['Plains'], hand: ['Pithing Needle'] } });
    s = passBoth(castAuto(s, 'Pithing Needle'));
    for (let i = 0; i < 4 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending as unknown as { kind: string };
      if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: 'Jace Beleren' });
      else throw new Error(`unexpected ${d.kind}`);
    }
    const id = find(s, 'Pithing Needle', 'battlefield');
    for (const p of ['p1', 'p2'] as const) {
      const v = viewFor(s, p);
      expect(statusLines(v, v.objects[id]!).map((l) => l.text), p).toContain('Named: Jace Beleren');
    }
  });
});

describe('CR 508.1b: the attack target list says whose planeswalker', () => {
  it('two opponents with Jace Beleren: each option names its controller', async () => {
    let s = mpScenario({
      cards: ['Grizzly Bears', 'Jace Beleren'],
      zones: { p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 3 } }] }, p3: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 3 } }] } },
    } as never);
    s = toDeclareAttackers(s);
    renderPrompt(s);
    await click(/^Grizzly Bears/);
    const select = screen.getByLabelText('Grizzly Bears attacks') as HTMLSelectElement;
    const texts = [...select.options].map((o) => o.text);
    const names = s.players.map((p) => p.name);
    expect(texts).toContain(`Jace Beleren (${names[1]}'s)`);
    expect(texts).toContain(`Jace Beleren (${names[2]}'s)`);
  });
});

describe('CR 707.10: a copy of a triggered ability on the stack', () => {
  it('is labelled "Copy of a triggered ability", not "Copy of a spell"', () => {
    let s = scenario(['Flametongue Kavu', 'Mountain', 'Grizzly Bears'], {
      defs: [RESONATOR], p1: { battlefield: ['Strionic Resonator', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], hand: ['Flametongue Kavu'] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] },
    });
    s = passBoth(castAuto(s, 'Flametongue Kavu'));
    const bears = s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Grizzly Bears');
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears[0]! }] });
    const trigger = s.zones.stack[s.zones.stack.length - 1]!;
    s = act(s, legal(s, 'p1').find((a) => /^Strionic Resonator/.test(a.label))!.action);
    for (let i = 0; i < 8 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending as unknown as { kind: string };
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: trigger }] });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected ${d.kind}`);
    }
    s = passBoth(s);
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending as unknown as { kind: string };
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears[1]! }] });
      else throw new Error(`unexpected ${d.kind}`);
    }
    const v = viewFor(s, 'p1');
    const copy = stackItems(v).find((it) => it.isCopy)!;
    expect(copy.kind).toBe('triggered');
    const { container } = render(<GameBoard view={v} cardsMayOverlap />);
    const kinds = inStack('.stack-kind', container).map((e) => e.textContent);
    expect(kinds).toContain('Copy of a triggered ability');
    expect(kinds).not.toContain('Copy of a spell');
  });
});

describe('CR 108.3: a land controlled by another than its owner says whose it is', () => {
  it('a stolen Island reads "Island (owned by Bob)", the own Island "Island"', () => {
    const s0 = scenario(['Island'], { p1: { battlefield: ['Island'] }, p2: { battlefield: ['Island'] } });
    const theirs = find(s0, 'Island', 'battlefield', 'p2');
    const mine = find(s0, 'Island', 'battlefield', 'p1');
    const s = tweak(s0, (t) => { t.objects[theirs]!.controller = 'p1'; });
    const labels = distinctLabels(viewFor(s, 'p1'), [mine, theirs]);
    expect(labels[mine]).toBe('Island');
    expect(labels[theirs]).toBe(`Island (owned by ${s.players[1]!.name})`);
  });
});

describe('CR 119.4, 119.8: no life is offered for a Phyrexian symbol under Platinum Emperion', () => {
  it('the payment by hand has no "with 2 life" box and says why', async () => {
    let s = scenario(['Platinum Emperion', 'Gitaxian Probe', 'Island'], { p1: { battlefield: ['Platinum Emperion', 'Island'], hand: ['Gitaxian Probe'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Gitaxian Probe', 'hand') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    expect(s.pending?.kind).toBe('payCost');
    renderPrompt(s as GameState);
    await click('Pay by hand');
    expect(screen.queryByText(/with 2 life/)).toBeNull();
    expect(screen.getByText(/can't pay 2 life now/)).toBeTruthy();
    void reactAct; void fireEvent;
  });
});
