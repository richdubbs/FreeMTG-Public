/**
 * Screen reader, part 2: the question is said without its rule numbers, "Fully automated" is not read on every card, mana symbols are said by name in the
 * question and on the mana-source buttons, and what is still to pay after choosing a source and each block as it is made are announced.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { CardDef } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { MarkerStrip, automationMarkers } from '../../src/board/Markers';
import { playGame } from '../board/fixtures';
import { Rules } from '../../src/prompts/Chips';
import { Spoken, spokenSymbols } from '../../src/prompts/spoken';
import { act, click, clickEl, declareAttackers, find, renderPrompt, scenario, toDeclareAttackers, toDeclareBlockers } from '../prompts/harness';

describe('rule numbers and the automation badge are not read aloud', () => {
  it('the rule cites of a question are omitted from display', () => {
    const { container } = render(
      <p>
        Choose targets. <Rules rules={['CR 601.2c', 'CR 115.1']} />
      </p>,
    );
    expect(container.querySelector('.prompt-rules')).toBeNull();
    expect(container.textContent?.trim()).toBe('Choose targets.');
  });

  it('a fully automated card emits no automation marker; a partly automated card still says so', () => {
    const full = automationMarkers({ automation: { level: 'full' } } as unknown as CardDef);
    expect(full).toEqual([]);
    const { container, unmount } = render(<MarkerStrip markers={full} />);
    expect(container.querySelector('.marker-strip')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Status' })).toBeNull();
    unmount();
    const partial = automationMarkers({ automation: { level: 'partial' } } as unknown as CardDef);
    render(<MarkerStrip markers={[...full, ...partial]} />);
    const list = screen.getByRole('list', { name: 'Status' });
    expect([...list.querySelectorAll('li:not([aria-hidden])')].map((li) => li.textContent?.replace(/^⚠/, ''))).toEqual(['Partial: may not function']);
  });
});

describe('mana symbols are said by name', () => {
  it('spokenSymbols', () => {
    expect(spokenSymbols('Pay {1}{W} for Pacifism.')).toBe('Pay 1 generic mana, one white mana for Pacifism.');
    expect(spokenSymbols('Plains: {T}: Add {W}.')).toBe('Plains: tap: Add one white mana.');
    expect(spokenSymbols('No symbols here.')).toBe('No symbols here.');
  });

  it('Spoken shows the text as written and gives the spoken form to screen readers', () => {
    const { container } = render(
      <p>
        <Spoken text="Pay {G} for Grizzly Bears." />
      </p>,
    );
    expect(container.querySelector('[aria-hidden="true"]')?.textContent).toBe('Pay {G} for Grizzly Bears.');
    expect(container.querySelector('.sr-only')?.textContent).toBe('Pay one green mana for Grizzly Bears.');
  });

  it('paying by hand: the question and the sources are spoken without braces, and what is still owed is a live status', async () => {
    const s0 = scenario(['Grizzly Bears', 'Forest', 'Mountain'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Mountain', 'Plains'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Grizzly Bears', 'hand') });
    renderPrompt(s);
    expect(document.querySelector('.prompt-text .sr-only')?.textContent).toMatch(/^Pay 1 generic mana, one green mana for Grizzly Bears/);
    await click('Pay by hand');
    expect(screen.getByRole('button', { name: 'Forest: tap: Add one green mana.' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mountain: tap: Add one red mana.' })).toBeTruthy();
    expect(document.querySelector('.prompt-still-owed')?.getAttribute('role')).toBe('status');
  });
});

describe('blocks are announced', () => {
  it('the next step after a blocker is pressed, and each block as it is made, are in live regions', async () => {
    let s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const attacker = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    const blocker = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[attacker]]));
    renderPrompt(s);
    const step = document.querySelector('.prompt-bar .prompt-detail')!;
    expect(step.getAttribute('aria-live')).toBe('polite');
    await click(`Board ${blocker}`);
    expect(step.textContent).toMatch(/^Now click the attacker Grizzly Bears blocks/);
    await click(`Board ${attacker}`);
    const list = screen.getByRole('list', { name: 'Blocks' });
    expect(list.parentElement?.getAttribute('aria-live')).toBe('polite');
    expect(list.textContent).toMatch(/Grizzly Bears blocks Grizzly Bears/);
  });
});

describe('ordering triggers is announced', () => {
  it('CR 603.3b: moving a trigger says its new place', async () => {
    let s = scenario(['Soul Warden', 'Elvish Visionary', 'Forest'], { p1: { hand: ['Elvish Visionary'], battlefield: ['Soul Warden', 'Forest', 'Forest'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Elvish Visionary', 'hand') });
    while (s.pending?.kind === 'payCost') s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } });
    s = act(act(s, { type: 'pass', player: 'p1' }), { type: 'pass', player: 'p2' });
    expect(s.pending?.kind).toBe('order');
    renderPrompt(s);
    const said = screen.getByTestId('order-said');
    expect(said.getAttribute('aria-live')).toBe('polite');
    expect(said.textContent).toBe('');
    const first = screen.getAllByRole('button', { name: /^Move down: / })[0]!;
    const name = first.getAttribute('aria-label')!.replace(/^Move down: /, '');
    await clickEl(first);
    expect(said.textContent).toBe(`${name}: now 2 of 2.`);
  });
});

describe('the log panel', () => {
  it('each line starts with "Turn N:" for a screen reader (the "T3" tag is hidden), said once on the line that starts a turn; symbols are said by name', () => {
    const game = playGame(4);
    const view = game.captured[game.captured.length - 1]!.view;
    const { container } = render(<GameBoard view={view} />);
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    const entries = [...container.querySelectorAll('.log-entry')];
    expect(entries.length).toBeGreaterThan(0);
    for (const li of entries) {
      expect(li.querySelector('.log-turn')?.getAttribute('aria-hidden')).toBe('true');
      const spoken = li.querySelector(':scope > .sr-only')?.textContent ?? '';
      const text = li.querySelector('.log-text')?.textContent ?? '';
      if (/^Turn \d+: /.test(text.replace(/\{[^}]*\}/g, ''))) expect(spoken).toBe('');
      else expect(spoken).toMatch(/^Turn \d+: $/);
    }
    const tap = entries.find((li) => /taps .+ for \{/.test(li.querySelector('.log-text [aria-hidden="true"]')?.textContent ?? ''));
    if (tap) expect(tap.querySelector('.log-text .sr-only')?.textContent).not.toMatch(/[{}]/);
  });
});
