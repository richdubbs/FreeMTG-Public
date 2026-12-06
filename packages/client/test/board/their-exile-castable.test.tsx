/**
 * Another player's exile pile says how many of its cards that player may still cast from there (board/ZoneViewer.tsx), and the card's line in the pile says
 * who may cast it (cards/objectStatus.ts#exileStatusLines): plotted (CR 702.170d: its owner), on an adventure (CR 716.3d: the player who cast the Adventure),
 * foretold face down (CR 702.143e: only that it is foretold, no name or cost).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { legalActions, viewFor } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { ALICE, BOB, editable, playGame } from './fixtures';
import { act, answer, drive, find, lands, pass, scenario } from '../../../engine/test/m6/face-down/support';
import { advanceTo, castAuto, scenario as m3scenario } from '../../../engine/test/m3/scenario';
import type { GameState } from '@openmtg/engine';

afterEach(() => {
  document.body.innerHTML = '';
});

const game = playGame(6);

/** Alice's view with one of Bob's permanents moved into Bob's exile, remembering `chosen`; the pile button's name and the open pile's text. */
function bobsExile(chosen: Record<string, unknown> | undefined): { button: string; text: string } {
  const c = game.captured.filter((x) => x.view.viewer === ALICE && x.view.zones.battlefield.some((id) => x.view.objects[id]!.controller === BOB && x.view.objects[id]!.kind === 'card')).pop()!;
  const v = editable(c.view);
  const id = v.zones.battlefield.find((x) => v.objects[x]!.controller === BOB && v.objects[x]!.kind === 'card')!;
  v.zones.battlefield = v.zones.battlefield.filter((x) => x !== id);
  v.zones.exile = [...v.zones.exile, id];
  v.objects[id] = { ...v.objects[id]!, zone: 'exile', ...(chosen ? { chosen } : {}) } as typeof v.objects[string];
  render(<GameBoard view={v} />);
  const b = screen.getAllByRole('button', { name: /^Bob's exile/ })[0]!;
  const button = b.getAttribute('aria-label')!;
  fireEvent.click(b);
  return { button, text: screen.getByRole('dialog').textContent ?? '' };
}

describe("another player's exiled cards it may still cast", () => {
  it('plotted: the pile counts it, and the line says its owner may cast it (not "cast it")', () => {
    const { button, text } = bobsExile({ plotted: 99 });
    expect(button).toBe("Bob's exile: 1 card, 1 Bob may cast");
    expect(text).toContain('Plotted: its owner may cast it free, as a sorcery, on a later turn');
  });
  it('on an adventure: names the player who may cast the creature', () => {
    const { button, text } = bobsExile({ onAdventure: true, adventurer: BOB });
    expect(button).toBe("Bob's exile: 1 card, 1 Bob may cast");
    expect(text).toContain('On an adventure: Bob may cast the creature');
  });
  it("on an adventure cast by the viewer: the viewer may cast it, not the pile's owner", () => {
    const { button, text } = bobsExile({ onAdventure: true, adventurer: ALICE });
    expect(button).toBe("Bob's exile: 1 card, 1 you may cast");
    expect(text).toContain('On an adventure: you may cast the creature');
  });
  it('a plain exiled card is not counted', () => {
    expect(bobsExile(undefined).button).toBe("Bob's exile: 1 card");
  });
  it('a foretold card face down is counted without showing what it is', () => {
    const s0 = scenario(['Cosmos Charger', 'Island'], { p1: { hand: ['Cosmos Charger'], battlefield: lands('Island', 2) } });
    const s = drive(act(s0, legalActions(s0, 'p1').find((x) => /^Foretell/.test(x.label))!.action));
    render(<GameBoard view={viewFor(s, 'p2')} />);
    const b = screen.getByRole('button', { name: /^Alice's exile/ });
    expect(b.getAttribute('aria-label')).toBe("Alice's exile: 1 card, 1 Alice may cast");
    expect(b.textContent).not.toContain('Cosmos Charger');
  });
  it("an Adventure the viewer cast, its creature in Bob's exile: counted for the viewer, not as Bob's", () => {
    expect(bobsExile({ onAdventure: true, adventurer: ALICE }).button).toBe("Bob's exile: 1 card, 1 you may cast");
  });
  it("Praetor's Grasp: the card exiled face down from Bob's library is counted for Alice, who may cast it, on both players' screens (CR 611.2a)", () => {
    const s0 = scenario(["Praetor's Grasp", 'Grizzly Bears', 'Swamp'], { p1: { hand: ["Praetor's Grasp"], battlefield: lands('Swamp', 3) }, p2: { library: ['Grizzly Bears'] } });
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, "Praetor's Grasp", 'hand') }), [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }]);
    for (let i = 0; i < 4 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    const bear = s.zones.library.p2!.find((id) => s.objects[id]!.defId === 'Grizzly Bears')!;
    if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [bear] });
    expect(s.zones.exile.length).toBe(1);
    expect(viewFor(s, 'p2').log.map((e) => e.text).join('\n')).not.toContain('Grizzly Bears'); // CR 406.3: exiled face down, Bob doesn't learn which card
    render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.getAllByRole('button', { name: /^Bob's exile/ })[0]!.getAttribute('aria-label')).toBe("Bob's exile: 1 card, 1 you may cast");
    document.body.innerHTML = '';
    render(<GameBoard view={viewFor(s, 'p2')} />);
    const own = screen.getAllByRole('button', { name: /^Bob's exile/ })[0]!;
    expect(own.getAttribute('aria-label')).toBe("Bob's exile: 1 card, 1 Alice may cast");
    expect(own.textContent).not.toContain('Grizzly Bears');
  });
});
