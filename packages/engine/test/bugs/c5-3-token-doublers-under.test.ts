/**
 * Bug C5-3: creating a token is putting it onto the battlefield (CR 111.1, 701.7a), so a replacement that changes under whose control the tokens would enter
 * (Gather Specimens) is applied first (CR 616.1b) and the other replacements of the creation are judged again for the player they are created under
 * (CR 616.1f): "tokens would be created under your control" (Doubling Season, Parallel Lives, Anointed Procession, Chatterfang) follows that player, while
 * "if you would create" follows the player who creates them (CR 111.2). From memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type PlayerId, type TargetChoice } from '../../src/index';
import { answer, scenario } from '../m5/helpers';
import { cast } from '../m5/cr-examples/helpers';
import { act, advanceTo, find, pass } from '../m3/scenario';
import { mpScenario } from '../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const SPECIMENS = card('Test Specimens', 'Instant', "If a creature would enter the battlefield under an opponent's control this turn, it enters under your control instead.");
const RAISE = card('Test Raise', 'Sorcery', 'Create two 1/1 white Soldier creature tokens.');
const DOUBLERS: Record<string, CardDef> = {
  'Doubling Season': card('Test Season', 'Enchantment', 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.'),
  'Parallel Lives': card('Test Lives', 'Enchantment', 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.'),
  'Anointed Procession': card('Test Procession', 'Enchantment', 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.'),
  'Adrix and Nev': card('Test Twincasters', 'Legendary Creature — Merfolk Wizard', 'If one or more tokens would be created under your control, twice that many of those tokens are created instead.', ['2', '2']),
};
const CHATTERFANG = card('Test Chatterfang', 'Legendary Creature — Squirrel Warrior', 'If one or more tokens would be created under your control, those tokens plus that many 1/1 green Squirrel creature tokens are created instead.', ['3', '3']);
const VIGOR = card('Test Vigor', 'Enchantment', 'If one or more tokens would be created, twice that many of those tokens are created instead.');
const HELM = card('Test Helm', 'Artifact', 'If you would create one or more tokens, instead create those tokens plus an additional Treasure token.');

const CUTPURSE = card('Test Cutpurse', 'Creature — Faerie Rogue', "Flash\nWhen Test Cutpurse enters, each token that would be created under an opponent's control this turn is created under your control instead.", ['3', '2']);
const SLEEPER = card('Test Sleeper', 'Creature — Phyrexian Minion', 'Test Sleeper enters under the control of an opponent of your choice.', ['5', '5']);
const COPY = card('Test Copy', 'Sorcery', "Create a token that's a copy of target creature.");

function settle(s: GameState, opts: string[][] = [], asked: string[] = []): GameState {
  for (let i = 0; i < 120; i++) {
    const d = s.pending as { kind: string; player?: string; min?: number; options?: { id: string }[] } | null;
    if (!d || (d.kind === 'priority' && s.zones.stack.length === 0)) return s;
    if (d.kind !== 'priority') asked.push(`${d.kind}:${d.player}`);
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: opts.shift() ?? d.options!.slice(0, d.min).map((o) => o.id) });
    else throw new Error(`unexpected ${d.kind} ${JSON.stringify(d).slice(0, 300)}`);
  }
  return s;
}

/** Bob casts Test Raise in his main phase; Alice (with Test Specimens) answers it. `perm` is on the battlefield of `holder`. */
function play(perm: CardDef, holder: PlayerId, specimens = true): GameState {
  const side = (p: PlayerId) => (p === holder ? { battlefield: [perm.name] } : {});
  let s = scenario([], { defs: [SPECIMENS, RAISE, perm], p1: { hand: ['Test Specimens'], ...side('p1') }, p2: { hand: ['Test Raise'], ...side('p2') } });
  s = advanceTo(s, 2, 'main1');
  s = pass(cast(s, 'Test Raise', [], 'p2'));
  if (specimens) s = cast(s, 'Test Specimens');
  return settle(s);
}
const tokens = (s: GameState, p: PlayerId, sub?: string): number => s.zones.battlefield.filter((id) => {
  const o = s.objects[id]!;
  return o.kind === 'token' && o.controller === p && (sub === undefined || (s.defs[o.defId]!.faces[0]!.subtypes as string[] | undefined ?? []).includes(sub));
}).length;

describe('C5-3: token doublers follow the player the tokens are created under', () => {
  for (const [name, def] of Object.entries(DOUBLERS)) {
    it(`${name} of the player the tokens enter under (Alice, through Gather Specimens) doubles them`, () => {
      const s = play(def, 'p1');
      expect(tokens(s, 'p1')).toBe(4);
      expect(tokens(s, 'p2')).toBe(0);
    }, 60_000);
    it(`${name} of the player who creates them (Bob) does not double tokens Alice gets`, () => {
      const s = play(def, 'p2');
      expect(tokens(s, 'p1')).toBe(2);
      expect(tokens(s, 'p2')).toBe(0);
    }, 60_000);
  }
  it("negative: without Gather Specimens Bob's Doubling Season doubles Bob's tokens", () => {
    const s = play(DOUBLERS['Doubling Season']!, 'p2', false);
    expect(tokens(s, 'p2')).toBe(4);
    expect(s.log.some((e) => e.text === 'Bob creates 4 Soldier Token tokens.' || /^Bob creates 4 /.test(e.text))).toBe(true);
  }, 60_000);
  it('Chatterfang of the player the tokens enter under adds its Squirrels under that player; the creator\'s does not', () => {
    const a = play(CHATTERFANG, 'p1');
    expect([tokens(a, 'p1', 'Soldier'), tokens(a, 'p1', 'Squirrel'), tokens(a, 'p2')]).toEqual([2, 2, 0]);
    const b = play(CHATTERFANG, 'p2');
    expect([tokens(b, 'p1', 'Soldier'), tokens(b, 'p1', 'Squirrel'), tokens(b, 'p2')]).toEqual([2, 0, 0]);
  }, 60_000);
  it('Primal Vigor ("if one or more tokens would be created") doubles them either way', () => {
    expect(tokens(play(VIGOR, 'p1'), 'p1')).toBe(4);
    expect(tokens(play(VIGOR, 'p2'), 'p1')).toBe(4);
  }, 60_000);
  it('"If you would create" follows the player who creates the tokens (CR 111.2): Bob\'s applies, Alice\'s does not', () => {
    const b = play(HELM, 'p2');
    expect([tokens(b, 'p1', 'Soldier'), tokens(b, 'p2', 'Treasure')]).toEqual([2, 1]);
    const a = play(HELM, 'p1');
    expect([tokens(a, 'p1', 'Soldier'), tokens(a, 'p1', 'Treasure'), tokens(a, 'p2')]).toEqual([2, 0, 0]);
  }, 60_000);
  it('the tokens are owned by the player who created them (CR 111.2) and the log names him', () => {
    const s = play(DOUBLERS['Doubling Season']!, 'p1');
    const mine = s.zones.battlefield.map((id) => s.objects[id]!).filter((o) => o.kind === 'token');
    expect(mine.every((o) => o.owner === 'p2' && o.controller === 'p1')).toBe(true);
    expect(s.log.some((e) => /^Bob creates 4 /.test(e.text))).toBe(true);
  }, 60_000);

  it("a token copy of a creature that enters under an opponent's control of your choice gets that effect once (CR 614.5): 2 players, under Bob", () => {
    let s = scenario([], { defs: [SLEEPER, COPY], p1: { hand: ['Test Copy'] }, p2: { battlefield: ['Test Sleeper'] } });
    const sl = find(s, 'Test Sleeper', 'battlefield', 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Copy', 'hand', 'p1') });
    for (let i = 0; i < 5 && s.pending && s.pending.kind !== 'priority'; i++) {
      if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: sl } as TargetChoice] });
      else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    }
    s = settle(s);
    const t = s.zones.battlefield.map((id) => s.objects[id]!).filter((o) => o.kind === 'token');
    expect(t.map((o) => [o.owner, o.controller])).toEqual([['p1', 'p2']]);
  }, 60_000);
  // The token's own "enters under the control of an opponent of your choice" is chosen as each token enters, so the chosen player's doubler is not applied
  // to it (a limit, as before): the choice is made once for the one token and nothing applies it twice.
  it('4 players: the opponent is chosen once and the copy enters under that player', () => {
    let s = mpScenario({ players: 4, defs: [SLEEPER, COPY, DOUBLERS['Doubling Season']!], zones: { p1: { hand: ['Test Copy'] }, p3: { battlefield: ['Test Sleeper', 'Test Season'] } } });
    const sl = find(s, 'Test Sleeper', 'battlefield', 'p3');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Copy', 'hand', 'p1') });
    for (let i = 0; i < 5 && s.pending && s.pending.kind !== 'priority'; i++) {
      if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: sl } as TargetChoice] });
      else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    }
    const asked: string[] = [];
    s = settle(s, [['p3'], ['p3']], asked);
    const t = s.zones.battlefield.map((id) => s.objects[id]!).filter((o) => o.kind === 'token');
    expect(t.map((o) => [o.owner, o.controller])).toEqual([['p1', 'p3']]);
    expect(asked.filter((a) => a.startsWith('chooseOption')).length).toBe(1);
  }, 60_000);
  it('Gather Specimens (Bob) and then Crafty Cutpurse (Alice): Gather applies once, the tokens end under Alice and her Doubling Season doubles them', () => {
    let s = scenario([], { defs: [SPECIMENS, RAISE, CUTPURSE, DOUBLERS['Doubling Season']!], p1: { hand: ['Test Raise', 'Test Cutpurse'], battlefield: ['Test Season'] }, p2: { hand: ['Test Specimens'] } });
    s = settle(cast(s, 'Test Cutpurse'));
    s = pass(cast(s, 'Test Raise'));
    s = settle(cast(s, 'Test Specimens', [], 'p2'));
    expect([tokens(s, 'p1'), tokens(s, 'p2')]).toEqual([4, 0]);
  }, 60_000);
  it('Crafty Cutpurse (Bob) and then Gather Specimens (Alice): Bob creates the tokens, they are created under Alice, so Bob\'s Doubling Season does not double them', () => {
    let s = scenario([], { defs: [SPECIMENS, RAISE, CUTPURSE, DOUBLERS['Doubling Season']!], p1: { hand: ['Test Raise', 'Test Specimens'] }, p2: { hand: ['Test Cutpurse'], battlefield: ['Test Season'] } });
    s = pass(s);
    s = settle(cast(s, 'Test Cutpurse', [], 'p2'));
    s = settle(cast(s, 'Test Specimens'));
    s = settle(cast(s, 'Test Raise'));
    expect([tokens(s, 'p1'), tokens(s, 'p2')]).toEqual([2, 0]);
  }, 60_000);
});
