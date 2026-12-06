/**
 * Group E, round edh-e-57 (second batch, group sacrifice-destroy): the round's readings played through the engine with synthetic cards (invented names and wordings, design 6.10),
 * compiled by the game's default compiler. Alice (p1) is the active player of turn 1. Each test names the rule it checks, with its negative case. CR cites are from memory, not checked
 * against the Comprehensive Rules text (listed as unverified in the record).
 *
 *   CR 115.1, 601.2c, 601.7a            "target creature of your choice" / "target creature of an opponent's choice" (Diaochan, Artful Beauty); "... you don't control" (Volcanic Offering)
 *   CR 701.21a, 608.2d                  "Target player sacrifices an artifact and a land of their choice. ~ deals 2 damage to that player." (Structural Collapse)
 *   CR 603.7, 603.7c, 603.10a, 400.7    "When ~ leaves the battlefield this turn, sacrifice / destroy that creature." (Phantasmal Mount, War Barge)
 *   CR 603.2, 701.21a, 205.3i, 105.1    "Whenever a player puts an Island or blue permanent onto the battlefield, that player sacrifices an Island or blue permanent of their choice." (Nature's Wrath)
 *   CR 302.6, 400.7, 701.21a            "that player sacrifices a creature of their choice that they controlled since the beginning of the turn" (Keldon Twilight)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, answer, find, findAll, legal, life, pass, scenario } from '../../m3/scenario';
import { declareAttackers, inGraveyard, onBattlefield, tweak } from '../../m4/helpers';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], colors: string[] = []): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const obj = (id: string): TargetChoice => ({ kind: 'object', id }) as TargetChoice;
const player = (id: 'p1' | 'p2'): TargetChoice => ({ kind: 'player', id }) as TargetChoice;

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const GOBLIN = card('Test Goblin', 'Creature — Goblin', '', ['1', '1']);
const ELF = card('Test Elf', 'Creature — Elf', '', ['1', '1']);
const GIANT = card('Test Giant', 'Creature — Giant', '', ['5', '5']);
const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
const SHATTER = card('Test Shatter', 'Instant', 'Destroy target artifact.');

type Pick = (s: GameState) => DecisionAnswer;
/** Answer every decision with `pick` (the pending decision's player is whoever the engine asks) and pass priority until the stack is empty again. `asked` records who was asked what. */
function settle(s0: GameState, pick: Pick, asked: { player: string; kind: string }[] = []): GameState {
  let s = s0;
  for (let guard = 0; guard < 80; guard++) {
    const d = s.pending;
    if (!d || s.result) return s;
    if (d.kind === 'priority') {
      if (s.zones.stack.length === 0) return s;
      s = pass(s);
    } else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else { asked.push({ player: d.player, kind: d.kind }); s = answer(s, pick(s)); }
  }
  throw new Error('settle: too many steps');
}
const activateOf = (s: GameState, player: 'p1' | 'p2', source: string): GameState => {
  const a = legal(s, player, 'activate').find((l) => l.action.type === 'activate' && l.action.source === source);
  expect(a, 'the activation is offered').toBeDefined();
  return act(s, a!.action);
};
const targetsLeft = (queue: TargetChoice[][]): Pick => () => ({ kind: 'chooseTargets', targets: queue.shift() ?? [] });

// ---- Diaochan, Artful Beauty: "target creature of your choice, then ... target creature of an opponent's choice" --------------------------------------------------------------
const DIPLOMAT = card('Test Diplomat', 'Creature — Human Advisor', "{T}: Destroy target creature of your choice, then destroy target creature of an opponent's choice.", ['1', '1']);
describe("CR 115.1, 601.2c, 601.7a: \"target creature of an opponent's choice\" is chosen by an opponent of the controller (Diaochan, Artful Beauty)", () => {
  it('is automated', () => expect(full(DIPLOMAT)).toBe(true));
  const setup = (): GameState => scenario([], { p1: { battlefield: ['Test Diplomat', 'Test Bear'] }, p2: { battlefield: ['Test Giant', 'Test Elf'] }, defs: [DIPLOMAT, BEAR, GIANT, ELF] });
  it('the controller chooses the first target, the opponent chooses the second (and may pick one of the controller\'s own creatures)', () => {
    const s0 = setup();
    const giant = find(s0, 'Test Giant', 'battlefield');
    const bear = find(s0, 'Test Bear', 'battlefield');
    const asked: { player: string; kind: string }[] = [];
    const s = settle(activateOf(s0, 'p1', find(s0, 'Test Diplomat', 'battlefield')), targetsLeft([[obj(giant)], [obj(bear)]]), asked);
    expect(asked.filter((a) => a.kind === 'chooseTargets').map((a) => a.player)).toEqual(['p1', 'p2']);
    expect(inGraveyard(s, 'Test Giant', 'p2')).toBe(true);
    expect(inGraveyard(s, 'Test Bear', 'p1')).toBe(true);
    expect(onBattlefield(s, 'Test Elf', 'p2')).toBe(true);
    expect(onBattlefield(s, 'Test Diplomat', 'p1')).toBe(true);
  });
  it('negative: the controller cannot answer the opponent\'s decision for them', () => {
    const s0 = setup();
    const s1 = activateOf(s0, 'p1', find(s0, 'Test Diplomat', 'battlefield'));
    const s2 = answer(s1, { kind: 'chooseTargets', targets: [obj(find(s0, 'Test Giant', 'battlefield'))] });
    expect(s2.pending?.kind).toBe('chooseTargets');
    expect(s2.pending?.player).toBe('p2');
    expect(() => act(s2, { type: 'answer', player: 'p1', decisionId: s2.pending!.id, answer: { kind: 'chooseTargets', targets: [obj(find(s0, 'Test Elf', 'battlefield'))] } })).toThrow();
  });
});

// ---- Volcanic Offering: "... you don't control" beside the opponent's choice ----------------------------------------------------------------------------------------------------
const OFFERING = card('Test Offering', 'Instant', "Destroy target nonbasic land you don't control and target nonbasic land of an opponent's choice you don't control. ~ deals 3 damage to target creature you don't control and 3 damage to target creature of an opponent's choice you don't control.");
const NONBASIC = card('Test Cavern', 'Land', '');
const BASIC = card('Test Meadow', 'Basic Land — Plains', '');
describe("CR 601.2c, 601.7a, 115.1 (Volcanic Offering): the opponent's choice is still limited to what the caster doesn't control, and so is the caster's", () => {
  it('is automated', () => expect(full(OFFERING)).toBe(true));
  const setup = (): GameState => scenario([], {
    p1: { hand: ['Test Offering'], battlefield: ['Test Cavern', 'Test Bear'] },
    p2: { battlefield: ['Test Cavern', 'Test Cavern', 'Test Meadow', 'Test Giant', 'Test Elf'] },
    defs: [OFFERING, NONBASIC, BASIC, BEAR, GIANT, ELF],
  });
  it('each target and each opponent choice names only nonbasic lands and creatures the caster does not control; the effects destroy both lands and damage both creatures', () => {
    const s0 = setup();
    const caverns = findAll(s0, 'Test Cavern', 'battlefield', 'p2');
    const giant = find(s0, 'Test Giant', 'battlefield');
    const elf = find(s0, 'Test Elf', 'battlefield');
    const seen: { player: string; objects: string[] }[] = [];
    const pick: Pick = (s) => {
      const d = s.pending as unknown as { player: string; objects: string[] };
      seen.push({ player: d.player, objects: [...d.objects].sort() });
      const q = [[obj(caverns[0]!)], [obj(caverns[1]!)], [obj(elf)], [obj(giant)]];
      return { kind: 'chooseTargets', targets: q[seen.length - 1]! };
    };
    const s1 = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Offering', 'hand', 'p1') }), pick);
    expect(seen.map((x) => x.player)).toEqual(['p1', 'p2', 'p1', 'p2']);
    expect(seen[0]!.objects).toEqual([...caverns].sort());
    expect(seen[1]!.objects).toEqual([...caverns].sort());
    expect(seen[2]!.objects).toEqual([elf, giant].sort());
    expect(seen[3]!.objects).toEqual([elf, giant].sort());
    expect(findAll(s1, 'Test Cavern', 'battlefield', 'p2').length).toBe(0);
    expect(onBattlefield(s1, 'Test Meadow', 'p2')).toBe(true);
    expect(onBattlefield(s1, 'Test Cavern', 'p1')).toBe(true);
    expect(onBattlefield(s1, 'Test Giant', 'p2')).toBe(true);
    expect(inGraveyard(s1, 'Test Elf', 'p2')).toBe(true);
    expect(s1.objects[giant]!.damage).toBe(3);
  });
});

// ---- Phantasmal Mount / War Barge: "When ~ leaves the battlefield this turn, ... that creature" --------------------------------------------------------------------------------
const MOUNT = card('Test Mount', 'Creature — Illusion', '{T}: Target creature you control with toughness 2 or less gets +1/+1 and gains flying until end of turn. When ~ leaves the battlefield this turn, sacrifice that creature. When the creature leaves the battlefield this turn, sacrifice ~.', ['1', '1']);
const BARGE = card('Test Barge', 'Artifact', '{T}: Target creature gains islandwalk until end of turn. When ~ leaves the battlefield this turn, destroy that creature. A creature destroyed this way can\'t be regenerated.');
describe('CR 603.7, 603.7c, 603.10a (Phantasmal Mount, War Barge): a delayed trigger for the rest of the turn when the object or the creature leaves the battlefield', () => {
  it('are automated', () => { expect(full(MOUNT)).toBe(true); expect(full(BARGE)).toBe(true); });
  const mount = (): GameState => {
    const s0 = scenario([], { p1: { battlefield: ['Test Mount', 'Test Goblin'] }, p2: { hand: ['Test Doom'] }, defs: [MOUNT, GOBLIN, DOOM] });
    return settle(activateOf(s0, 'p1', find(s0, 'Test Mount', 'battlefield')), targetsLeft([[obj(find(s0, 'Test Goblin', 'battlefield'))]]));
  };
  const doom = (s0: GameState, victim: string): GameState => {
    const s1 = pass(s0); // p1 passes: p2 has priority
    return settle(act(s1, { type: 'cast', player: 'p2', card: find(s1, 'Test Doom', 'hand', 'p2') }), targetsLeft([[obj(victim)]]));
  };
  it('when the Mount leaves the battlefield this turn, the creature it helped is sacrificed', () => {
    const s0 = mount();
    expect(onBattlefield(s0, 'Test Goblin', 'p1')).toBe(true);
    const s = doom(s0, find(s0, 'Test Mount', 'battlefield'));
    expect(inGraveyard(s, 'Test Mount', 'p1')).toBe(true);
    expect(inGraveyard(s, 'Test Goblin', 'p1')).toBe(true);
  });
  it('when the creature leaves the battlefield this turn, the Mount is sacrificed', () => {
    const s0 = mount();
    const s = doom(s0, find(s0, 'Test Goblin', 'battlefield'));
    expect(inGraveyard(s, 'Test Goblin', 'p1')).toBe(true);
    expect(inGraveyard(s, 'Test Mount', 'p1')).toBe(true);
  });
  it('negative: on another turn the delayed triggers are gone (the creature is not sacrificed when the Mount dies then)', () => {
    const s0 = tweak(mount(), (g) => { g.zones.hand.p1!.push(...g.zones.hand.p2!.splice(0)); for (const id of g.zones.hand.p1!) g.objects[id]!.owner = 'p1', g.objects[id]!.controller = 'p1'; });
    let s = s0;
    for (let i = 0; i < 80 && !(s.turn.number === 2 && s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) {
      s = s.pending?.kind === 'priority' ? pass(s) : answer(s, s.pending!.kind === 'declareBlockers' ? { kind: 'declareBlockers', blocks: [] } : { kind: 'declareAttackers', attacks: [] });
    }
    expect(s.turn.number).toBe(2);
    const t = pass(s); // the active player (p2) passes: p1 has priority
    expect(t.pending?.player).toBe('p1');
    const u = settle(act(t, { type: 'cast', player: 'p1', card: find(t, 'Test Doom', 'hand', 'p1') }), targetsLeft([[obj(find(t, 'Test Mount', 'battlefield'))]]));
    expect(inGraveyard(u, 'Test Mount', 'p1')).toBe(true);
    expect(onBattlefield(u, 'Test Goblin', 'p1')).toBe(true);
  });
  it('War Barge: when it leaves the battlefield this turn, the creature it gave islandwalk is destroyed (it stays while the Barge stays)', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Barge', 'Test Elf'] }, p2: { hand: ['Test Shatter'] }, defs: [BARGE, ELF, SHATTER] });
    const s1 = settle(activateOf(s0, 'p1', find(s0, 'Test Barge', 'battlefield')), targetsLeft([[obj(find(s0, 'Test Elf', 'battlefield'))]]));
    expect(onBattlefield(s1, 'Test Elf', 'p1')).toBe(true);
    const s2 = pass(s1);
    const s = settle(act(s2, { type: 'cast', player: 'p2', card: find(s2, 'Test Shatter', 'hand', 'p2') }), targetsLeft([[obj(find(s2, 'Test Barge', 'battlefield'))]]));
    expect(inGraveyard(s, 'Test Barge', 'p1')).toBe(true);
    expect(inGraveyard(s, 'Test Elf', 'p1')).toBe(true);
  });
});

// ---- Keldon Twilight: "if no creatures attacked this turn, that player sacrifices a creature of their choice that they controlled since the beginning of the turn" ----------------------
const TWILIGHT = card('Test Twilight', 'Enchantment', "At the beginning of each player's end step, if no creatures attacked this turn, that player sacrifices a creature of their choice that they controlled since the beginning of the turn.");
describe('CR 302.6, 400.7, 701.21a (Keldon Twilight): only a creature the player has controlled since the turn began may be sacrificed, and only when no creature attacked', () => {
  it('is automated', () => expect(full(TWILIGHT)).toBe(true));
  const setup = (): GameState => {
    const s0 = scenario([], { p1: { battlefield: ['Test Bear', 'Test Elf', 'Test Goblin'] }, p2: { battlefield: ['Test Twilight'] }, defs: [TWILIGHT, BEAR, ELF, GOBLIN] });
    return tweak(s0, (g) => { for (const id of g.zones.battlefield) g.objects[id]!.controlledSinceTurn = g.objects[id]!.defId === 'Test Goblin' ? g.turn.number : -1; });
  };
  const toEnd = (s0: GameState, attackers: string[] = []): GameState => {
    let s = s0;
    for (let i = 0; i < 120; i++) {
      const d = s.pending;
      if (!d || s.result) return s;
      if (s.turn.step === 'end' && d.kind === 'priority' && s.zones.stack.length === 0) return s;
      if (d.kind === 'chooseObjects') return s;
      if (d.kind === 'declareAttackers') s = declareAttackers(s, attackers.map((a) => [a] as [string]));
      else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    throw new Error('never reached the end step');
  };
  it('at the end step with no attack: the active player is asked, and only the Bear and the Elf (controlled since before the turn) are choices, not the Goblin that came this turn', () => {
    const s0 = setup();
    const bear = find(s0, 'Test Bear', 'battlefield');
    const s = toEnd(s0);
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(s.pending?.player).toBe('p1');
    expect([...(s.pending as unknown as { options: string[] }).options].sort()).toEqual([bear, find(s0, 'Test Elf', 'battlefield')].sort());
    const t = settle(answer(s, { kind: 'chooseObjects', ids: [bear] }), () => ({ kind: 'chooseObjects', ids: [] }));
    expect(inGraveyard(t, 'Test Bear', 'p1')).toBe(true);
    expect(onBattlefield(t, 'Test Goblin', 'p1')).toBe(true);
  });
  it('negative: if a creature attacked this turn the ability does nothing', () => {
    const s0 = setup();
    const s = toEnd(s0, [find(s0, 'Test Bear', 'battlefield')]);
    expect(s.turn.step).toBe('end');
    expect(s.pending?.kind).toBe('priority');
    expect(onBattlefield(s, 'Test Bear', 'p1')).toBe(true);
  });
});

// ---- Volcanic Offering in a four-player game: the controller picks which opponent chooses (CR 601.7a) -------------------------------------------------------------------------------
describe("CR 601.7a: with several opponents, the controller decides which opponent makes an opponent's choice", () => {
  it('asks the controller which opponent chooses, and that opponent then chooses the target', () => {
    const s0 = mpScenario({ defs: [DIPLOMAT, BEAR, ELF], zones: { p1: { battlefield: ['Test Diplomat'] }, p2: { battlefield: ['Test Bear'] }, p3: { battlefield: ['Test Elf'] } } });
    const asked: { player: string; kind: string }[] = [];
    const bear = find(s0, 'Test Bear', 'battlefield');
    const elf = find(s0, 'Test Elf', 'battlefield');
    const pick: Pick = (g) => {
      const d = g.pending!;
      if (d.kind === 'chooseOption') return { kind: 'chooseOption', ids: ['p3'] };
      return { kind: 'chooseTargets', targets: [obj(d.player === 'p1' ? bear : elf)] };
    };
    const s = settle(activateOf(s0, 'p1', find(s0, 'Test Diplomat', 'battlefield')), pick, asked);
    expect(asked.map((a) => `${a.player}:${a.kind}`)).toEqual(['p1:chooseTargets', 'p1:chooseOption', 'p3:chooseTargets']);
    expect(inGraveyard(s, 'Test Bear', 'p2')).toBe(true);
    expect(inGraveyard(s, 'Test Elf', 'p3')).toBe(true);
  });
});
