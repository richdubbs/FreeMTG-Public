/**
 * Commander group F, round edh-f-12: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (wordings invented,
 * design 6.10), 4-player games, each with its negative cases.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId } from '../../../src/index';
import { act, answer, find, mpScenario, pass, passUntil } from '../../m12/rules/helpers';
import { card, full, resolveAll, settle } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';

const defOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const names = (s: GameState, ids: readonly ObjectId[] | undefined): string[] => (ids ?? []).map((id) => defOf(s, id));
const handOf = (s: GameState, p: string): string[] => names(s, s.zones.hand[p]).filter((n) => n !== 'Plains').sort();
const onField = (s: GameState, name: string, controller?: string): ObjectId | undefined => s.zones.battlefield.find((id) => defOf(s, id) === name && (controller === undefined || s.objects[id]!.controller === controller));
const passUntilPriority = (s0: GameState, player: string): GameState => { let s = s0; for (let guard = 0; guard < 8 && !(s.pending?.kind === 'priority' && s.pending.player === player); guard++) s = pass(s); return s; };
const toStep = (s: GameState, step: string): GameState => passUntil(s, (x) => x.turn.step === step && x.pending?.kind === 'priority', `the ${step} step`);
const castAs = (s: GameState, name: string, player: string, picks: Parameters<typeof settle>[1] = {}): GameState => settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never), picks);
const target = (id: ObjectId) => ({ targets: [{ kind: 'object', id }] }) as never;
const activations = (s: GameState, player: string, source: ObjectId) => legalActions(s, player).filter((a) => a.kind === 'activate' && (a as { object?: ObjectId }).object === source);
const plains = (n: number): string[] => Array(n).fill('Plains') as string[];
/** Answer every decision until the stack is empty and a player has priority: options by label (`option`), objects by name (`objects`), yes to questions. */
const run = (s0: GameState, want: { options?: string[]; objects?: string[]; targets?: unknown[] } = {}): { s: GameState; offered: string[][] } => {
  let s = s0;
  const offered: string[][] = [];
  for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: want.targets ?? [] } as never);
    else if (d.kind === 'chooseOption') {
      const options = (d as unknown as { options: { id: string; label: string }[] }).options;
      offered.push(options.map((o) => o.label));
      const pick = options.find((o) => (want.options ?? []).some((w) => o.label === w || o.id === w)) ?? options[0]!;
      s = answer(s, { kind: 'chooseOption', ids: [pick.id] } as DecisionAnswer);
    } else if (d.kind === 'chooseObjects') {
      const options = (d as unknown as { options: ObjectId[]; min: number }).options;
      offered.push(options.map((id) => defOf(s, id)));
      const pick = options.find((id) => (want.objects ?? []).includes(defOf(s, id)));
      s = answer(s, { kind: 'chooseObjects', ids: pick !== undefined ? [pick] : options.slice(0, (d as unknown as { min: number }).min) } as DecisionAnswer);
    } else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
  }
  return { s, offered };
};

describe('CR 603.7, 701.26b, 701.19c: "{T}: Gain control of target creature for as long as you control ~. When ~ leaves the battlefield or becomes untapped, destroy that creature. It can\'t be regenerated." (Merieke Ri Berit)', () => {
  const MERIEKE = card('Test Warden', 'Legendary Creature — Human', "Test Warden doesn't untap during your untap step.\n{T}: Gain control of target creature for as long as you control Test Warden. When Test Warden leaves the battlefield or becomes untapped, destroy that creature. It can't be regenerated.", ['1', '1']);
  const GRUNT = card('Test Grunt', 'Creature — Goblin', '', ['2', '2']);
  const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
  const WAKE = card('Test Wake', 'Instant', 'Untap target creature.');
  const start = (): GameState => mpScenario({ defs: [MERIEKE, GRUNT, DOOM, WAKE], zones: { p1: { battlefield: ['Test Warden'], hand: ['Test Doom', 'Test Wake'] }, p2: { battlefield: ['Test Grunt'] } } });
  const take = (s0: GameState): GameState => { const a = activations(s0, 'p1', onField(s0, 'Test Warden')!); expect(a.length).toBe(1); return run(act(s0, a[0]!.action as never), { targets: [{ kind: 'object', id: onField(s0, 'Test Grunt')! }] }).s; };
  it('is full', () => expect(full(MERIEKE)).toBe(true));
  it('you control the creature while the Warden stays tapped under your control', () => {
    const s1 = take(start());
    expect(s1.objects[onField(s1, 'Test Grunt')!]!.controller).toBe('p1');
    expect(s1.objects[onField(s1, 'Test Warden')!]!.tapped).toBe(true);
    const s2 = toStep(s1, 'end');
    expect(s2.objects[onField(s2, 'Test Grunt')!]!.controller).toBe('p1');
  });
  it('when the Warden becomes untapped the creature is destroyed (it goes to its owner\'s graveyard)', () => {
    const s1 = take(start());
    const s2 = resolveAll(castAs(s1, 'Test Wake', 'p1', target(onField(s1, 'Test Warden')!)));
    expect(onField(s2, 'Test Grunt')).toBeUndefined();
    expect(names(s2, s2.zones.graveyard['p2'])).toContain('Test Grunt');
    expect(onField(s2, 'Test Warden')).toBeDefined();
  });
  it('when the Warden leaves the battlefield the creature is destroyed', () => {
    const s1 = take(start());
    const s2 = resolveAll(castAs(s1, 'Test Doom', 'p1', target(onField(s1, 'Test Warden')!)));
    expect(onField(s2, 'Test Grunt')).toBeUndefined();
    expect(names(s2, s2.zones.graveyard['p2'])).toContain('Test Grunt');
  });
  it('negative: untapping ANOTHER creature destroys nothing', () => {
    const s1 = take(start());
    const s2 = resolveAll(castAs(s1, 'Test Wake', 'p1', target(onField(s1, 'Test Grunt')!)));
    expect(s2.objects[onField(s2, 'Test Grunt')!]!.controller).toBe('p1');
  });
  it('the destruction can\'t be regenerated away', () => {
    const TROLL = card('Test Troll', 'Creature — Troll', '{0}: Regenerate this creature.', ['2', '2']);
    const s0 = mpScenario({ defs: [MERIEKE, TROLL, DOOM, WAKE], zones: { p1: { battlefield: ['Test Warden'], hand: ['Test Wake'] }, p2: { battlefield: ['Test Troll'] } } });
    const a = activations(s0, 'p1', onField(s0, 'Test Warden')!);
    const s1 = run(act(s0, a[0]!.action as never), { targets: [{ kind: 'object', id: onField(s0, 'Test Troll')! }] }).s;
    const regen = activations(s1, 'p1', onField(s1, 'Test Troll')!);
    const s2 = regen.length > 0 ? run(act(s1, regen[0]!.action as never)).s : s1;
    const s3 = resolveAll(castAs(s2, 'Test Wake', 'p1', target(onField(s2, 'Test Warden')!)));
    expect(onField(s3, 'Test Troll')).toBeUndefined();
  });
});

describe('CR 603.4, 208.1: "At the beginning of combat on your turn, if you control each creature on the battlefield with the greatest power, gain control of target creature an opponent controls until end of turn. Untap that creature. It gains haste until end of turn." (Might Makes Right)', () => {
  const MIGHT = card('Test Strong Arm', 'Enchantment', 'At the beginning of combat on your turn, if you control each creature on the battlefield with the greatest power, gain control of target creature an opponent controls until end of turn. Untap that creature. It gains haste until end of turn.');
  const mk = (n: string, p: string): CardDef => card(n, 'Creature — Giant', '', [p, p]);
  const DEFS = [MIGHT, mk('Test Big', '5'), mk('Test Mid', '3'), mk('Test Small', '1'), mk('Test Rival', '5')];
  const combat = (mine: string[], theirs: string[], p3: string[] = []): GameState => {
    const s0 = mpScenario({ defs: DEFS, zones: { p1: { battlefield: ['Test Strong Arm', ...mine] }, p2: { battlefield: theirs.map((name) => ({ name, tapped: true })) }, p3: { battlefield: p3 } } });
    return run(passUntil(s0, (x) => x.turn.step === 'beginCombat' || x.pending?.kind !== 'priority', 'the beginning of combat', 30), { targets: theirs.length > 0 ? [{ kind: 'object', id: onField(s0, theirs[0]!)! }] : [] }).s;
  };
  it('is full', () => expect(full(MIGHT)).toBe(true));
  it('with the single greatest power yours, you gain control of the target until end of turn, it untaps and has haste', () => {
    const s = combat(['Test Big'], ['Test Mid']);
    const mid = onField(s, 'Test Mid')!;
    expect(s.objects[mid]!.controller).toBe('p1');
    expect(s.objects[mid]!.tapped).toBe(false);
    const later = passUntil(s, (x) => x.turn.activePlayer === 'p2', "p2's turn", 400);
    expect(later.objects[onField(later, 'Test Mid')!]!.controller).toBe('p2');
  });
  it('negative: a tie for the greatest power with another player\'s creature (any other player) does not trigger it', () => {
    expect(combat(['Test Big'], ['Test Rival']).objects[onField(combat(['Test Big'], ['Test Rival']), 'Test Rival')!]!.controller).toBe('p2');
    const s = combat(['Test Big'], ['Test Mid'], ['Test Rival']);
    expect(s.objects[onField(s, 'Test Mid')!]!.controller).toBe('p2');
  });
  it('negative: an opponent with the greatest power, or no creature of yours at all, does not trigger it', () => {
    const a = combat(['Test Small'], ['Test Mid']);
    expect(a.objects[onField(a, 'Test Mid')!]!.controller).toBe('p2');
    const b = combat([], ['Test Mid']);
    expect(b.objects[onField(b, 'Test Mid')!]!.controller).toBe('p2');
  });
  it('several creatures of yours tied for the greatest power still count (you control each of them)', () => {
    const s = combat(['Test Big', 'Test Rival'], ['Test Mid']);
    expect(s.objects[onField(s, 'Test Mid')!]!.controller).toBe('p1');
  });
});

describe('CR 701.20a, 608.2c, 110.2a: "At the beginning of your upkeep, each player reveals the top card of their library. If all cards revealed this way are creature cards, put those cards onto the battlefield under their owners\' control." (Game Preserve)', () => {
  const PRESERVE = card('Test Wild Park', 'Enchantment', "At the beginning of your upkeep, each player reveals the top card of their library. If all cards revealed this way are creature cards, put those cards onto the battlefield under their owners' control.");
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const GEM = card('Test Gem', 'Artifact', '');
  /** p4 holds the enchantment; play goes p1 -> p4, so p4's first upkeep is the first time it triggers. `tops[i]` is the top card of player i+1 then (p1..p3 draw one card on the way). */
  const upkeep = (tops: (string | null)[]): GameState => {
    const zones: Record<string, { battlefield?: string[]; library?: string[] }> = { p4: { battlefield: ['Test Wild Park'] } };
    tops.forEach((t, i) => { if (t !== null) { const p = `p${i + 1}`; zones[p] = { ...(zones[p] ?? {}), library: i < 3 ? ['Plains', t] : [t] }; } });
    const s0 = mpScenario({ defs: [PRESERVE, BEAR, GEM], zones: zones as never });
    const s1 = passUntil(s0, (x) => x.turn.activePlayer === 'p4' && x.turn.step === 'upkeep', "p4's upkeep", 2000);
    return run(s1).s;
  };
  const field = (s: GameState, p: string): string[] => names(s, s.zones.battlefield.filter((id) => s.objects[id]!.controller === p)).filter((n) => n !== 'Test Wild Park');
  it('is full', () => expect(full(PRESERVE)).toBe(true));
  it('four creature cards on top: each enters under its owner\'s control', () => {
    const s = upkeep(['Test Bear', 'Test Bear', 'Test Bear', 'Test Bear']);
    for (const p of ['p1', 'p2', 'p3', 'p4']) expect(field(s, p), p).toEqual(['Test Bear']);
  });
  it('negative: one noncreature card among them: nothing enters and every card stays on top of its library', () => {
    const s = upkeep(['Test Bear', 'Test Gem', 'Test Bear', 'Test Bear']);
    for (const p of ['p1', 'p2', 'p3', 'p4']) expect(field(s, p), p).toEqual([]);
    expect(defOf(s, s.zones.library['p4']![0]!)).toBe('Test Bear');
    expect(defOf(s, s.zones.library['p2']![0]!)).toBe('Test Gem');
  });
});

describe('CR 608.2c-d, 105.1, 615.1: "{2}{W}, {T}: Choose a permanent you control. Prevent all combat damage target creature would deal this turn if it shares a color with that permanent." (Guard Dogs)', () => {
  const colored = (name: string, type: string, text: string, colors: string[], pt?: [string, string]): CardDef =>
    compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
  const DOGS = colored('Test Watch Hounds', 'Creature — Dog', '{T}: Choose a permanent you control. Prevent all combat damage target creature would deal this turn if it shares a color with that permanent.', ['W'], ['2', '2']);
  const RED = colored('Test Red Raider', 'Creature — Goblin', '', ['R'], ['3', '3']);
  const BANNER = colored('Test Red Banner', 'Enchantment', '', ['R']);
  const GEM = colored('Test Grey Gem', 'Artifact', '', []);
  /** p1 guards (choosing `chosen`) against the Raider during p2's attack on p1; returns p1's life lost in that combat. */
  const lost = (chosen: string | null): number => {
    const s0 = mpScenario({ defs: [DOGS, RED, BANNER, GEM], zones: { p1: { battlefield: ['Test Watch Hounds', 'Test Red Banner', 'Test Grey Gem'] }, p2: { battlefield: ['Test Red Raider'] } } });
    let s = passUntil(s0, (x) => x.turn.activePlayer === 'p2' && x.pending?.kind === 'declareAttackers', "p2's attack", 400);
    s = declareAttackers(s, [[onField(s, 'Test Red Raider')!, 'p1']]);
    const life = s.players.find((p) => p.id === 'p1')!.life;
    if (chosen !== null) {
      s = passUntilPriority(s, 'p1');
      const a = activations(s, 'p1', onField(s, 'Test Watch Hounds')!);
      expect(a.length).toBe(1);
      s = run(act(s, a[0]!.action as never), { targets: [{ kind: 'object', id: onField(s, 'Test Red Raider')! }], objects: [chosen] }).s;
    }
    for (let guard = 0; guard < 40 && s.turn.step !== 'main2'; guard++) s = s.pending?.kind === 'declareBlockers' ? declareBlockers(s, []) : settle(s.pending?.kind === 'priority' ? pass(s) : s);
    return life - s.players.find((p) => p.id === 'p1')!.life;
  };
  it('is full', () => expect(full(DOGS)).toBe(true));
  it('choosing a permanent that shares a color with the attacker prevents its combat damage', () => expect(lost('Test Red Banner')).toBe(0));
  it('negative: a chosen permanent of another color, or a colorless one, prevents nothing', () => {
    expect(lost('Test Watch Hounds')).toBe(3);
    expect(lost('Test Grey Gem')).toBe(3);
  });
  it('negative: without the ability the attacker deals its damage', () => expect(lost(null)).toBe(3));
});

describe('CR 701.20a, 701.9a, 608.2c: "{T}: Reveal your hand and discard a card of target opponent\'s choice. Then that player reveals their hand and discards a card of your choice. Activate only as a sorcery." (Rakdos Augermage)', () => {
  const MAGE = card('Test Auger', 'Creature — Human Wizard', "First strike\n{T}: Reveal your hand and discard a card of target opponent's choice. Then that player reveals their hand and discards a card of your choice. Activate only as a sorcery.", ['3', '2']);
  const A = card('Test Card A', 'Artifact', '');
  const B = card('Test Card B', 'Artifact', '');
  const C = card('Test Card C', 'Artifact', '');
  const D = card('Test Card D', 'Artifact', '');
  const auger = (mine: string[], theirs: string[], picks: string[]) => {
    const s0 = mpScenario({ defs: [MAGE, A, B, C, D], zones: { p1: { battlefield: ['Test Auger'], hand: mine }, p2: { hand: theirs } } });
    const a = activations(s0, 'p1', onField(s0, 'Test Auger')!);
    expect(a.length).toBe(1);
    const asked: string[] = [];
    let s = act(s0, a[0]!.action as never);
    for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (d.kind === 'chooseObjects') {
        const options = (d as unknown as { options: ObjectId[] }).options;
        asked.push(`${d.player}:${options.map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort().join('+')}`);
        const pick = options.find((id) => picks.includes(defOf(s, id))) ?? options[0];
        s = answer(s, { kind: 'chooseObjects', ids: pick === undefined ? [] : [pick] } as DecisionAnswer);
      } else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return { s, asked };
  };
  it('is full', () => expect(full(MAGE)).toBe(true));
  it('the opponent chooses the card you discard from your revealed hand, then you choose the card they discard from theirs', () => {
    const { s, asked } = auger(['Test Card A', 'Test Card B'], ['Test Card C', 'Test Card D'], ['Test Card B', 'Test Card D']);
    expect(asked).toEqual(['p2:Test Card A+Test Card B', 'p1:Test Card C+Test Card D']);
    expect(handOf(s, 'p1')).toEqual(['Test Card A']);
    expect(handOf(s, 'p2')).toEqual(['Test Card C']);
    expect(names(s, s.zones.graveyard['p1'])).toContain('Test Card B');
    expect(names(s, s.zones.graveyard['p2'])).toContain('Test Card D');
  });
  it('negative: no other player\'s hand is touched', () => {
    const s0 = mpScenario({ defs: [MAGE, A, B, C, D], zones: { p1: { battlefield: ['Test Auger'], hand: ['Test Card A'] }, p2: { hand: ['Test Card C'] }, p3: { hand: ['Test Card D'] } } });
    const a = activations(s0, 'p1', onField(s0, 'Test Auger')!);
    const s = run(act(s0, a[0]!.action as never), { targets: [{ kind: 'player', id: 'p2' }] }).s;
    expect(handOf(s, 'p3')).toEqual(['Test Card D']);
    expect(handOf(s, 'p2')).toEqual([]);
  });
  it('negative: it is a sorcery-speed ability (not offered in another player\'s turn)', () => {
    const s0 = mpScenario({ defs: [MAGE, A, B, C, D], zones: { p1: { battlefield: ['Test Auger'], hand: ['Test Card A'] }, p2: { hand: ['Test Card C'] } } });
    const s1 = passUntil(s0, (x) => x.turn.activePlayer === 'p2' && x.pending?.kind === 'priority' && x.pending.player === 'p1', "p1's priority in p2's turn", 400);
    expect(activations(s1, 'p1', onField(s1, 'Test Auger')!).length).toBe(0);
  });
});

describe('CR 608.2c, 701.23a, 201.2: "Reveal a card from your hand. Search your library for a card with the same name as that card, reveal it, put it into your hand, then shuffle. / Hellbent — If you have no cards in hand, instead search your library for a card, put it into your hand, then shuffle." (Infernal Tutor)', () => {
  const TUTOR = card('Test Dark Lesson', 'Sorcery', 'Reveal a card from your hand. Search your library for a card with the same name as that card, reveal it, put it into your hand, then shuffle.\nHellbent — If you have no cards in hand, instead search your library for a card, put it into your hand, then shuffle.');
  const TWIN = card('Test Twin', 'Artifact', '');
  const OTHER = card('Test Other', 'Artifact', '');
  const tutor = (hand: string[], want: string) => {
    const s0 = mpScenario({ defs: [TUTOR, TWIN, OTHER], zones: { p1: { hand: ['Test Dark Lesson', ...hand], library: ['Plains', 'Test Twin', 'Test Other'] } } });
    const drawn = s0.zones.hand['p1']!.find((id) => defOf(s0, id) === 'Plains');
    const s1 = drawn === undefined ? s0 : { ...s0, zones: { ...s0.zones, hand: { ...s0.zones.hand, p1: s0.zones.hand['p1']!.filter((id) => id !== drawn) }, library: { ...s0.zones.library, p1: [drawn, ...s0.zones.library['p1']!] } }, objects: { ...s0.objects, [drawn]: { ...s0.objects[drawn]!, zone: 'library' } } } as GameState;
    return run(act(s1, { type: 'cast', player: 'p1', card: find(s1, 'Test Dark Lesson', 'hand', 'p1') } as never), { objects: [want] });
  };
  it('is full', () => expect(full(TUTOR)).toBe(true));
  it('with a card in hand: it is revealed and only a card with the same name can be found', () => {
    const { s, offered } = tutor(['Test Twin'], 'Test Twin');
    expect(offered.at(-1)!.every((n) => n === 'Test Twin')).toBe(true);
    expect(handOf(s, 'p1')).toEqual(['Test Twin', 'Test Twin']);
  });
  it('hellbent: with no other card in hand, any card of the library can be found', () => {
    const { s, offered } = tutor([], 'Test Other');
    expect(offered.at(-1)).toContain('Test Other');
    expect(offered.at(-1)).toContain('Test Twin');
    expect(handOf(s, 'p1')).toEqual(['Test Other']);
  });
  it('negative: with a card in hand a card of another name is not offered', () => {
    const { s, offered } = tutor(['Test Twin'], 'Test Other');
    expect(offered.at(-1)).not.toContain('Test Other');
    expect(handOf(s, 'p1')).not.toContain('Test Other');
  });
});
