/**
 * A 4-player Free-for-All (CR 806): Hellrider's "Whenever a creature you control attacks, this creature deals 1 damage to the player or planeswalker it's
 * attacking." triggers once for each attacker, and the attackers attack different players (CR 508.1b, 802.2). Each trigger on the stack says which attacker
 * it is for and whom that creature attacks, so the players can tell which one hits whom. A creature attacking a player who then leaves the game stays
 * attacking but deals that player no combat damage (CR 800.4a, 800.4e): its marker says so.
 */
import { render, screen, within } from '@testing-library/react';
import { GameSession, applyAction, compileCard, viewFor, type Action, type DecisionAnswer, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard, stackItems } from '../../src/board';
import { config, DEFS } from '../m12-board/fixtures';
import { inStack } from './stack-zoom';

const HELLRIDER = compileCard({ name: 'Hellrider', layout: 'normal', mana_cost: '{2}{R}{R}', type_line: 'Creature — Devil', power: '3', toughness: '3', colors: ['R'], keywords: ['Haste'],
  oracle_text: "Haste\nWhenever a creature you control attacks, this creature deals 1 damage to the player or planeswalker it's attacking." } as OracleCard);
const BEAR = DEFS.find((d) => d.name === 'Test Bear')!;

function act(s: GameState, a: Action): GameState {
  const r = applyAction(s, a);
  if (r.error) throw new Error(r.error.message);
  return r.state;
}
const answer = (s: GameState, a: DecisionAnswer): GameState => act(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer: a });

/** Alice (Hellrider and two Bears) attacks Bianca, Carol and Dmitri with one creature each; the three triggers are on the stack. */
function attackEveryone(): GameState {
  const cfg = config(4, 'mp-attack-triggers');
  cfg.defs = [...(Array.isArray(cfg.defs) ? cfg.defs : Object.values(cfg.defs)), HELLRIDER];
  for (const p of cfg.players) p.stops = { fullControl: true };
  let s = structuredClone(new GameSession(cfg).state) as GameState;
  const lib = s.zones.library['p1']!;
  for (const defId of [HELLRIDER.id, BEAR.id, BEAR.id]) {
    const oid = lib.shift()!;
    Object.assign(s.objects[oid]!, { defId, zone: 'battlefield', controller: 'p1', controlledSinceTurn: 0 });
    s.zones.battlefield.push(oid);
  }
  for (let i = 0; i < 80 && s.pending?.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
  s = answer(s, { kind: 'declareAttackers', attacks: mine.map((attacker, i) => ({ attacker, defender: `p${i + 2}` })) });
  if (s.pending?.kind === 'order') s = answer(s, { kind: 'order', ids: s.pending.items.map((x) => x.id) });
  return s;
}

describe('multiplayer: attack triggers on the stack say whom each one is for', () => {
  it('each Hellrider trigger names its attacker and the player it attacks, for every seat ("you" for the attacked viewer)', () => {
    const s = attackEveryone();
    expect(s.zones.stack).toHaveLength(3);
    const carol = viewFor(s, 'p3');
    const items = stackItems(carol);
    expect(items.map((i) => i.attack?.defender).sort()).toEqual(['p2', 'p3', 'p4']);
    render(<GameBoard view={carol} cardsMayOverlap />);
    expect(screen.getByRole('region', { name: /^Stack \(/ })).toBeTruthy();
    const lines = inStack('.stack-event').map((e) => e.textContent).filter((t) => t?.startsWith('For: '));
    expect(lines.sort()).toEqual(['For: Hellrider attacking Bianca', 'For: Test Bear attacking Dmitri', 'For: Test Bear attacking you']);
  });

  it('a creature attacking a player who conceded says that player left the game and gets no combat damage (CR 800.4a, 800.4e)', () => {
    let s = attackEveryone();
    s = act(s, { type: 'concede', player: 'p3' });
    const v = viewFor(s, 'p1');
    expect(v.combat?.attackers.find((a) => a.defendingPlayer === 'p3')?.defender).toBeNull();
    render(<GameBoard view={v} />);
    expect(screen.getAllByText(/Attacking Carol, who left the game \(no combat damage\)/).length).toBeGreaterThan(0);
  });
});
