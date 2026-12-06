import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard, type PlayerId } from '../../src/index';
import { advanceTo, answer, castAuto, find, pass, scenario } from '../m3/scenario';
import { mpScenario } from '../m12/rules/helpers';

// "Look at the top four cards of target opponent's library, exile one of them face down, then put the rest on the bottom": a player who may look at the
// top card of that library (Lens of Clarity, "play with the top card revealed") knew the top card before, but cannot tell which of the four cards the
// looker took or where each one went (CR 400.2, 401.5, 701.20e, 406.3); no log line, exile window or choice line tells them.
const texts = (s: GameState, v: PlayerId | null): string[] => viewFor(s, v).log.map((l) => l.text);
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const LIB = ['Grizzly Bears', 'Hill Giant', 'Serra Angel', 'Shivan Dragon'];
const ANY = /Grizzly Bears|Hill Giant|Serra Angel|Shivan Dragon/;
const REVEALER = compileCard({ name: 'Test Revealer', layout: 'normal', mana_cost: '{1}{G}', type_line: 'Enchantment', colors: ['G'], oracle_text: 'Play with the top card of your library revealed.' } as OracleCard);
const SCRY = compileCard({ name: 'Test Scry', layout: 'normal', mana_cost: '{U}', type_line: 'Instant', colors: ['U'], oracle_text: 'Scry 2.' } as OracleCard);
const EACH = compileCard({ name: 'Test Each', layout: 'normal', mana_cost: '{U}', type_line: 'Sorcery', colors: ['U'], oracle_text: "Look at the top card of each player's library, then exile those cards face down." } as OracleCard);
const LOOK2 = compileCard({ name: 'Test Look', layout: 'normal', mana_cost: '{U}', type_line: 'Sorcery', colors: ['U'], oracle_text: "Look at the top two cards of target player's library." } as OracleCard);
const PEEK = compileCard({ name: 'Test Peek', layout: 'normal', mana_cost: '{U}', type_line: 'Sorcery', colors: ['U'], oracle_text: "Look at the top card of target player's library. Exile it face down." } as OracleCard);

function resolveGonti(s: GameState, victim: PlayerId, pick: number): GameState {
  for (let i = 0; i < 40 && s.pending; i++) {
    const d = s.pending as { kind: string; options?: string[] };
    if (d.kind === 'priority') { if (s.zones.stack.length === 0 && i > 2) break; s = pass(s); }
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: victim }] });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [d.options![pick]!] } as never);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else break;
  }
  return s;
}

function twoPlayers(pick: number, under: string): GameState {
  let s: GameState = scenario(['Gonti, Lord of Luxury', 'Swamp', 'Lens of Clarity', ...LIB], {
    defs: [REVEALER],
    p2: { hand: ['Gonti, Lord of Luxury'], battlefield: Array(4).fill('Swamp') },
    p1: { library: LIB, battlefield: [under] },
  });
  s = advanceTo(s, 2, 'main1');
  s = castAuto(s, 'Gonti, Lord of Luxury', { player: 'p2' });
  s = resolveGonti(s, 'p1', pick);
  expect(find(s, 'Gonti, Lord of Luxury', 'battlefield', 'p2')).toBeDefined();
  expect(s.zones.exile.map((id) => nameOf(s, id))).toEqual([LIB[pick]]);
  return s;
}

describe('Gonti, Lord of Luxury: Lens of Clarity under the library tells its controller nothing about the four cards (CR 401.5, 406.3)', () => {
  it.each([0, 1])('two players, the looker takes card %i: the Lens controller reads only anonymous lines', (pick) => {
    const s = twoPlayers(pick, 'Lens of Clarity');
    expect(texts(s, 'p2').filter((t) => /^(Grizzly Bears|Hill Giant|Serra Angel|Shivan Dragon) is put on the bottom of its owner's library\.$/.test(t))).toHaveLength(3);
    for (const v of ['p1', null] as const) {
      expect(texts(s, v).filter((t) => ANY.test(t))).toEqual([]);
      expect(texts(s, v).filter((t) => t === "A card is put on the bottom of Alice's library.")).toHaveLength(3);
      expect(texts(s, v).filter((t) => /is put into exile/.test(t))).toEqual(['A card is put into exile.']);
    }
    // the exile window: the face-down card stays a card back for the library's owner, and Gonti's controller may look at it
    const ex = s.zones.exile[0]!;
    expect(viewFor(s, 'p1').objects[ex]?.defId).not.toBe(s.objects[ex]!.defId);
    expect(viewFor(s, 'p2').objects[ex]?.defId).toBe(s.objects[ex]!.defId);
  });

  it.each([0, 1])('two players, the top card revealed (Courser of Kruphix), the looker takes card %i: no player but the looker reads a name', (pick) => {
    const s = twoPlayers(pick, 'Test Revealer');
    for (const v of ['p1', null] as const) expect(texts(s, v).filter((t) => ANY.test(t))).toEqual([]);
  });

  it.each([0, 1])('four players, Lens of Clarity under the third player\'s library, the looker takes card %i: only the looker reads names', (pick) => {
    let s = mpScenario({
      cards: ['Gonti, Lord of Luxury', 'Swamp', 'Lens of Clarity', ...LIB],
      zones: { p1: { hand: ['Gonti, Lord of Luxury'], battlefield: Array(4).fill('Swamp') }, p3: { library: LIB, battlefield: ['Lens of Clarity'] } },
    });
    s = castAuto(s, 'Gonti, Lord of Luxury');
    s = resolveGonti(s, 'p3', pick);
    expect(s.zones.exile.map((id) => nameOf(s, id))).toEqual([LIB[pick]]);
    expect(texts(s, 'p1').filter((t) => ANY.test(t)).length).toBeGreaterThan(0);
    for (const v of ['p2', 'p3', 'p4', null] as const) expect(texts(s, v).filter((t) => ANY.test(t))).toEqual([]);
  });

  it('a single card looked at and exiled: the Lens controller saw it on top and sees it go, so it is still named to them', () => {
    expect(PEEK.automation.level).toBe('full');
    let s: GameState = scenario(['Island', 'Lens of Clarity', ...LIB], {
      defs: [PEEK],
      p2: { hand: ['Test Peek'], battlefield: ['Island'] },
      p1: { library: LIB, battlefield: ['Lens of Clarity'] },
    });
    s = advanceTo(s, 2, 'main1');
    s = castAuto(s, 'Test Peek', { player: 'p2' });
    s = resolveGonti(s, 'p1', 0);
    expect(s.zones.exile.map((id) => nameOf(s, id))).toEqual(['Grizzly Bears']);
    expect(texts(s, 'p1').filter((t) => /Grizzly Bears is put into exile/.test(t))).toHaveLength(1);
    expect(texts(s, null).filter((t) => ANY.test(t))).toEqual([]);
  });

  it("Praetor's Grasp takes the top card: the Lens controller is not told which card was exiled and may not look at it (CR 701.23a, 406.3)", () => {
    let s: GameState = scenario(["Praetor's Grasp", 'Swamp', 'Lens of Clarity', ...LIB], {
      p2: { hand: ["Praetor's Grasp"], battlefield: Array(3).fill('Swamp') },
      p1: { library: LIB, battlefield: ['Lens of Clarity'] },
    });
    s = advanceTo(s, 2, 'main1');
    s = castAuto(s, "Praetor's Grasp", { player: 'p2' });
    s = resolveGonti(s, 'p1', 0);
    expect(s.zones.exile.map((id) => nameOf(s, id))).toEqual(['Grizzly Bears']);
    for (const v of ['p1', null] as const) expect(texts(s, v).filter((t) => ANY.test(t))).toEqual([]);
    expect(texts(s, 'p2').filter((t) => /Grizzly Bears is put into exile/.test(t))).toHaveLength(1);
    const ex = s.zones.exile[0]!;
    expect(viewFor(s, 'p1').objects[ex]?.defId).not.toBe(s.objects[ex]!.defId);
  });

  it('an earlier look by the library\'s owner (Scry 2, both kept on top) does not tell them which card Gonti took (CR 701.20e, 406.3)', () => {
    expect(SCRY.automation.level).toBe('full');
    let s: GameState = scenario(['Gonti, Lord of Luxury', 'Swamp', 'Island', ...LIB], {
      defs: [SCRY],
      p2: { hand: ['Gonti, Lord of Luxury'], battlefield: Array(4).fill('Swamp') },
      p1: { hand: ['Test Scry'], library: LIB, battlefield: ['Island'] },
    });
    s = advanceTo(s, 2, 'upkeep');
    s = pass(s); // Bob passes in his upkeep
    s = castAuto(s, 'Test Scry', { player: 'p1' });
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) {
      const d = s.pending as { kind: string; options?: string[]; min?: number } | null;
      if (!d) break;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [] } as never); // nothing to the bottom
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
      else throw new Error('unexpected ' + d.kind);
    }
    expect(s.zones.library.p1!.slice(0, 2).map((id) => nameOf(s, id))).toEqual(LIB.slice(0, 2));
    s = advanceTo(s, 2, 'main1');
    s = castAuto(s, 'Gonti, Lord of Luxury', { player: 'p2' });
    s = resolveGonti(s, 'p1', 0);
    expect(s.zones.exile.map((id) => nameOf(s, id))).toEqual(['Grizzly Bears']);
    const after = texts(s, 'p1').slice(texts(s, 'p1').findIndex((t) => /casts Gonti/.test(t)));
    expect(after.filter((t) => ANY.test(t))).toEqual([]);
    expect(viewFor(s, 'p1').objects[s.zones.exile[0]!]?.defId).not.toBe(s.objects[s.zones.exile[0]!]!.defId);
  });

  it('"the top card of each player\'s library" is one card of each library: the Lens controller is still told their own card (CR 401.5)', () => {
    expect(EACH.automation.level).toBe('full');
    let s = mpScenario({
      cards: ['Island', 'Lens of Clarity', ...LIB], defs: [EACH],
      zones: { p1: { hand: ['Test Each'], battlefield: ['Island'] }, p3: { library: LIB, battlefield: ['Lens of Clarity'] } },
    });
    s = castAuto(s, 'Test Each');
    s = resolveGonti(s, 'p3', 0);
    const mine = s.zones.exile.find((id) => s.objects[id]!.owner === 'p3')!;
    expect(nameOf(s, mine)).toBe('Grizzly Bears');
    expect(texts(s, 'p3').filter((t) => /Grizzly Bears is put into exile/.test(t))).toHaveLength(1);
    expect(viewFor(s, 'p3').objects[mine]?.defId).toBe(s.objects[mine]!.defId);
    for (const v of ['p2', 'p4', null] as const) expect(texts(s, v).filter((t) => ANY.test(t))).toEqual([]);
  });

  it('cards looked at together and left in place are known as before once that spell has resolved', () => {
    expect(LOOK2.automation.level).toBe('full');
    let s: GameState = scenario(['Island', 'Lens of Clarity', ...LIB], {
      defs: [PEEK, LOOK2],
      p2: { hand: ['Test Look', 'Test Peek'], battlefield: ['Island', 'Island'] },
      p1: { library: LIB, battlefield: ['Lens of Clarity'] },
    });
    s = advanceTo(s, 2, 'main1');
    s = castAuto(s, 'Test Look', { player: 'p2' });
    s = resolveGonti(s, 'p1', 0);
    expect(s.zones.library.p1!.every((id) => s.objects[id]!.lookedTogether === undefined)).toBe(true);
    s = castAuto(s, 'Test Peek', { player: 'p2' });
    s = resolveGonti(s, 'p1', 0);
    expect(s.zones.exile.map((id) => nameOf(s, id))).toEqual(['Grizzly Bears']);
    expect(texts(s, 'p1').filter((t) => /Grizzly Bears is put into exile/.test(t))).toHaveLength(1);
  });
});
