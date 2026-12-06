import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../src/index';
import { castAuto, pass, scenario } from '../m3/scenario';

const card = (c: Partial<OracleCard>) => compileCard({ layout: 'normal', ...c } as OracleCard);
const defs = [
  card({ name: 'Marauding Blight-Priest', mana_cost: '{2}{B}', type_line: 'Creature — Vampire Cleric', power: '3', toughness: '2', colors: ['B'], oracle_text: 'Whenever you gain life, each opponent loses 1 life.' }),
  card({ name: 'Exquisite Blood', mana_cost: '{4}{B}', type_line: 'Enchantment', colors: ['B'], oracle_text: 'Whenever an opponent loses life, you gain that much life.' }),
  card({ name: 'Platinum Angel', mana_cost: '{7}', type_line: 'Artifact Creature — Angel', power: '4', toughness: '4', colors: [], oracle_text: "Flying\nYou can't lose the game and your opponents can't win the game." }),
];

describe('a mandatory loop that cannot end is a draw (CR 104.4b)', () => {
  it('Marauding Blight-Priest + Exquisite Blood against Platinum Angel: the game is a draw, quickly', () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], {
      defs,
      stops: { fullControl: false },
      p1: { hand: ['Lightning Bolt'], battlefield: ['Marauding Blight-Priest', 'Exquisite Blood', 'Mountain'] },
      p2: { battlefield: ['Platinum Angel'] },
    });
    const t0 = Date.now();
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] });
    for (let i = 0; i < 4 && s.result === null && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    expect(Date.now() - t0).toBeLessThan(20_000);
    expect(s.result).not.toBeNull();
    expect(s.result!.winner).toBeNull();
    expect(s.log.some((e) => e.rules?.includes('CR 104.4b'))).toBe(true);
  }, 60_000);

  it('Exquisite Blood + Blight-Priest against a player who can lose: the loop ends with a win, not a draw', () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], {
      defs,
      stops: { fullControl: false },
      p1: { hand: ['Lightning Bolt'], battlefield: ['Marauding Blight-Priest', 'Exquisite Blood', 'Mountain'] },
    });
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] });
    for (let i = 0; i < 4 && s.result === null && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.result?.winner).toBe('p1');
  }, 60_000);

  it('a long chain that ends (the library runs out) is not called a draw', () => {
    const more = [
      card({ name: 'Test Draw Gainer', mana_cost: '{0}', type_line: 'Artifact', oracle_text: 'Whenever you draw a card, you gain 1 life.' }),
      card({ name: 'Test Gain Drawer', mana_cost: '{0}', type_line: 'Artifact', oracle_text: 'Whenever you gain life, draw a card.' }),
      card({ name: 'Test Free Draw', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: 'Draw a card.' }),
    ];
    let s = scenario(['Plains'], {
      defs: more,
      stops: { fullControl: false },
      p1: { hand: ['Test Free Draw'], battlefield: ['Test Draw Gainer', 'Test Gain Drawer'], library: Array(700).fill('Plains') },
    });
    s = castAuto(s, 'Test Free Draw');
    for (let i = 0; i < 4 && s.result === null && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.result?.reason ?? '').not.toMatch(/loop of mandatory actions/);
    expect(s.zones.library.p1!.length).toBe(0);
  }, 120_000);
});

