/**
 * Life floors and players kept in the game at 0 or less life, on the player's panel for every viewer (board/lasting.ts#playerLifeFloorMarkers,
 * #zeroLifeMarkers; CR 120.3a, 614.1a, 704.5a, 104.3b): Angel's Grace's "damage ... reduces it to 1 instead" once it resolved, and the card that keeps a
 * player in at 0 or less life (Phyrexian Unlife, Platinum Angel, Lich's Mastery, Angel's Grace). Driven with the real engine and real card wordings.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { playerShieldMarkers } from '../../src/board/lasting';
import { advanceTo, answer, castAuto, pass, scenario } from '../../../engine/test/m3/scenario';

const PLATINUM_ANGEL: CardDef = compileCard({
  name: 'Platinum Angel', layout: 'normal', mana_cost: '{7}', type_line: 'Artifact Creature — Angel', oracle_text: "Flying\nYou can't lose the game and your opponents can't win the game.",
  colors: [], keywords: ['Flying'], power: '4', toughness: '4',
} as OracleCard);

const onPanel = (s: GameState, p: 'p1' | 'p2', viewer: 'p1' | 'p2'): string[] => playerShieldMarkers(viewFor(s, viewer), p).map((m) => m.text);

function settle(t: GameState): GameState {
  for (let i = 0; i < 10 && t.pending && t.pending.kind !== 'priority'; i++) {
    if (t.pending.kind === 'chooseNumber') t = answer(t, { kind: 'chooseNumber', n: 4 } as never);
    else if (t.pending.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] } as never);
    else t = answer(t, { kind: 'payCost', auto: true } as never);
  }
  return t;
}

/** Bob's Lava Axe ("Lava Axe deals 5 damage to target player or planeswalker.") at Alice, on Bob's turn, resolved. */
function lavaAxe(s: GameState): GameState {
  let t = settle(castAuto(s, 'Lava Axe', { player: 'p2' }));
  for (let i = 0; i < 10 && t.zones.stack.length; i++) t = settle(pass(t));
  return t;
}

describe('life floors and 0 or less life on the player panel', () => {
  it("Angel's Grace: \"damage can't reduce life total below 1\" on Alice's panel for both players once it resolves, and nothing on Bob's", () => {
    const s = scenario(["Angel's Grace", 'Plains'], { p1: { hand: ["Angel's Grace"], battlefield: ['Plains'] } });
    expect(onPanel(s, 'p1', 'p1').some((t) => t.includes('below 1'))).toBe(false);
    const t = pass(pass(settle(castAuto(s, "Angel's Grace", { player: 'p1' }))));
    for (const viewer of ['p1', 'p2'] as const) expect(onPanel(t, 'p1', viewer)).toContain("Damage can't reduce life total below 1 until end of turn (Angel's Grace)");
    expect(onPanel(t, 'p2', 'p1').some((x) => x.includes('below 1'))).toBe(false);
  });

  it("Angel's Grace against Exsanguinate: Alice at 0 life says why she is still in the game", () => {
    let s = scenario(["Angel's Grace", 'Plains', 'Exsanguinate', 'Swamp'], { p1: { hand: ["Angel's Grace"], battlefield: ['Plains'] }, p2: { hand: ['Exsanguinate'], battlefield: Array(10).fill('Swamp') }, life: 4 });
    s = advanceTo(s, 2, 'main1');
    let t = pass(settle(castAuto(s, 'Exsanguinate', { player: 'p2' })));
    t = pass(pass(settle(castAuto(t, "Angel's Grace", { player: 'p1' }))));
    t = pass(pass(t));
    expect(t.players[0]!.life).toBe(0);
    expect(t.result).toBeFalsy();
    for (const viewer of ['p1', 'p2'] as const) expect(onPanel(t, 'p1', viewer)).toContain("Still in the game at 0 life: an effect of Angel's Grace");
  });

  it('Phyrexian Unlife and Platinum Angel: the panel quotes the card that keeps Alice in at -2 life; Bob sees it too', () => {
    for (const [card, words] of [['Phyrexian Unlife', "You don't lose the game for having 0 or less life."], ['Platinum Angel', "You can't lose the game and your opponents can't win the game."]] as const) {
      let s = scenario(['Lava Axe', 'Mountain', ...(card === 'Phyrexian Unlife' ? [card] : [])], { p1: { battlefield: [card] }, p2: { hand: ['Lava Axe'], battlefield: Array(5).fill('Mountain') }, life: 3, defs: card === 'Platinum Angel' ? [PLATINUM_ANGEL] : [] });
      s = lavaAxe(advanceTo(s, 2, 'main1'));
      expect(s.players[0]!.life).toBe(-2);
      expect(s.result).toBeFalsy();
      for (const viewer of ['p1', 'p2'] as const) expect(onPanel(s, 'p1', viewer)).toContain(`Still in the game at -2 life: "${words}" (${card})`);
      expect(onPanel(s, 'p2', 'p1').some((x) => x.startsWith('Still in the game'))).toBe(false);
    }
  });

  it("Lich's Mastery at -3 life: \"You can't lose the game.\" named on the panel, shown on the board", () => {
    const s = scenario(["Lich's Mastery"], { p1: { battlefield: ["Lich's Mastery"] } });
    s.players[0]!.life = -3;
    expect(onPanel(s, 'p1', 'p2')).toContain(`Still in the game at -3 life: "You can't lose the game." (Lich's Mastery)`);
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(screen.getAllByText(/Still in the game at -3 life/).length).toBeGreaterThan(0);
  });

  it('no line above 0 life (Worship keeps Alice at 1) and none for a player who has lost', () => {
    let s = scenario(['Lava Axe', 'Mountain', 'Worship', 'Grizzly Bears'], { p1: { battlefield: ['Worship', 'Grizzly Bears'] }, p2: { hand: ['Lava Axe'], battlefield: Array(5).fill('Mountain') }, life: 3 });
    s = lavaAxe(advanceTo(s, 2, 'main1'));
    expect(s.players[0]!.life).toBe(1);
    expect(s.log.map((l) => l.text)).toContain('Alice loses 2 life instead of 5 (Worship).');
    expect(onPanel(s, 'p1', 'p1').filter((x) => x.startsWith('Still') || x.includes('below 1'))).toEqual([]);
    let u = scenario(['Lava Axe', 'Mountain'], { p2: { hand: ['Lava Axe'], battlefield: Array(5).fill('Mountain') }, life: 3 });
    u = lavaAxe(advanceTo(u, 2, 'main1'));
    expect(u.result?.winner).toBe('p2');
    expect(onPanel(u, 'p1', 'p2').filter((x) => x.startsWith('Still'))).toEqual([]);
  });
});
