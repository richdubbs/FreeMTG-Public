/**
 * Commander group F, third wave, part 20, round edh-h-20 (2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default
 * compiler (invented names, the cards' wordings, design 6.10), with their negative cases. CR cites from memory (unverified).
 *
 *   CR 700.2e, 601.7a, 608.2c        "An opponent chooses one -- • ... • You put a -1/-1 counter on each creature that player controls and ~ deals 4 damage to that player." (Misfortune):
 *                                    "that player" is the opponent who chose the mode, also when the controller has several opponents
 *   CR 118.12, 101.4, 406.3, 510.1   "Whenever ~ attacks or blocks, any player may exile three cards from their graveyard. If a player does, ~ assigns no combat damage this turn." (Carrion Wurm)
 *   CR 406.1, 108.3, 613.4c, 611.3a  "~ gets +2/+2 as long as an opponent owns a card in exile." (Warden of the Beyond)
 *   CR 702.16a-f, 205.4a             "Protection from snow" (Ronom Hulk)
 *   CR 607.2a, 201.2, 115.1, 608.2b  "{U}{U}, Sacrifice ~: Counter target spell with the same name as a card exiled with ~." (Mindreaver)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const ctr = (s: GameState, id: ObjectId, kind: string): number => s.objects[id]?.counters[kind] ?? 0;
const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id); return `${c.power}/${c.toughness}`; };

interface Asked { kind: string; player: PlayerId; prompt: string }
/** Answer every decision until the stack is empty and a player has priority: `pick` answers a decision (undefined: the default below); the decisions asked are returned. */
function run(s0: GameState, pick: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | undefined = () => undefined): { s: GameState; asked: Asked[] } {
  let s = s0;
  const asked: Asked[] = [];
  for (let guard = 0; guard < 80 && !s.result && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
    const d = s.pending!;
    if (d.kind === 'priority') { s = pass(s); continue; }
    asked.push({ kind: d.kind, player: d.player, prompt: (d as { prompt?: string }).prompt ?? '' });
    const a = pick(d, s);
    if (a !== undefined) s = answer(s, a);
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: d.options.filter((o) => !o.disabled).slice(0, d.min).map((o) => o.id) });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return { s, asked };
}

describe('CR 700.2e, 601.7a, 608.2c: "An opponent chooses one -- • You put a +1/+1 counter on each creature you control and gain 4 life. • You put a -1/-1 counter on each creature that player controls and ~ deals 4 damage to that player."', () => {
  const HEX = card('Test Ill Luck', 'Sorcery', 'An opponent chooses one —\n• You put a +1/+1 counter on each creature you control and gain 4 life.\n• You put a -1/-1 counter on each creature that player controls and Test Ill Luck deals 4 damage to that player.');
  const OX = card('Test Ox', 'Creature — Ox', '', ['3', '3']);
  const game = (players = 3): GameState => mpScenario({ players, defs: [HEX, OX], zones: { p1: { hand: ['Test Ill Luck'], battlefield: ['Test Ox'] }, p2: { battlefield: ['Test Ox', 'Test Ox'] }, p3: { battlefield: ['Test Ox'] } } });
  /** p1 casts it; `who` is the opponent p1 lets choose, `mode` the 0-based mode that opponent picks. */
  const cast = (s0: GameState, who: PlayerId, mode: number) => run(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Ill Luck', 'hand', 'p1') }), (d) => {
    if (d.kind !== 'chooseOption') return undefined;
    if (d.player === 'p1') return { kind: 'chooseOption', ids: [d.options.find((o) => o.id === who)!.id] };
    return { kind: 'chooseOption', ids: [d.options[mode]!.id] };
  });
  it('is automated; the second mode names the opponent who chooses (the header\'s "an opponent")', () => {
    expect(full(HEX)).toBe(true);
    const json = JSON.stringify(HEX.faces[0]!.abilities);
    expect(json).toContain('"chooser":{"ref":"anOpponent"}');
    expect(json).toContain('{"op":"putCounters","on":{"ref":"each","filter":{"types":["Creature"],"controller":{"ref":"anOpponent"}}},"kind":"-1/-1","count":1}');
    expect(json).toContain('"to":{"ref":"anOpponent"}');
  });
  it('three players: the controller decides which opponent chooses (CR 601.7a); that opponent chooses the mode; the second mode hits THAT opponent and their creatures, nobody is asked again', () => {
    const r = cast(game(), 'p3', 1);
    expect(r.asked.filter((a) => a.kind === 'chooseOption').map((a) => a.player)).toEqual(['p1', 'p3']);
    expect(life(r.s, 'p3')).toBe(16);
    expect(on(r.s, 'Test Ox', 'p3').map((id) => ctr(r.s, id, '-1/-1'))).toEqual([1]);
    // negative: the other opponent and the controller are untouched
    expect(life(r.s, 'p2')).toBe(20);
    expect(life(r.s, 'p1')).toBe(20);
    expect(on(r.s, 'Test Ox', 'p2').map((id) => ctr(r.s, id, '-1/-1'))).toEqual([0, 0]);
    expect(on(r.s, 'Test Ox', 'p1').map((id) => ctr(r.s, id, '-1/-1'))).toEqual([0]);
  });
  it('the other opponent chosen: the second mode hits that one instead (both of their creatures)', () => {
    const r = cast(game(), 'p2', 1);
    expect(life(r.s, 'p2')).toBe(16);
    expect(on(r.s, 'Test Ox', 'p2').map((id) => ctr(r.s, id, '-1/-1'))).toEqual([1, 1]);
    expect(life(r.s, 'p3')).toBe(20);
    expect(on(r.s, 'Test Ox', 'p3').map((id) => ctr(r.s, id, '-1/-1'))).toEqual([0]);
  });
  it('the first mode chosen by the opponent: the controller\'s creatures get +1/+1 counters and the controller gains 4 life; no opponent is hurt', () => {
    const r = cast(game(), 'p3', 0);
    expect(life(r.s, 'p1')).toBe(24);
    expect(on(r.s, 'Test Ox', 'p1').map((id) => ctr(r.s, id, '+1/+1'))).toEqual([1]);
    expect(life(r.s, 'p2')).toBe(20);
    expect(life(r.s, 'p3')).toBe(20);
    expect([...on(r.s, 'Test Ox', 'p2'), ...on(r.s, 'Test Ox', 'p3')].map((id) => ctr(r.s, id, '+1/+1') + ctr(r.s, id, '-1/-1'))).toEqual([0, 0, 0]);
  });
  it('a copy keeps the mode and the opponent who chose it (CR 707.10), whoever controls the copy: copied by the caster or by that opponent, the copy hits that opponent again', () => {
    const TWIN = card('Test Twin', 'Instant', 'Copy target instant or sorcery spell. You may choose new targets for the copy.');
    for (const copier of ['p1', 'p2'] as PlayerId[]) {
      let s = mpScenario({ players: 3, defs: [HEX, TWIN, OX], zones: { p1: { hand: ['Test Ill Luck', 'Test Twin'], battlefield: ['Test Ox'] }, p2: { hand: ['Test Twin'], battlefield: ['Test Ox', 'Test Ox'] }, p3: { battlefield: ['Test Ox'] } } });
      s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Ill Luck', 'hand', 'p1') });
      for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
        const d = s.pending;
        s = d.kind === 'chooseOption' ? answer(s, { kind: 'chooseOption', ids: [d.player === 'p1' ? 'p2' : d.options[1]!.id] }) : answer(s, { kind: 'payCost', auto: true });
      }
      for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.pending.player !== copier; i++) s = pass(s);
      const r = run(act(s, { type: 'cast', player: copier, card: find(s, 'Test Twin', 'hand', copier) }), (d, t) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: d.objects.find((id) => t.objects[id]?.defId === 'Test Ill Luck')! }] } : undefined));
      expect(life(r.s, 'p2'), copier).toBe(12);
      expect(on(r.s, 'Test Ox', 'p2').map((id) => ctr(r.s, id, '-1/-1')), copier).toEqual([2, 2]);
      expect([life(r.s, 'p1'), life(r.s, 'p3')], copier).toEqual([20, 20]);
      expect([...on(r.s, 'Test Ox', 'p1'), ...on(r.s, 'Test Ox', 'p3')].map((id) => ctr(r.s, id, '-1/-1')), copier).toEqual([0, 0]);
    }
  });
  it('the opponent who chose is remembered on the spell (StackInfo.modeChooser) and gone with it', () => {
    let s = act(game(), { type: 'cast', player: 'p1', card: find(game(), 'Test Ill Luck', 'hand', 'p1') });
    for (let i = 0; i < 6 && s.pending && s.pending.kind === 'chooseOption'; i++) {
      const d = s.pending;
      s = answer(s, { kind: 'chooseOption', ids: [d.player === 'p1' ? 'p2' : d.options[1]!.id] });
    }
    const spell = s.zones.stack.map((id) => s.objects[id]!).find((o) => o.stack?.modes !== undefined)!;
    expect(spell.stack!.modeChooser).toBe('p2');
    expect(spell.stack!.modes).toEqual([1]);
  });
});

describe('CR 118.12, 101.4, 406.3, 510.1: "Whenever ~ attacks or blocks, any player may exile three cards from their graveyard. If a player does, ~ assigns no combat damage this turn."', () => {
  const WURM = card('Test Rot Wurm', 'Creature — Zombie Wurm', 'Whenever this creature attacks or blocks, any player may exile three cards from their graveyard. If a player does, this creature assigns no combat damage this turn.', ['6', '5']);
  const OX = card('Test Ox', 'Creature — Ox', '', ['3', '3']);
  const game = (gy: Partial<Record<PlayerId, number>>): GameState => mpScenario({ players: 3, defs: [WURM, OX], zones: {
    p1: { battlefield: ['Test Rot Wurm'], graveyard: Array(gy.p1 ?? 0).fill('Test Ox') as string[] },
    p2: { graveyard: Array(gy.p2 ?? 0).fill('Test Ox') as string[] },
    p3: { graveyard: Array(gy.p3 ?? 0).fill('Test Ox') as string[] },
  } });
  /** p1 attacks p2 with the Wurm; `payer` exiles three cards when asked. Returns the state after combat damage. */
  const attack = (s0: GameState, payer?: PlayerId) => {
    let s = advanceTo(s0, 1, 'declareAttackers');
    const wurm = on(s, 'Test Rot Wurm', 'p1')[0]!;
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: wurm, defender: 'p2' }] });
    const asked: Asked[] = [];
    for (let guard = 0; guard < 80 && !s.result && s.turn.step !== 'main2'; guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') { s = pass(s); continue; }
      asked.push({ kind: d.kind, player: d.player, prompt: (d as { prompt?: string }).prompt ?? '' });
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: d.player === payer });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(d.min, d.player === payer ? 3 : 0)) });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: d.options.filter((o) => !o.disabled).slice(0, d.min).map((o) => o.id) });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
      else throw new Error(`unexpected decision ${d.kind}`);
    }
    return { s, asked };
  };
  it('is automated', () => expect(full(WURM)).toBe(true));
  it('nobody pays: the Wurm deals its 6 combat damage', () => {
    const r = attack(game({ p1: 3, p2: 3, p3: 3 }));
    expect(life(r.s, 'p2')).toBe(14);
    expect(r.s.zones.exile.length).toBe(0);
    expect(r.asked.filter((a) => a.kind === 'yesNo').map((a) => a.player).sort()).toEqual(['p1', 'p2', 'p3']);
  });
  it('the defending player exiles three cards from their graveyard: no combat damage is assigned; the three cards are exiled, the other graveyards are untouched', () => {
    const r = attack(game({ p1: 3, p2: 4, p3: 3 }), 'p2');
    expect(life(r.s, 'p2')).toBe(20);
    expect(r.s.zones.exile.length).toBe(3);
    expect(r.s.zones.graveyard.p2!.length).toBe(1);
    expect(r.s.zones.graveyard.p1!.length).toBe(3);
    expect(r.s.zones.graveyard.p3!.length).toBe(3);
  });
  it('ANY player may pay: a third player (not attacked) exiles three cards and the Wurm assigns no combat damage', () => {
    const r = attack(game({ p3: 3 }), 'p3');
    expect(life(r.s, 'p2')).toBe(20);
    expect(r.s.zones.graveyard.p3!.length).toBe(0);
  });
  it('negative: a player with only two cards in their graveyard cannot pay (not offered, or the offer has no effect): the damage is dealt and nothing is exiled', () => {
    const r = attack(game({ p2: 2 }), 'p2');
    expect(life(r.s, 'p2')).toBe(14);
    expect(r.s.zones.exile.length).toBe(0);
    expect(r.s.zones.graveyard.p2!.length).toBe(2);
  });
});

describe('CR 406.1, 108.3, 613.4c, 611.3a: "~ gets +2/+2 as long as an opponent owns a card in exile."', () => {
  const WARDEN = card('Test Far Warden', 'Creature — Spirit', 'Vigilance\nThis creature gets +2/+2 as long as an opponent owns a card in exile.', ['2', '2']);
  const OX = card('Test Ox', 'Creature — Ox', '', ['3', '3']);
  const game = (z: Partial<Record<PlayerId, { exile?: string[]; graveyard?: string[]; battlefield?: string[] }>>): GameState =>
    mpScenario({ players: 3, defs: [WARDEN, OX], zones: { p1: { battlefield: ['Test Far Warden'], ...(z.p1 ?? {}) }, p2: z.p2 ?? {}, p3: z.p3 ?? {} } });
  const warden = (s: GameState): string => pt(s, on(s, 'Test Far Warden', 'p1')[0]!);
  it('is automated', () => expect(full(WARDEN)).toBe(true));
  it('2/2 while no opponent owns a card in exile', () => expect(warden(game({}))).toBe('2/2'));
  it('4/4 while an opponent owns a card in exile (either opponent); it is +2/+2 once, however many cards', () => {
    expect(warden(game({ p2: { exile: ['Test Ox'] } }))).toBe('4/4');
    expect(warden(game({ p3: { exile: ['Test Ox', 'Test Ox'] } }))).toBe('4/4');
    expect(warden(game({ p2: { exile: ['Test Ox'] }, p3: { exile: ['Test Ox'] } }))).toBe('4/4');
  });
  it('negative: your own card in exile, and an opponent\'s card in a graveyard or on the battlefield, do not count', () => {
    expect(warden(game({ p1: { battlefield: ['Test Far Warden'], exile: ['Test Ox'] } }))).toBe('2/2');
    expect(warden(game({ p2: { graveyard: ['Test Ox'] } }))).toBe('2/2');
    expect(warden(game({ p2: { battlefield: ['Test Ox'] } }))).toBe('2/2');
  });
  it('it follows the game: 4/4 when the card is exiled, 2/2 again when it leaves exile', () => {
    const s = game({ p2: { graveyard: ['Test Ox'] } });
    const ox = find(s, 'Test Ox', 'graveyard', 'p2');
    s.zones.graveyard.p2 = s.zones.graveyard.p2!.filter((id) => id !== ox);
    s.zones.exile.push(ox);
    s.objects[ox]!.zone = 'exile';
    expect(warden(s)).toBe('4/4');
    s.zones.exile = s.zones.exile.filter((id) => id !== ox);
    s.zones.graveyard.p2!.push(ox);
    s.objects[ox]!.zone = 'graveyard';
    expect(warden(s)).toBe('2/2');
  });
});

describe('CR 702.16a-f, 205.4a: "Protection from snow"', () => {
  const HULK = card('Test Thaw Hulk', 'Creature — Beast', 'Protection from snow', ['5', '6']);
  const SNOWMAN = card('Test Snow Ox', 'Snow Creature — Ox', '', ['3', '3']);
  const OX = card('Test Ox', 'Creature — Ox', '', ['3', '3']);
  const ZAP = card('Test Snow Zap', 'Snow Instant', 'Test Snow Zap deals 3 damage to target creature.');
  const BOLT = card('Test Plain Zap', 'Instant', 'Test Plain Zap deals 3 damage to target creature.');
  const game = (): GameState => mpScenario({ players: 3, defs: [HULK, SNOWMAN, OX, ZAP, BOLT], zones: { p1: { battlefield: ['Test Thaw Hulk'] }, p2: { battlefield: ['Test Snow Ox', 'Test Ox'], hand: ['Test Snow Zap', 'Test Plain Zap'] } } });
  it('is automated as protection from the supertype', () => {
    expect(full(HULK)).toBe(true);
    expect(JSON.stringify(HULK.faces[0]!.abilities)).toContain('"quality":"supertype:Snow"');
  });
  it('a snow spell cannot target it; a spell that is not snow can (CR 702.16b)', () => {
    let s = game();
    while (s.pending?.kind === 'priority' && s.pending.player !== 'p2') s = pass(s);
    const hulk = on(s, 'Test Thaw Hulk', 'p1')[0]!;
    const targetsOf = (name: string): ObjectId[] => {
      const t = act(s, { type: 'cast', player: 'p2', card: find(s, name, 'hand', 'p2') });
      const d = t.pending!;
      if (d.kind !== 'chooseTargets') throw new Error(`expected targets, got ${d.kind}`);
      return d.objects;
    };
    expect(targetsOf('Test Snow Zap')).not.toContain(hulk);
    expect(targetsOf('Test Snow Zap')).toContain(on(s, 'Test Ox', 'p2')[0]!);
    expect(targetsOf('Test Plain Zap')).toContain(hulk);
  });
  it('a snow creature cannot block it; a creature that is not snow can (CR 702.16f)', () => {
    let s = advanceTo(game(), 1, 'declareAttackers');
    const hulk = on(s, 'Test Thaw Hulk', 'p1')[0]!;
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: hulk, defender: 'p2' }] });
    for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'declareBlockers'; i++) s = pass(s);
    const d = s.pending!;
    if (d.kind !== 'declareBlockers') throw new Error(`expected blockers, got ${d.kind}`);
    expect(d.candidates.map((c) => c.id)).toContain(on(s, 'Test Ox', 'p2')[0]!);
    expect(d.candidates.find((c) => c.id === on(s, 'Test Ox', 'p2')[0]!)!.attackers).toContain(hulk);
    expect(d.candidates.filter((c) => c.id === on(s, 'Test Snow Ox', 'p2')[0]! && c.attackers.includes(hulk))).toEqual([]);
  });
});

describe('CR 607.2a, 201.2, 115.1, 608.2b: "Whenever you cast a spell that targets ~, exile the top three cards of target player\'s library." / "{0}, Sacrifice ~: Counter target spell with the same name as a card exiled with ~."', () => {
  const REAVER = card('Test Mind Thief', 'Creature — Human Wizard', "Whenever you cast a spell that targets this creature, exile the top three cards of target player's library.\n{0}, Sacrifice this creature: Counter target spell with the same name as a card exiled with this creature.", ['2', '1']);
  const BLESS = card('Test Blessing', 'Instant', 'Target creature gets +1/+1 until end of turn.');
  const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 1 damage to any target.');
  const JOLT = card('Test Jolt', 'Instant', 'Test Jolt deals 1 damage to any target.');
  const PIT = card('Test Pit', 'Instant', "Exile the top card of target player's library.");
  const defs = [REAVER, BLESS, ZAP, JOLT, PIT];
  const putOnTop = (s: GameState, p: PlayerId, name: string): void => {
    const id = Object.values(s.objects).find((o) => o.defId === name && o.zone === 'hand' && o.owner === p)!.id;
    s.zones.hand[p] = s.zones.hand[p]!.filter((x) => x !== id);
    s.objects[id]!.zone = 'library';
    s.zones.library[p]!.unshift(id);
  };
  const topIsFirst = (s: GameState): boolean => { const lib = s.zones.library.p2!; return s.objects[lib[0]!]!.defId === 'Test Zap' || s.objects[lib[lib.length - 1]!]!.defId === 'Test Zap'; };
  /** p1 casts the Blessing on the creature and names p2 for the trigger: the top three cards of p2's library are exiled with it. */
  const heroic = (s0: GameState) => {
    const thief = on(s0, 'Test Mind Thief', 'p1')[0]!;
    return run(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Blessing', 'hand', 'p1') }), (d) => {
      if (d.kind !== 'chooseTargets') return undefined;
      return { kind: 'chooseTargets', targets: d.objects.includes(thief) ? [{ kind: 'object', id: thief }] : [{ kind: 'player', id: 'p2' }] };
    }).s;
  };
  const counterAbility = (s: GameState) => legalActions(s, 'p1').filter((a) => a.kind === 'activate' && a.object === on(s, 'Test Mind Thief', 'p1')[0]);
  /** p2 casts `name` at p1 and passes priority to p1. */
  const p2Casts = (s0: GameState, name: string): GameState => {
    let s = s0;
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.pending.player !== 'p2'; i++) s = pass(s);
    s = act(s, { type: 'cast', player: 'p2', card: find(s, name, 'hand', 'p2') });
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      s = d.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] }) : d.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    }
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.pending.player !== 'p1'; i++) s = pass(s);
    return s;
  };
  /** p1 has the creature, a Blessing and a Pit; p2 holds a Test Zap and a Test Jolt, and a second Test Zap is the top card of p2's library. */
  const start = (): GameState => {
    const s = mpScenario({ players: 3, defs, zones: { p1: { battlefield: ['Test Mind Thief'], hand: ['Test Blessing', 'Test Pit'] }, p2: { hand: ['Test Zap', 'Test Jolt', 'Test Zap'] } } });
    putOnTop(s, 'p2', 'Test Zap');
    return s;
  };
  it('is automated: the target is a spell that shares a name with a card in the creature\'s linked exile (the words "exiled with ~" describe the card, not the spell)', () => {
    expect(full(REAVER)).toBe(true);
    const json = JSON.stringify(REAVER.faces[0]!.abilities);
    expect(json).toContain('"kind":"spell"');
    expect(json).toContain('"filter":{"sharesWith":{"with":{"ref":"each","filter":{"zone":"exile","is":{"ref":"linked","link":"exiled"},"isCard":true}},"quality":"name"}}');
  });
  it('the exiled card names what can be countered: a spell with that name is countered, though the creature was sacrificed to pay (the linked cards are read as it last existed)', () => {
    const s0 = start();
    expect(topIsFirst(s0)).toBe(true);
    let s = heroic(s0);
    const exiled = s.zones.exile.map((id) => s.objects[id]!.defId);
    if (!exiled.includes('Test Zap')) throw new Error(`the library top was not exiled: ${exiled.join(', ')}`);
    expect(exiled.length).toBe(3);
    s = p2Casts(s, 'Test Zap');
    const ab = counterAbility(s);
    expect(ab.length).toBe(1);
    const r = run(act(s, ab[0]!.action as never), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: d.objects[0]! }] } : undefined));
    expect(life(r.s, 'p1')).toBe(20); // the Zap was countered
    expect(on(r.s, 'Test Mind Thief', 'p1')).toEqual([]);
    expect(r.s.zones.graveyard.p2!.map((id) => r.s.objects[id]!.defId)).toContain('Test Zap');
  });
  it('negative: a spell with another name is no legal target (the ability cannot be activated for it)', () => {
    let s = heroic(start());
    s = p2Casts(s, 'Test Jolt');
    expect(counterAbility(s)).toEqual([]);
    const r = run(s);
    expect(life(r.s, 'p1')).toBe(19);
  });
  it('negative: with nothing exiled with it, no spell is a legal target; a card exiled by ANOTHER spell does not count', () => {
    let s = start();
    s = p2Casts(s, 'Test Zap');
    expect(counterAbility(s)).toEqual([]);
    s = run(s).s;
    // p1 exiles the top card of p2's library (a Test Zap) with another spell: it is not exiled with the creature
    let t = start();
    t = run(act(t, { type: 'cast', player: 'p1', card: find(t, 'Test Pit', 'hand', 'p1') }), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } : undefined)).s;
    expect(t.zones.exile.map((id) => t.objects[id]!.defId)).toEqual(['Test Zap']);
    t = p2Casts(t, 'Test Zap');
    expect(counterAbility(t)).toEqual([]);
  });
});
