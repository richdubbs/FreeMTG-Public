/**
 * CR 707.2, 707.9b, 303.4f: a permanent that entered as a copy of an Aura with an exception (Estrid's Invocation copying Pacifism: Pacifism's values plus the
 * upkeep exile ability) has those copiable values, so Copy Enchantment may enter as a copy of it, gets the upkeep ability too, and chooses what it enchants.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

const ORACLE: OracleCard[] = [
  { name: "Estrid's Invocation", layout: 'normal', mana_cost: '{2}{U}', type_line: 'Enchantment', oracle_text: 'You may have this enchantment enter as a copy of an enchantment you control, except it has "At the beginning of your upkeep, you may exile this enchantment. If you do, return it to the battlefield under its owner\'s control."', colors: ['U'], keywords: [] },
  { name: 'Copy Enchantment', layout: 'normal', mana_cost: '{2}{U}', type_line: 'Enchantment', oracle_text: 'You may have this enchantment enter as a copy of any enchantment on the battlefield.', colors: ['U'], keywords: [] },
  { name: 'Pacifism', layout: 'normal', mana_cost: '{1}{W}', type_line: 'Enchantment — Aura', oracle_text: "Enchant creature\nEnchanted creature can't attack or block.", colors: ['W'], keywords: ['Enchant'] },
] as unknown as OracleCard[];
const defs = ORACLE.map((c) => compileCard(c));
const pass = (s: GameState): GameState => act(s, { type: 'pass', player: s.pending!.player });

/** Cast `name` from p1's hand and resolve it; `pickCopy` chooses what it copies, `pickHost` what it enchants. */
function castAndResolve(s0: GameState, name: string, pickCopy: (options: string[]) => string | undefined, pickHost: (options: string[]) => string, target?: string): { s: GameState; offered: string[][] } {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand') });
  const offered: string[][] = [];
  for (let i = 0; i < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target! }] });
    else if (d.kind === 'chooseObjects' && /enters as a copy of/.test(d.prompt)) { offered.push([...d.options]); const id = pickCopy(d.options); s = answer(s, { kind: 'chooseObjects', ids: id ? [id] : [] }); }
    else if (d.kind === 'chooseObjects' && /enchants/.test(d.prompt)) s = answer(s, { kind: 'chooseObjects', ids: [pickHost(d.options)] });
    else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
  }
  return { s, offered };
}

describe("CR 707.9b, 303.4f: Copy Enchantment copies an Estrid's Invocation that is a copy of Pacifism", () => {
  it('is offered, becomes a Pacifism with the upkeep ability and enchants the creature chosen', () => {
    let s = scenario(['Grizzly Bears', 'Hill Giant', 'Island', 'Plains'], {
      defs,
      p1: { hand: ['Pacifism', "Estrid's Invocation", 'Copy Enchantment'], battlefield: [...Array(6).fill('Island'), ...Array(2).fill('Plains')] },
      p2: { battlefield: ['Grizzly Bears', 'Hill Giant', 'Grizzly Bears'] },
    });
    const bears = s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Grizzly Bears');
    const giant = find(s, 'Hill Giant', 'battlefield');
    s = castAndResolve(s, 'Pacifism', () => undefined, (o) => o[0]!, bears[0]).s;
    const pacifism = find(s, 'Pacifism', 'battlefield');
    s = castAndResolve(s, "Estrid's Invocation", () => pacifism, (o) => (o.includes(giant) ? giant : o[0]!)).s;
    const estrid = find(s, "Estrid's Invocation", 'battlefield');
    expect(getChars(s, estrid).name).toBe('Pacifism');
    expect(s.objects[estrid]!.attachedTo).toBe(giant);
    const r = castAndResolve(s, 'Copy Enchantment', (o) => (o.includes(estrid) ? estrid : o[0]), (o) => (o.includes(bears[1]!) ? bears[1]! : o[0]!));
    expect(r.offered[0]).toContain(estrid);
    s = r.s;
    const copy = find(s, 'Copy Enchantment', 'battlefield');
    const ch = getChars(s, copy);
    expect(ch.name).toBe('Pacifism');
    expect(ch.abilities.some((a) => a.def.kind === 'triggered' && /upkeep/i.test(a.def.text ?? ''))).toBe(true);
    expect(s.objects[copy]!.attachedTo).toBe(bears[1]);
    expect(s.log.some((l) => l.text.includes("can't be copied by the engine yet"))).toBe(false);
  });
  it("copying a plain Estrid's Invocation: its own copy ability is asked next, named after it, and declining keeps the copy (CR 614.12, 616.1f)", () => {
    let s = scenario(['Island', 'Plains'], { defs, p1: { hand: ["Estrid's Invocation", 'Copy Enchantment'], battlefield: Array(6).fill('Island') } });
    s = castAndResolve(s, "Estrid's Invocation", () => undefined, (o) => o[0]!).s;
    const estrid = find(s, "Estrid's Invocation", 'battlefield');
    const prompts: string[] = [];
    let s1 = act(s, { type: 'cast', player: 'p1', card: find(s, 'Copy Enchantment', 'hand') });
    for (let i = 0; i < 40 && (s1.zones.stack.length > 0 || s1.pending?.kind !== 'priority'); i++) {
      const d = s1.pending!;
      if (d.kind === 'priority') s1 = pass(s1);
      else if (d.kind === 'payCost') s1 = answer(s1, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseObjects' && /enters as a copy of/.test(d.prompt)) { prompts.push(d.prompt); s1 = answer(s1, { kind: 'chooseObjects', ids: prompts.length === 1 ? [estrid] : [] }); }
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    expect(prompts.length).toBe(2);
    expect(prompts[1]).toContain("(Estrid's Invocation)");
    const copy = find(s1, 'Copy Enchantment', 'battlefield');
    expect(getChars(s1, copy).name).toBe("Estrid's Invocation");
    expect(s1.log.some((l) => l.text.includes('enters as itself'))).toBe(false);
    expect(s1.log.some((l) => l.text.includes("stays a copy of Estrid's Invocation"))).toBe(true);
  });
});
