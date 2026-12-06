/**
 * Round edh-j-11 (Commander group B/D, part 11): the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the
 * game's default compiler, with the negative cases. CR cites from memory, unverified.
 *
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, advanceTo, answer, find, labels, life, pass, scenario } from '../../m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../m4/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}', colors: string[] = []): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const automated = (d: CardDef): boolean => !JSON.stringify(d.faces).includes('"op":"manual"') && !JSON.stringify(d.faces).includes('"kind":"manual"') && d.automation.level === 'full';
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });

type Opts = { targets?: TargetChoice[][]; answers?: DecisionAnswer[]; x?: number; method?: string };
function settle(s0: GameState, opts: Opts = {}): GameState {
  let s = s0;
  const groups = [...(opts.targets ?? [])];
  const queue = [...(opts.answers ?? [])];
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 60; guard++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (s.pending.kind === 'chooseNumber' && opts.x !== undefined) s = answer(s, { kind: 'chooseNumber', n: opts.x });
    else if (s.pending.kind === 'chooseTargets' && groups.length > 0) s = answer(s, { kind: 'chooseTargets', targets: groups.shift()! });
    else if (s.pending.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (queue.length > 0) s = answer(s, queue.shift()!);
    else break;
  }
  return s;
}
/** p1 casts `name` and keeps priority (nothing resolves). */
const castHold = (s: GameState, name: string, opts: Opts = {}): GameState =>
  settle(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1'), ...(opts.x !== undefined ? { x: opts.x } : {}), ...(opts.method ? { method: opts.method } : {}) } as never), opts);
/** Both players pass once: the top object of the stack resolves. */
const resolveTop = (s: GameState, opts: Opts = {}): GameState => settle(pass(pass(s)), opts);

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const WALL = card('Test Wall', 'Creature — Wall', '', ['0', '9'], '{1}');

// ---------------------------------------------------------------------------------------------------------------------------------
// "As ~ enters, discard any number of creature cards. It enters with a flying counter on it if a card discarded this way has flying. The same is true for ..."
// ---------------------------------------------------------------------------------------------------------------------------------
const TEXT_KEYWORDS = 'first strike, double strike, deathtouch, hexproof, haste, indestructible, lifelink, menace, reach, trample, and vigilance';
const CHIMERA = card('Test Chimera', 'Legendary Creature — Dinosaur', `As Test Chimera enters, discard any number of creature cards. It enters with a flying counter on it if a card discarded this way has flying. The same is true for ${TEXT_KEYWORDS}.\nWhen Test Chimera enters, draw a card for each counter on it.`, ['6', '6'], '{0}');
const DRAKE = card('Test Drake', 'Creature — Drake', 'Flying\nTrample', ['2', '2']);
const SPRINTER = card('Test Sprinter', 'Creature — Elf', 'Haste', ['1', '1']);
const OAF = card('Test Oaf', 'Creature — Ogre', '', ['3', '3']);
const TOTEM = card('Test Totem', 'Artifact', 'Flying', undefined);
describe('CR 614.12a, 701.9a, 122.1b: Indominus Rex, Alpha\'s discard as it enters (body enters.discardCards)', () => {
  it('is automated', () => expect(automated(CHIMERA), JSON.stringify(CHIMERA.automation)).toBe(true));
  const base = (): GameState => scenario([], {
    defs: [CHIMERA, DRAKE, SPRINTER, OAF, TOTEM],
    p1: { hand: ['Test Chimera', 'Test Drake', 'Test Sprinter', 'Test Oaf', 'Test Totem'] },
  });
  const play = (pick: (offered: string[], s: GameState) => string[]): GameState => {
    let s = castHold(base(), 'Test Chimera');
    for (let guard = 0; guard < 30 && s.pending; guard++) {
      if (s.pending.kind === 'chooseObjects') {
        const d = s.pending as unknown as { options: string[] };
        s = answer(s, { kind: 'chooseObjects', ids: pick(d.options, s) });
      } else if (s.pending.kind === 'priority' && s.zones.stack.length > 0) s = pass(pass(s));
      else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else break;
    }
    return s;
  };
  const named = (s: GameState, n: string, ids: string[]): string[] => ids.filter((id) => s.defs[s.objects[id]!.defId]!.name === n);
  const counters = (s: GameState): Record<string, number> => ({ ...s.objects[find(s, 'Test Chimera', 'battlefield', 'p1')]!.counters });
  it('only creature cards are offered (the artifact with flying is not); discarding the Drake (flying, trample) and the Sprinter (haste) gives flying, trample and haste counters and draws three cards', () => {
    let offered: string[] = [];
    const s = play((opts, st) => { offered = opts.map((id) => st.defs[st.objects[id]!.defId]!.name).sort(); return [...named(st, 'Test Drake', opts), ...named(st, 'Test Sprinter', opts)]; });
    expect(offered).toEqual(['Test Drake', 'Test Oaf', 'Test Sprinter']);
    expect(counters(s)).toEqual({ flying: 1, trample: 1, haste: 1 });
    expect(s.zones.hand.p1!.length).toBe(2 + 3); // the Oaf and the artifact left in hand, three cards drawn
    expect(s.zones.graveyard.p1!.map((id) => s.defs[s.objects[id]!.defId]!.name).sort()).toEqual(['Test Drake', 'Test Sprinter']);
  });
  it('negative: discarding only a vanilla creature gives no counters (and draws nothing); discarding none gives none', () => {
    const a = play((opts, st) => named(st, 'Test Oaf', opts));
    expect(counters(a)).toEqual({});
    expect(a.zones.graveyard.p1!.length).toBe(1);
    const b = play(() => []);
    expect(counters(b)).toEqual({});
    expect(b.zones.graveyard.p1!.length).toBe(0);
  });
  it('the two-word keywords count too: a first strike and deathtouch creature and a double strike creature give first strike, deathtouch and double strike counters', () => {
    const DUELIST = card('Test Duelist', 'Creature — Soldier', 'First strike\nDeathtouch', ['1', '1']);
    const BLADEMASTER = card('Test Blademaster', 'Creature — Samurai', 'Double strike', ['1', '1']);
    const s0 = scenario([], { defs: [CHIMERA, DUELIST, BLADEMASTER], p1: { hand: ['Test Chimera', 'Test Duelist', 'Test Blademaster'] } });
    let s = castHold(s0, 'Test Chimera');
    for (let guard = 0; guard < 30 && s.pending; guard++) {
      if (s.pending.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (s.pending as unknown as { options: string[] }).options });
      else if (s.pending.kind === 'priority' && s.zones.stack.length > 0) s = pass(pass(s));
      else break;
    }
    expect(counters(s)).toEqual({ 'first strike': 1, deathtouch: 1, 'double strike': 1 });
  });
  it('a keyword on two discarded cards still gives one counter of it (Drake and a second flier: one flying counter)', () => {
    const s0 = scenario([], { defs: [CHIMERA, DRAKE], p1: { hand: ['Test Chimera', 'Test Drake', 'Test Drake'] } });
    let s = castHold(s0, 'Test Chimera');
    for (let guard = 0; guard < 30 && s.pending; guard++) {
      if (s.pending.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (s.pending as unknown as { options: string[] }).options });
      else if (s.pending.kind === 'priority' && s.zones.stack.length > 0) s = pass(pass(s));
      else break;
    }
    expect(counters(s)).toEqual({ flying: 1, trample: 1 });
  });
});

// ---------------------------------------------------------------------------------------------------------------------------------
// "Whenever ~ attacks, you and defending player each draw a card, then discard a card. Put two +1/+1 counters on ~ if you discarded the card with the greatest mana value among those cards or tied for greatest."
// ---------------------------------------------------------------------------------------------------------------------------------
const BRAWLER = card('Test Brawler', 'Creature — Human', 'Whenever Test Brawler attacks, you and defending player each draw a card, then discard a card. Put two +1/+1 counters on Test Brawler if you discarded the card with the greatest mana value among those cards or tied for greatest.', ['2', '2']);
const SPELL = (name: string, cost: string): CardDef => card(name, 'Sorcery', '', undefined, cost);
describe('CR 701.9a, 202.3, 608.2c: "if you discarded the card with the greatest mana value among those cards or tied for greatest" (Cait, Cage Brawler)', () => {
  it('is automated', () => expect(automated(BRAWLER), JSON.stringify(BRAWLER.automation)).toBe(true));
  /** Alice draws her top card (mine), Bob his (theirs); each hand is empty, so each discards the card just drawn. */
  const run = (mine: string, theirs: string, defs: CardDef[]): number => {
    const s0 = scenario([], { defs: [BRAWLER, ...defs], p1: { battlefield: ['Test Brawler'], library: [mine] }, p2: { library: [theirs] } });
    const id = find(s0, 'Test Brawler', 'battlefield', 'p1');
    let s = declareAttackers(toDeclareAttackers(s0), [[id]]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'combatDamage', 'blockers', 30);
    return (s.objects[id]!.counters['+1/+1'] ?? 0);
  };
  const THREE = SPELL('Test Three', '{2}{G}');
  const TWO = SPELL('Test Two', '{1}{G}');
  const FIVE = SPELL('Test Five', '{4}{G}');
  it('your discarded card has the greatest mana value (3 against 2): two +1/+1 counters', () => expect(run('Test Three', 'Test Two', [THREE, TWO])).toBe(2));
  it('tied for the greatest (3 against 3): two +1/+1 counters', () => expect(run('Test Three', 'Test Three', [THREE])).toBe(2));
  it('negative: the defending player discarded a card with a greater mana value (2 against 5): no counters', () => expect(run('Test Two', 'Test Five', [TWO, FIVE])).toBe(0));
});
