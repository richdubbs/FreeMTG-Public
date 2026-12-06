/**
 * The storm count on the stack (CR 702.40a) is every spell cast this turn by every player. A trigger that counts fewer spells, such as Thousand-Year Storm
 * ("each other instant and sorcery spell you've cast before it this turn") or Aetherflux Reservoir ("each spell you've cast before it this turn"), shows no
 * storm count: the number of all spells would be wrong for it.
 */
import { render, screen } from '@testing-library/react';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard, stackItems } from '../../src/board';
import { act, answer, find, pass, scenario } from '../prompts/harness';
import { pointAtStack } from './stack-zoom';

function card(name: string, type: string, text: string): ReturnType<typeof compileCard> {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as unknown as OracleCard);
}
const GRAPESHOT = card('Grapeshot', 'Sorcery', 'Grapeshot deals 1 damage to any target.\nStorm');
const GAIN = card('Test Gain', 'Instant', 'You gain 1 life.');
const BEAR = card('Test Bear', 'Creature — Bear', '');
BEAR.faces[0]!.power = '2'; BEAR.faces[0]!.toughness = '2';

function cast(s: GameState, name: string): GameState {
  let t = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  if (t.pending?.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
  while (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
  return t;
}
/** With `permanent` on Alice's battlefield, she casts a creature and an instant (both resolve), then `last`. Each trigger of that cast is put on the stack. */
function castThird(permanent: string, last: string): GameState {
  let s: GameState = scenario(['Thousand-Year Storm', 'Aetherflux Reservoir'], { p1: { hand: ['Test Bear', 'Test Gain', last], battlefield: [permanent] }, defs: [GRAPESHOT, GAIN, BEAR] } as never);
  for (const n of ['Test Bear', 'Test Gain']) { s = cast(s, n); for (let i = 0; i < 12 && s.zones.stack.length > 0; i++) s = s.pending?.kind === 'priority' ? pass(s) : answer(s, { kind: 'order', ids: (s.pending as { items: { id: string }[] }).items.map((x) => x.id) } as never); }
  s = cast(s, last);
  for (let i = 0; i < 4 && s.pending?.kind !== 'priority'; i++) s = answer(s, { kind: 'order', ids: (s.pending as { items: { id: string }[] }).items.map((x) => x.id) } as never);
  return s;
}
const triggerOf = (s: GameState, source: string) => stackItems(viewFor(s, 'p1')).find((i) => i.kind === 'triggered' && i.name === source);

describe('the storm count is only for storm', () => {
  it("Thousand-Year Storm's trigger shows no storm count (two spells were cast before, only one an instant or sorcery)", () => {
    const s = castThird('Thousand-Year Storm', 'Grapeshot');
    const tys = triggerOf(s, 'Thousand-Year Storm');
    expect(tys).toBeDefined();
    expect(tys!.stormCount).toBeUndefined();
    // Grapeshot's own storm trigger still counts both spells before it
    expect(triggerOf(s, 'Grapeshot')!.stormCount).toBe(2);
    render(<GameBoard view={viewFor(s, 'p1')} />);
    pointAtStack();
    expect(screen.getAllByText('Storm count: 2 (2 copies)').length).toBeGreaterThan(0);
  });
  it("Aetherflux Reservoir's trigger (life, not copies) shows no storm count", () => {
    const s = castThird('Aetherflux Reservoir', 'Test Gain');
    const r = triggerOf(s, 'Aetherflux Reservoir');
    expect(r).toBeDefined();
    expect(r!.stormCount).toBeUndefined();
  });
});
