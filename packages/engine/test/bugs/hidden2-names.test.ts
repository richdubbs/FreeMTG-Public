import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard, type PlayerId } from '../../src/index';
import { act, advanceTo, answer, castAuto, find, pass, passBoth, scenario } from '../m3/scenario';
import { concede, mpScenario } from '../m12/rules/helpers';

// A log line names a card only to the players who can see it (CR 400.2, 701.20a, 701.20e); each seat's log is built for that seat, and a spectator
// (no seat) reads only what is public: a card every player saw because each one looked at it is not public.
const texts = (s: GameState, v: PlayerId | null): string[] => viewFor(s, v).log.map((l) => l.text);
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;

const LENS = compileCard({ name: 'Test Lens', layout: 'normal', mana_cost: '{1}', type_line: 'Artifact', colors: [], oracle_text: 'You may look at the top card of your library any time.' } as OracleCard);
const REVEALER = compileCard({ name: 'Test Revealer', layout: 'normal', mana_cost: '{1}{G}', type_line: 'Enchantment', colors: ['G'], oracle_text: 'Play with the top card of your library revealed.' } as OracleCard);
const IXIDRON = compileCard({
  name: 'Ixidron', layout: 'normal', mana_cost: '{3}{U}{U}', type_line: 'Creature — Illusion', colors: ['U'], power: '*', toughness: '*',
  oracle_text: "As Ixidron enters, turn all other nontoken creatures face down. (They're 2/2 creatures.)\nIxidron's power and toughness are each equal to the number of face-down creatures on the battlefield.",
} as OracleCard);

/** Answer Gonti's decisions: target `victim`, choose the library card `pick` (an index into the four cards looked at, top first). */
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

describe('CI11-3: turning a creature face down names it only to the players who may look at it (CR 708.2, 708.5)', () => {
  it('Ixidron', () => {
    expect(IXIDRON.automation.level).toBe('full');
    let s = scenario(['Island', 'Grizzly Bears', 'Hill Giant'], {
      defs: [IXIDRON], p1: { hand: ['Ixidron'], battlefield: [...Array(5).fill('Island'), 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] },
    });
    s = castAuto(s, 'Ixidron');
    s = passBoth(s);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.faceDown)).toHaveLength(2);
    const down = (v: PlayerId | null) => texts(s, v).filter((t) => / turned face down/.test(t));
    expect(down('p1')).toEqual(['Grizzly Bears is turned face down.', 'A creature is turned face down.']);
    expect(down('p2')).toEqual(['A creature is turned face down.', 'Hill Giant is turned face down.']);
    expect(down(null)).toEqual(['A creature is turned face down.', 'A creature is turned face down.']);
  });
});

// Regression tests: these pass with the zone-move fix this branch is built on (who saw each card is read before the group moves).
describe('CI28-3: four players, Gonti looks at the third player\'s library: only the player who looked learns the cards (CR 701.20e, 406.3, 401.4)', () => {
  const LIB = ['Grizzly Bears', 'Hill Giant', 'Serra Angel', 'Shivan Dragon'];
  function game(p3: string[]): GameState {
    let s = mpScenario({
      cards: ['Gonti, Lord of Luxury', 'Swamp', ...LIB], defs: [LENS, REVEALER],
      zones: { p1: { hand: ['Gonti, Lord of Luxury'], battlefield: Array(4).fill('Swamp') }, p3: { library: LIB, battlefield: p3 } },
    });
    expect(s.zones.library.p3!.slice(0, 4).map((id) => nameOf(s, id))).toEqual(LIB);
    s = castAuto(s, 'Gonti, Lord of Luxury');
    s = resolveGonti(s, 'p3', 1); // Hill Giant, the second card: never the top card
    expect(find(s, 'Gonti, Lord of Luxury', 'battlefield', 'p1')).toBeDefined();
    expect(s.zones.exile.map((id) => nameOf(s, id))).toEqual(['Hill Giant']);
    return s;
  }
  const named = (s: GameState, v: PlayerId | null, re: RegExp) => texts(s, v).filter((t) => re.test(t));

  it.each([
    ['nothing', [] as string[]],
    ['a top-card look for the owner (Lens of Clarity)', ['Test Lens']],
  ])('with %s under the library: no other seat and no spectator reads a name', (_label, p3) => {
    const s = game(p3);
    expect(named(s, 'p1', /Hill Giant is put into exile/)).toHaveLength(1);
    expect(named(s, 'p1', /^(Grizzly Bears|Serra Angel|Shivan Dragon) is put on the bottom of its owner's library\.$/)).toHaveLength(3);
    for (const v of ['p2', 'p3', 'p4', null] as const) {
      expect(named(s, v, /Hill Giant|Serra Angel|Shivan Dragon/)).toEqual([]);
      expect(named(s, v, /is put into exile/)).toEqual(['A card is put into exile.']);
      expect(named(s, v, /library\.$/).length).toBe(3);
    }
    // the owner's top-card look (Grizzly Bears) does not tell which of the four cards looked at together went where (CR 401.5, 701.20e)
    for (const v of ['p2', 'p3', 'p4', null] as const) expect(named(s, v, /Grizzly Bears/)).toEqual([]);
  });

  it('with the top card revealed (Courser of Kruphix): no card looked at together is named, the top one included (CR 401.5, 701.20e)', () => {
    const s = game(['Test Revealer']);
    for (const v of ['p2', 'p3', 'p4', null] as const) {
      expect(named(s, v, /Grizzly Bears|Hill Giant|Serra Angel|Shivan Dragon/)).toEqual([]);
      expect(named(s, v, /is put into exile/)).toEqual(['A card is put into exile.']);
      expect(named(s, v, /^A card is put on the bottom of Carol's library\.$/)).toHaveLength(3);
    }
  });

  it('the choice is named only to the chooser', () => {
    const s = game([]);
    for (const v of ['p2', 'p3', 'p4', null] as const) for (const t of named(s, v, /chooses|looks at/)) expect(t).not.toMatch(/Grizzly Bears|Hill Giant|Serra Angel|Shivan Dragon/);
  });
});

describe('a card every player saw only because each one looked at it is not named to a spectator', () => {
  it('two players, Gonti, Lens of Clarity under the library: the top card the owner saw is named only to the player who looked', () => {
    let s: GameState = scenario(['Gonti, Lord of Luxury', 'Swamp', 'Grizzly Bears', 'Hill Giant', 'Serra Angel', 'Shivan Dragon'], {
      defs: [LENS],
      p2: { hand: ['Gonti, Lord of Luxury'], battlefield: Array(4).fill('Swamp') },
      p1: { library: ['Grizzly Bears', 'Hill Giant', 'Serra Angel', 'Shivan Dragon'], battlefield: ['Test Lens'] },
    });
    s = advanceTo(s, 2, 'main1');
    s = castAuto(s, 'Gonti, Lord of Luxury', { player: 'p2' });
    s = resolveGonti(s, 'p1', 1);
    expect(s.zones.exile.map((id) => nameOf(s, id))).toEqual(['Hill Giant']);
    const put = (v: PlayerId | null) => texts(s, v).filter((t) => / is put on the bottom of (its owner's|Alice's) library\.$/.test(t));
    expect(put('p2').filter((t) => t === "Grizzly Bears is put on the bottom of its owner's library.")).toHaveLength(1);
    for (const v of ['p1', null] as const) expect(put(v)).toEqual(Array(3).fill("A card is put on the bottom of Alice's library."));
  });

  it('Alice controls Bob (CR 724.4): a card of Bob\'s hand both of them see is not named to a spectator', () => {
    const LENG = compileCard({ name: 'Library of Leng', layout: 'normal', mana_cost: '{1}', type_line: 'Artifact', colors: [],
      oracle_text: 'You have no maximum hand size.\nIf an effect causes you to discard a card, discard it, but you may put it on top of your library instead of into your graveyard.' } as OracleCard);
    const ROT = compileCard({ name: 'Mind Rot', layout: 'normal', mana_cost: '{2}{B}', type_line: 'Sorcery', colors: ['B'], oracle_text: 'Target player discards two cards.' } as OracleCard);
    let s = scenario(['Swamp', 'Shivan Dragon', 'Serra Angel', 'Hill Giant'], {
      defs: [LENG, ROT],
      p1: { hand: ['Mind Rot'], battlefield: ['Swamp', 'Swamp', 'Swamp'] },
      p2: { hand: ['Shivan Dragon', 'Serra Angel', 'Hill Giant'], battlefield: ['Library of Leng'] },
    });
    s = { ...s, playerControl: [{ id: 'pc1', controller: 'p1', player: 'p2', during: 'turn', active: true, timestamp: 1 } as never] };
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Mind Rot', 'hand', 'p1') });
    for (let i = 0; i < 20 && s.pending; i++) {
      const d = s.pending!;
      const by = d.player;
      const reply = (a: unknown) => act(s, { type: 'answer', player: by, decisionId: d.id, answer: a as never });
      if (d.kind === 'chooseTargets') s = reply({ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (d.kind === 'payCost') s = reply({ kind: 'payCost', auto: true });
      else if (d.kind === 'yesNo') s = reply({ kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseObjects') s = reply({ kind: 'chooseObjects', ids: [find(s, 'Shivan Dragon', 'hand', 'p2'), find(s, 'Serra Angel', 'hand', 'p2')] });
      else if (d.kind === 'priority' && s.zones.stack.length > 0) s = act(s, { type: 'pass', player: d.player });
      else break;
    }
    expect(s.zones.library.p2!.slice(0, 2).map((id) => nameOf(s, id)).sort()).toEqual(['Serra Angel', 'Shivan Dragon']);
    expect(texts(s, 'p1').filter((t) => /Shivan Dragon/.test(t)).length).toBeGreaterThan(0);
    expect(texts(s, null).filter((t) => /Shivan Dragon|Serra Angel/.test(t))).toEqual([]);
  });
});

describe('a card revealed to every player stays public: a spectator reads its name (CR 701.20a)', () => {
  const PEEK = compileCard({ name: 'Test Peek', layout: 'normal', mana_cost: '{W}', type_line: 'Sorcery', colors: ['W'], oracle_text: 'Reveal the top two cards of your library. Put them into your hand.' } as OracleCard);
  const PICK = compileCard({ name: 'Test Pick', layout: 'normal', mana_cost: '{W}', type_line: 'Sorcery', colors: ['W'],
    oracle_text: 'Reveal the top four cards of your library. You may put a creature card from among them into your hand. Put the rest into your graveyard.' } as OracleCard);
  function play(card: string, lost: boolean): GameState {
    let s: GameState = mpScenario({ cards: ['Grizzly Bears', 'Hill Giant'], defs: [PEEK, PICK], zones: { p1: { hand: [card], battlefield: ['Plains'], library: ['Grizzly Bears', 'Hill Giant'] } } });
    if (lost) s = concede(s, 'p4').state;
    s = castAuto(s, card);
    for (let i = 0; i < 30 && s.pending; i++) {
      const d = s.pending as { kind: string; player: PlayerId; id: string; options?: unknown[] };
      const reply = (a: unknown) => act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: a as never });
      if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else if (d.kind === 'chooseObjects') s = reply({ kind: 'chooseObjects', ids: [(d.options as string[]).find((id) => nameOf(s, id) === 'Hill Giant') ?? d.options![0]] });
      else if (d.kind === 'chooseOption') s = reply({ kind: 'chooseOption', ids: [(d.options![0] as { id: string }).id] });
      else break;
    }
    return s;
  }
  it.each([false, true])('revealed and put into the hand (a player has lost: %s)', (lost) => {
    expect(PEEK.automation.level).toBe('full');
    const s = play('Test Peek', lost);
    expect(s.zones.hand.p1!.map((id) => nameOf(s, id))).toContain('Hill Giant');
    for (const v of ['p2', 'p3', null] as const) expect(texts(s, v)).toContain("Hill Giant is put into its owner's hand.");
  });
  it('the card chosen from among the revealed cards is named in the choice line', () => {
    expect(PICK.automation.level).toBe('full');
    const s = play('Test Pick', false);
    for (const v of ['p2', null] as const) expect(texts(s, v)).toContain('Alice chooses Hill Giant.');
  });
});

describe('cards put on top of a library whose top card is revealed: only the card that ends on top is revealed (CR 401.2)', () => {
  it('Brainstorm puts two cards back', () => {
    const BS = compileCard({ name: 'Brainstorm', layout: 'normal', mana_cost: '{U}', type_line: 'Instant', colors: ['U'], oracle_text: 'Draw three cards, then put two cards from your hand on top of your library in any order.' } as OracleCard);
    expect(BS.automation.level).toBe('full');
    let s: GameState = scenario(['Island', 'Grizzly Bears', 'Hill Giant', 'Serra Angel'], {
      defs: [REVEALER, BS], p1: { hand: ['Brainstorm', 'Grizzly Bears', 'Hill Giant'], battlefield: ['Island', 'Test Revealer'], library: ['Serra Angel', 'Island', 'Island', 'Island'] },
    });
    s = castAuto(s, 'Brainstorm');
    for (let i = 0; i < 40 && s.pending; i++) {
      const d = s.pending as { kind: string; player: PlayerId; id: string; options?: string[]; min?: number; max?: number; items?: { id: string }[] };
      const reply = (a: unknown) => act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: a as never });
      if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else if (d.kind === 'chooseObjects') { const ids = d.options!.filter((id) => /Bears|Giant/.test(nameOf(s, id))); s = reply({ kind: 'chooseObjects', ids: ids.slice(0, d.max) }); }
      else if (d.kind === 'orderObjects' || d.kind === 'order') s = reply({ kind: 'order', ids: d.items!.map((x) => x.id) });
      else break;
    }
    expect(s.zones.library.p1!.slice(0, 2).map((id) => nameOf(s, id)).sort()).toEqual(['Grizzly Bears', 'Hill Giant']);
    for (const v of ['p2', null] as const) expect(texts(s, v).filter((t) => /(Grizzly Bears|Hill Giant) is put into/.test(t))).toEqual([]);
  });
});
