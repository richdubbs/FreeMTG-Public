/** CR 725.1b: ending the turn exiles every object on the stack; the log names them (the stack is public, CR 405.1). */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type OracleCard } from '../../src/index';
import { act, answer, castAuto, find, legal, scenario } from '../m3/scenario';

const SUNDIAL: CardDef = compileCard({
  name: 'Test Sundial', layout: 'normal', type_line: 'Artifact', oracle_text: '{1}, {T}: End the turn. Activate only during your turn.', mana_cost: '{2}', colors: [],
} as OracleCard as never);

describe('end the turn with a spell on the stack (Sundial of the Infinite)', () => {
  it('the exiled spell is named in the log', () => {
    let s = scenario(['Think Twice', 'Island'], { defs: [SUNDIAL],
      p1: { hand: ['Think Twice'], battlefield: ['Test Sundial', 'Island', 'Island', 'Island', 'Island'] },
    });
    s = castAuto(s, 'Think Twice');
    expect(s.zones.stack.length).toBe(1);
    const sundial = find(s, 'Test Sundial', 'battlefield', 'p1');
    const ability = legal(s, 'p1').find((a) => a.kind === 'activate' && (a.action as { source?: string }).source === sundial);
    expect(ability).toBeDefined();
    const n0 = s.log.length;
    s = act(s, ability!.action);
    while (s.pending && s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = act(s, { type: 'pass', player: s.pending && 'player' in s.pending ? (s.pending as { player: 'p1' | 'p2' }).player : 'p1' } as never);
    expect(find(s, 'Think Twice', 'exile', 'p1')).toBeDefined();
    const lines = s.log.slice(n0).map((l) => l.text);
    expect(lines).toContain('Exiled from the stack as the turn ends: Think Twice.');
  }, 60000);
});
