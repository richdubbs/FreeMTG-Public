/**
 * The computer sacrificing a creature in response to the opponent's removal that would take it anyway (CR 701.21a), so the removal has no legal target
 * (CR 608.2b):
 *  - a removal whose target words are the caster's ("destroy target creature an opponent controls": Ravenous Chupacabra's trigger);
 *  - an Aura spell that shrinks its creature to death ("Enchanted creature gets -2/-2.": Dead Weight; CR 704.5f);
 *  - and kept when the spell would not take it (Pacifism, -2/-2 on a 3/3).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type GameState } from '@openmtg/engine';
import { castAuto, pass, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const onField = (s: GameState, name: string): string | undefined => s.zones.battlefield.find((id) => s.objects[id]!.defId === name);
const DEFS = ['Viscera Seer', 'Ravenous Chupacabra', 'Dead Weight', 'Hill Giant', 'Disfigure'].map(indexCard);

/** p1 casts `spell` (aimed at `victim` when it or its trigger asks) and only passes; p2, the computer, makes every other decision. */
function play(spell: string, lands: string[], victim: string): { s: GameState; v: string } {
  let s = scenario(['Plains', 'Swamp', 'Grizzly Bears', 'Pacifism'], { defs: DEFS, p1: { hand: [spell], battlefield: lands }, p2: { battlefield: ['Viscera Seer', victim], library: Array(5).fill('Plains') } });
  const v = onField(s, victim)!;
  const aim = { kind: 'chooseTargets', targets: [{ kind: 'object', id: v }] } as never;
  s = castAuto(s, spell, spell === 'Ravenous Chupacabra' ? {} : { answers: [aim] });
  for (let n = 0; n < 200 && !s.result; n++) {
    const d = s.pending!;
    let a: Action;
    if (d.player === 'p1' && d.kind === 'chooseTargets') a = { type: 'answer', player: 'p1', decisionId: d.id, answer: aim } as Action;
    else if (d.player === 'p1' && d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; } else { const view = viewFor(s, d.player); a = chooseAction(view, view.pending!, 'k'); }
    const r = applyAction(s, a);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return { s, v };
}
const sacrificed = (s: GameState, name: string): boolean => s.log.some((l) => l.text === `Bob sacrifices ${name} (cost of Viscera Seer's ability).`);

describe('sacrificed in response to removal that takes it anyway', () => {
  it("Ravenous Chupacabra's trigger (\"target creature an opponent controls\"): the Bears go to the Seer and the trigger does nothing", () => {
    const { s } = play('Ravenous Chupacabra', ['Swamp', 'Swamp', 'Swamp', 'Swamp'], 'Grizzly Bears');
    expect(sacrificed(s, 'Grizzly Bears')).toBe(true);
    expect(s.log.some((l) => /^The ability of Ravenous Chupacabra fizzles: all of its targets are illegal: Grizzly Bears left the battlefield\.$/.test(l.text))).toBe(true);
  });
  it('Dead Weight (-2/-2 Aura) on the Bears: sacrificed first, Dead Weight has no target', () => {
    const { s } = play('Dead Weight', ['Swamp'], 'Grizzly Bears');
    expect(sacrificed(s, 'Grizzly Bears')).toBe(true);
    expect(s.log.some((l) => /^Dead Weight fizzles: all of its targets are illegal: Grizzly Bears left the battlefield\.$/.test(l.text))).toBe(true);
  });
});

describe('kept when the spell would not take it', () => {
  it('Pacifism on the Bears', () => {
    const { s, v } = play('Pacifism', ['Plains', 'Plains'], 'Grizzly Bears');
    expect(s.objects[v]?.zone).toBe('battlefield');
  });
  it('Disfigure on Hill Giant (3/3)', () => {
    const { s, v } = play('Disfigure', ['Swamp'], 'Hill Giant');
    expect(s.objects[v]?.zone).toBe('battlefield');
  });
});
