/**
 * What an "As ~ enters, choose ..." permanent shows on the board (CR 614.12a, 607.2d, 608.2d): the number Haktos the Unscarred got at random says it was
 * random; a secret choice (Guardian Archon) tells its chooser that it is secret and tells the other players only that a choice was made in secret, until it is
 * revealed. Choices a player makes in the open keep their plain line.
 */
import { compileCard, viewFor, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { statusLines } from '../../src/cards/objectStatus';
import { act, answer, castAuto, find, passBoth, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const HAKTOS = card('Haktos the Unscarred', 'Legendary Creature — Human Warrior', 'Haktos attacks each combat if able.\nAs Haktos enters, choose 2, 3, or 4 at random.\nHaktos has protection from each mana value other than the chosen number.', ['6', '1']);
const DOLL = card('Stuffy Doll', 'Artifact Creature — Construct', 'Indestructible\nAs this creature enters, choose a player.\nWhenever this creature is dealt damage, it deals that much damage to the chosen player.\n{T}: This creature deals 1 damage to itself.', ['0', '1']);
const KEEP = card('Test Keepsake', 'Artifact', '');
const ARCHON = card('Guardian Archon', 'Creature — Archon', 'Flying\nAs this creature enters, secretly choose an opponent.\nReveal the player you chose: You and target permanent you control each gain protection from the chosen player until end of turn. Activate only once.', ['5', '5']);

/** Casts `name` from p1's hand and resolves it, answering an option choice with its last option. */
function enter(def: CardDef): GameState {
  let s = passBoth(castAuto(scenario([], { p1: { hand: [def.name], battlefield: ['Test Keepsake'] }, defs: [def, KEEP] }), def.name));
  for (let i = 0; i < 4 && s.pending?.kind === 'chooseOption'; i++) s = answer(s, { kind: 'chooseOption', ids: [s.pending.options.at(-1)!.id] } as DecisionAnswer);
  for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = passBoth(s);
  return s;
}
const lines = (s: GameState, viewer: 'p1' | 'p2', id: string) => statusLines(viewFor(s, viewer), viewFor(s, viewer).objects[id]!).map((l) => l.text);

describe('CR 614.12a, 608.2d: "as it enters" choices on the permanent', () => {
  it('Haktos the Unscarred: the number shows, with "at random", to both players', () => {
    const s = enter(HAKTOS);
    const id = find(s, 'Haktos the Unscarred', 'battlefield', 'p1');
    const n = s.objects[id]!.links?.['chosenNumber']?.values?.[0];
    for (const p of ['p1', 'p2'] as const) expect(lines(s, p, id)).toContain(`Chosen number: ${n} (at random)`);
  });
  it('Stuffy Doll: a player chosen in the open shows the same plain line to both players', () => {
    const s = enter(DOLL);
    const id = find(s, 'Stuffy Doll', 'battlefield', 'p1');
    const bob = viewFor(s, 'p1').players.find((p) => p.id === 'p2')!.name;
    for (const p of ['p1', 'p2'] as const) expect(lines(s, p, id)).toContain(`Chosen player: ${bob}`);
  });
  it('Guardian Archon: the chooser sees the player and that it is secret; the opponent sees only that a secret choice was made, until it is revealed', () => {
    let s = enter(ARCHON);
    const id = find(s, 'Guardian Archon', 'battlefield', 'p1');
    const bob = viewFor(s, 'p1').players.find((p) => p.id === 'p2')!.name;
    expect(lines(s, 'p1', id)).toContain(`Chosen player: ${bob} (secret: only you know)`);
    expect(lines(s, 'p2', id)).toContain('Chosen player: chosen in secret');
    expect(lines(s, 'p2', id).join(' ')).not.toContain(bob);
    // the reveal cost ends the secrecy: both players see the plain line
    s = act(s, { type: 'activate', player: 'p1', source: id, ability: 'p:0:2' } as never);
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      const p = s.pending as { kind: string; options?: unknown[] };
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Keepsake', 'battlefield', 'p1') }] } as DecisionAnswer);
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
      else break;
    }
    for (const p of ['p1', 'p2'] as const) expect(lines(s, p, id)).toContain(`Chosen player: ${bob}`);
  });
});
