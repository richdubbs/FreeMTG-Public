/**
 * Mana Vault (CR 118.12, 603.3b): "At the beginning of your upkeep, you may pay {4}. If you do, untap Mana Vault." With two Mana Vaults, one tapped and one
 * untapped, both ask "Mana Vault: pay {4}?". The question says which one asks (the tapped one or the untapped one), so the player can pay for the right one.
 * One Mana Vault alone (or two in the same state) keeps the plain question.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, isTapped, findAll, pass, scenario } from '../m3/scenario';

const VAULT: CardDef = compileCard({
  name: 'Mana Vault', layout: 'normal', mana_cost: '{1}', type_line: 'Artifact', colors: [], keywords: [],
  oracle_text: "Mana Vault doesn't untap during your untap step.\nAt the beginning of your upkeep, you may pay {4}. If you do, untap Mana Vault.\nAt the beginning of your draw step, if Mana Vault is tapped, it deals 1 damage to you.\n{T}: Add {C}{C}{C}.",
} as OracleCard);

/** Plays to p1's next upkeep and answers every question; returns the Mana Vault questions and the state after them. */
function upkeep(vaults: { tapped: boolean }[], pay: (prompt: string) => boolean): { asked: string[]; s: GameState } {
  let s = scenario(['Swamp'], { p1: { battlefield: [...vaults.map((v) => ({ name: 'Mana Vault', tapped: v.tapped })), 'Swamp', 'Swamp', 'Swamp', 'Swamp'] }, defs: [VAULT] });
  const asked: string[] = [];
  for (let i = 0; i < 200 && !(s.turn.number === 3 && s.turn.step === 'draw'); i++) {
    const d = s.pending;
    if (d === null || s.result) break;
    if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) } as DecisionAnswer);
    else if (d.kind === 'yesNo' && /^Mana Vault/.test(d.prompt)) { asked.push(d.prompt); s = answer(s, { kind: 'yesNo', yes: pay(d.prompt) }); }
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else s = pass(s);
  }
  return { asked, s };
}

describe('two Mana Vaults: the upkeep question says which one asks', () => {
  it('CR 118.12: one tapped, one untapped: "(the tapped one)" and "(the untapped one)"; paying for the tapped one untaps it', () => {
    const { asked, s } = upkeep([{ tapped: true }, { tapped: false }], (p) => /the tapped one/.test(p));
    expect(asked).toHaveLength(2);
    expect(asked.some((p) => /^Mana Vault \(the tapped one\): pay \{4\}\?/.test(p))).toBe(true);
    expect(asked.some((p) => /^Mana Vault \(the untapped one\): pay \{4\}\?/.test(p))).toBe(true);
    // the tapped one (listed first) is untapped; the other may have paid part of the {4} with its own {C}{C}{C}
    expect(isTapped(s, findAll(s, 'Mana Vault', 'battlefield', 'p1')[0]!)).toBe(false);
    expect(s.log.some((l) => /Mana Vault \(#1\) becomes untapped/.test(l.text))).toBe(true);
  });
  it('one Mana Vault: the plain question', () => {
    const { asked } = upkeep([{ tapped: true }], () => false);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatch(/^Mana Vault: pay \{4\}\?/);
  });
  it('two tapped Mana Vaults: nothing tells them apart, the plain question', () => {
    const { asked } = upkeep([{ tapped: true }, { tapped: true }], () => false);
    expect(asked).toHaveLength(2);
    expect(asked.every((p) => /^Mana Vault: pay \{4\}\?/.test(p))).toBe(true);
  });
});
