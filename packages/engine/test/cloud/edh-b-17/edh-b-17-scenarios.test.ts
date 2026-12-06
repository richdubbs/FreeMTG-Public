/**
 * edh-b-17 (Commander group B, round 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10). Scryfall rulings read 2026-11-10 (Primordial Ooze 2004-10-04: it becomes tapped even if the damage is prevented; Faces of the Past 2004-10-04:
 * the choice is made during resolution, all of them or none; Donna Noble 2023-10-13: two triggers for simultaneous damage, also for lethal damage; none for the other three); CR cites checked against the 2026-09-25 text.
 *
 *   CR 602.1a, 602.2b, 201.2      "Discard another card named <Name, Epithet>, Sacrifice two Mountains: ~ deals 4 damage to any target." (Skoa, Embermage)
 *   CR 118.12, 608.2c, 701.26a    "... that player may pay {3}. If they don't, ~ deals 2 damage to that player and you tap that creature." (Mind Whip)
 *   CR 107.3, 608.2h, 118.12      "Then you may pay {X}, where X is the number of +1/+1 counters on it. If you don't, tap ~ and it deals X damage to you." (Primordial Ooze)
 *   CR 608.2d, 701.26a-b          "Whenever a creature dies, tap all untapped creatures that share a creature type with it or untap all tapped creatures that share ..." (Faces of the Past)
 *   CR 608.2d, 701.8a             "Destroy all enchantments or all nonwhite enchantments." (Essence Filter)
 *   CR 603.2, 702.95b, 120.3      "Whenever ~ or a creature it's paired with is dealt damage, ~ deals that much damage to target opponent." (Donna Noble)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; colors?: string[]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [...(/^Enchant /.test(text) ? ['Enchant'] : []), ...(/^Soulbond/.test(text) ? ['Soulbond'] : [])], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who?: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => who === undefined || s.objects[id]!.controller === who);
const dbg = (s: GameState): string => JSON.stringify(s.pending).slice(0, 700);

const BOLT = card('Test Zap', 'Instant', '~ deals 2 damage to target creature.');
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '4'] });

/** Answer every decision that is not a priority with `how` (costs are paid automatically, an order is kept) until a priority decision or the end of the answers. */
function settle(s0: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState {
  let s = s0;
  for (let i = 0; i < 40 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    if (d.kind === 'order') { s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) }); continue; }
    const a = how(d, s);
    if (a === null) throw new Error(`unexpected decision: ${dbg(s)}`);
    s = answer(s, a);
  }
  return s;
}
/** Everyone passes until the stack is empty; decisions on the way are answered with `how`. */
function resolveAll(s0: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null = () => null): GameState {
  let s = settle(s0, how);
  for (let i = 0; i < 60 && s.zones.stack.length > 0 && !s.result; i++) s = settle(pass(s), how);
  return s;
}
/** Everyone passes (no attacks, no blocks) until `done`; other decisions are answered with `how`. */
function until(s0: GameState, done: (s: GameState) => boolean, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null = () => null): GameState {
  let s = s0;
  for (let i = 0; i < 600; i++) {
    if (done(s)) return s;
    const d = s.pending;
    if (!d || s.result) throw new Error('the game ended');
    if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d.kind === 'priority') s = pass(s);
    else s = settle(s, how);
  }
  throw new Error('never reached the state asked for');
}
const target = (kind: 'object' | 'player', id: string): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind, id }] } as DecisionAnswer);
const cast = (s: GameState, name: string, player: PlayerId, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState =>
  settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), how);

// ---- Skoa, Embermage ----------------------------------------------------------------------------------------------------------------------------------------------

const VORR = card('Vorr, Ashcaller', 'Legendary Creature — Goblin Wizard', 'Grandeur — Discard another card named Vorr, Ashcaller, Sacrifice two Mountains: Vorr deals 4 damage to any target.', { pt: ['2', '2'] });

describe('CR 602.1a, 602.2b, 201.2: "Discard another card named Vorr, Ashcaller, Sacrifice two Mountains: ..." (the comma of the name does not split the cost)', () => {
  const start = (hand: string[], mountains: number): GameState => mpScenario({ players: 3, defs: [VORR, BEAR], cards: ['Mountain'], zones: { p1: { hand, battlefield: ['Vorr, Ashcaller', ...(Array(mountains).fill('Mountain') as string[])] } } });
  const canActivate = (s: GameState): boolean => legalActions(s, 'p1').some((a) => a.kind === 'activate' && a.label.includes('Discard another card named'));
  it('is automated, with both costs: a discard of another card of that name and a sacrifice of two Mountains', () => {
    expect(full(VORR)).toBe(true);
    expect(JSON.stringify(VORR.faces[0]!.abilities[0])).toContain('"cost":{"other":[{"kind":"discard","count":1,"filter":{"name":"Vorr, Ashcaller","other":true}},{"kind":"sacrifice","filter":{"subtypes":["Mountain"]},"count":2}]}');
  });
  it('both costs are paid: the other card of that name is discarded, two Mountains are sacrificed, and 4 damage is dealt', () => {
    const s0 = start(['Vorr, Ashcaller'], 3);
    let s = act(s0, { type: 'activate', player: 'p1', source: on(s0, 'Vorr, Ashcaller', 'p1')[0]!, ability: 'p:0:0' });
    s = resolveAll(s, (d) => (d.kind === 'chooseTargets' ? target('player', 'p2') : d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: d.options.slice(0, d.min) } : null));
    expect(lifeOf(s, 'p2')).toBe(16);
    expect(on(s, 'Mountain', 'p1').length).toBe(1);
    expect(findAll(s, 'Vorr, Ashcaller', 'graveyard', 'p1').length).toBe(1);
    expect(on(s, 'Vorr, Ashcaller', 'p1').length).toBe(1);
  });
  it('the negative cases: no other card of that name in hand, or only one Mountain: the ability cannot be activated (CR 602.2b, 118.3)', () => {
    expect(canActivate(start(['Vorr, Ashcaller'], 2))).toBe(true);
    expect(canActivate(start(['Test Bear'], 3))).toBe(false);
    expect(canActivate(start(['Vorr, Ashcaller'], 1))).toBe(false);
  });
});

// ---- Mind Whip ----------------------------------------------------------------------------------------------------------------------------------------------------

const WHIP = card('Test Whip', 'Enchantment — Aura', "Enchant creature\nAt the beginning of the upkeep of enchanted creature's controller, that player may pay {3}. If they don't, ~ deals 2 damage to that player and you tap that creature.");

describe('CR 118.12, 608.2c, 701.26a: "... that player may pay {3}. If they don\'t, ~ deals 2 damage to that player and you tap that creature."', () => {
  /** p1's Aura on p2's Bear; the state at the payment question of p2's upkeep (turn 2). */
  const atUpkeep = (lands: number): GameState => {
    const s0 = mpScenario({
      players: 3, defs: [WHIP, BEAR], zones: { p1: { battlefield: ['Test Whip'] }, p2: { battlefield: ['Test Bear', ...(Array(lands).fill('Plains') as string[])] } },
      setup: (s) => { s.objects[find(s, 'Test Whip', 'battlefield')]!.attachedTo = find(s, 'Test Bear', 'battlefield'); },
    });
    return until(s0, (s) => s.turn.number === 2 && s.pending !== null && s.pending.kind !== 'priority' && s.pending.kind !== 'declareAttackers' && s.pending.kind !== 'declareBlockers');
  };
  it('is automated: the payment is offered to the enchanted creature\'s controller; the damage and the tap are the "if they don\'t" branch', () => {
    expect(full(WHIP)).toBe(true);
    expect(JSON.stringify(WHIP.faces[0]!.abilities[1])).toContain('"else":[{"op":"damage","source":{"ref":"self"},"to":{"ref":"event","role":"player"},"amount":2},{"op":"tap","what":{"ref":"attachedTo"}}]');
  });
  it('the enchanted creature\'s controller does not pay: the Aura deals 2 damage to that player and the creature is tapped', () => {
    let s = atUpkeep(3);
    expect(s.pending!.player).toBe('p2');
    s = resolveAll(s, (d) => (d.kind === 'yesNo' ? { kind: 'yesNo', yes: false } : null));
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(s.objects[on(s, 'Test Bear', 'p2')[0]!]!.tapped).toBe(true);
  });
  it('the player pays {3} (the negative case): no damage, the creature stays untapped', () => {
    let s = atUpkeep(3);
    s = resolveAll(s, (d) => (d.kind === 'yesNo' ? { kind: 'yesNo', yes: true } : null));
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(s.objects[on(s, 'Test Bear', 'p2')[0]!]!.tapped).toBe(false);
    expect(on(s, 'Plains', 'p2').every((id) => s.objects[id]!.tapped)).toBe(true);
  });
  it('the trigger is of that player\'s upkeep only: nothing happens in the upkeep of the Aura\'s controller (turn 4)', () => {
    let s = resolveAll(atUpkeep(3), (d) => (d.kind === 'yesNo' ? { kind: 'yesNo', yes: true } : null));
    s = until(s, (x) => x.turn.number === 4 && x.turn.step === 'draw', () => { throw new Error('a decision in another upkeep'); });
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
});

// ---- Primordial Ooze ----------------------------------------------------------------------------------------------------------------------------------------------

const OOZE = card('Test Ooze', 'Creature — Ooze', '~ attacks each combat if able.\nAt the beginning of your upkeep, put a +1/+1 counter on ~. Then you may pay {X}, where X is the number of +1/+1 counters on it. If you don\'t, tap ~ and it deals X damage to you.', { pt: ['1', '1'] });

describe('CR 107.3, 608.2h, 118.12: "Then you may pay {X}, where X is the number of +1/+1 counters on it. If you don\'t, tap ~ and it deals X damage to you."', () => {
  /** p2's Ooze with `counters` +1/+1 counters and `lands` Plains; the state at the payment question of p2's upkeep (turn 2). */
  const atUpkeep = (counters: number, lands: number): GameState => {
    const s0 = mpScenario({ players: 3, defs: [OOZE], zones: { p2: { battlefield: [counters > 0 ? { name: 'Test Ooze', counters: { '+1/+1': counters } } : 'Test Ooze', ...(Array(lands).fill('Plains') as string[])] } } });
    return until(s0, (s) => s.turn.number === 2 && s.pending !== null && s.pending.kind === 'yesNo');
  };
  const ooze = (s: GameState) => s.objects[on(s, 'Test Ooze', 'p2')[0]!]!;
  it('is automated: the X of the "If you don\'t" sentence is the number the payment was offered for', () => {
    expect(full(OOZE)).toBe(true);
    const a = JSON.stringify(OOZE.faces[0]!.abilities[1]);
    expect(a).toContain('"times":{"q":"counters","on":{"ref":"self"},"kind":"+1/+1"}');
    expect(a).toContain('"else":[{"op":"tap","what":{"ref":"self"}},{"op":"damage","source":{"ref":"self"},"to":{"ref":"you"},"amount":{"q":"counters","on":{"ref":"self"},"kind":"+1/+1"}}]');
  });
  it('not paid, with two counters before the upkeep: a third counter, then the Ooze is tapped and deals 3 damage to its controller', () => {
    const s = resolveAll(atUpkeep(2, 5), (d) => (d.kind === 'yesNo' ? { kind: 'yesNo', yes: false } : null));
    expect(ooze(s).counters['+1/+1']).toBe(3);
    expect(ooze(s).tapped).toBe(true);
    expect(lifeOf(s, 'p2')).toBe(17);
  });
  it('paid (the negative case): {3} for three counters, no tap, no damage', () => {
    const s = resolveAll(atUpkeep(2, 5), (d) => (d.kind === 'yesNo' ? { kind: 'yesNo', yes: true } : null));
    expect(ooze(s).counters['+1/+1']).toBe(3);
    expect(ooze(s).tapped).toBe(false);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(on(s, 'Plains', 'p2').filter((id) => s.objects[id]!.tapped).length).toBe(3);
  });
  it('the first upkeep, with no mana to pay {1}: the payment cannot be made, so the Ooze gets its counter, is tapped and deals 1 damage', () => {
    const s0 = mpScenario({ players: 3, defs: [OOZE], zones: { p2: { battlefield: ['Test Ooze'] } } });
    const s = until(s0, (x) => x.turn.number === 2 && x.turn.step === 'draw', (d) => (d.kind === 'yesNo' ? { kind: 'yesNo', yes: false } : null));
    expect(ooze(s).counters['+1/+1']).toBe(1);
    expect(ooze(s).tapped).toBe(true);
    expect(lifeOf(s, 'p2')).toBe(19);
  });
});

// ---- Faces of the Past --------------------------------------------------------------------------------------------------------------------------------------------

const FACES = card('Test Faces', 'Enchantment', 'Whenever a creature dies, tap all untapped creatures that share a creature type with it or untap all tapped creatures that share a creature type with it.');
const KILL = card('Test Kill', 'Instant', 'Destroy target creature.');
const ELF = card('Test Elf', 'Creature — Elf', '', { pt: ['1', '1'] });
const ELFBEAR = card('Test Elf Bear', 'Creature — Elf Bear', '', { pt: ['2', '2'] });

describe('CR 608.2d, 701.26a, 701.26b: "Whenever a creature dies, tap all untapped creatures that share a creature type with it or untap all tapped creatures that share ..."', () => {
  /** A Bear of p2 dies; p1 (the enchantment's controller) answers the choice with `option`. */
  const play = (option: string): GameState => {
    const s0 = mpScenario({
      players: 3, defs: [FACES, KILL, BEAR, ELF, ELFBEAR],
      zones: { p1: { hand: ['Test Kill'], battlefield: ['Test Faces', 'Test Bear', { name: 'Test Elf Bear', tapped: true }, 'Test Elf'] }, p2: { battlefield: ['Test Bear'] }, p3: { battlefield: ['Test Bear', { name: 'Test Bear', tapped: true }, { name: 'Test Elf', tapped: true }] } },
    });
    const s = cast(s0, 'Test Kill', 'p1', (d) => (d.kind === 'chooseTargets' ? target('object', on(s0, 'Test Bear', 'p2')[0]!) : null));
    return resolveAll(s, (d) => {
      if (d.kind !== 'chooseOption') return null;
      expect(d.player).toBe('p1');
      expect(d.options).toHaveLength(2); // each option says its instruction (effects/handlers/choose.ts#instructionLabel), in printed order
      expect(d.options.some((o) => o.label === 'first' || o.label === 'second')).toBe(false);
      return { kind: 'chooseOption', ids: [d.options[option === 'first' ? 0 : 1]!.id] };
    });
  };
  const tappedOf = (s: GameState, name: string, who: PlayerId): boolean[] => on(s, name, who).map((id) => s.objects[id]!.tapped).sort();
  it('is automated: a choice of one of the two instructions as the ability resolves (CR 608.2d)', () => {
    expect(full(FACES)).toBe(true);
    expect(JSON.stringify(FACES.faces[0]!.abilities[0])).toContain('"options":["first","second"]');
  });
  it('the first instruction: every untapped creature that shares a creature type with the dead Bear becomes tapped, whoever controls it; an Elf does not', () => {
    const s = play('first');
    expect(findAll(s, 'Test Bear', 'graveyard', 'p2').length).toBe(1);
    expect(tappedOf(s, 'Test Bear', 'p1')).toEqual([true]);
    expect(tappedOf(s, 'Test Bear', 'p3')).toEqual([true, true]);
    expect(tappedOf(s, 'Test Elf Bear', 'p1')).toEqual([true]);
    expect(tappedOf(s, 'Test Elf', 'p1')).toEqual([false]);
    expect(tappedOf(s, 'Test Elf', 'p3')).toEqual([true]);
  });
  it('the second instruction: every tapped creature that shares a creature type with it becomes untapped; untapped ones stay untapped, the Elves are not touched', () => {
    const s = play('second');
    expect(tappedOf(s, 'Test Bear', 'p1')).toEqual([false]);
    expect(tappedOf(s, 'Test Bear', 'p3')).toEqual([false, false]);
    expect(tappedOf(s, 'Test Elf Bear', 'p1')).toEqual([false]);
    expect(tappedOf(s, 'Test Elf', 'p1')).toEqual([false]);
    expect(tappedOf(s, 'Test Elf', 'p3')).toEqual([true]);
  });
});

// ---- Essence Filter -----------------------------------------------------------------------------------------------------------------------------------------------

const FILTER = card('Test Filter', 'Sorcery', 'Destroy all enchantments or all nonwhite enchantments.');
const WHITE_AURA = card('Test White Seal', 'Enchantment', '', { colors: ['W'], cost: '{W}' });
const BLUE_SEAL = card('Test Blue Seal', 'Enchantment', '', { colors: ['U'], cost: '{U}' });
const GOLD_SEAL = card('Test Gold Seal', 'Enchantment', '', { colors: ['W', 'U'], cost: '{W}{U}' });

describe('CR 608.2d, 701.8a: "Destroy all enchantments or all nonwhite enchantments."', () => {
  const play = (option: string): GameState => {
    const s0 = mpScenario({ players: 3, defs: [FILTER, WHITE_AURA, BLUE_SEAL, GOLD_SEAL, BEAR], zones: { p1: { hand: ['Test Filter'], battlefield: ['Test White Seal', 'Test Blue Seal', 'Test Bear'] }, p2: { battlefield: ['Test White Seal', 'Test Blue Seal', 'Test Gold Seal'] } } });
    return resolveAll(cast(s0, 'Test Filter', 'p1', () => null), (d) => {
      if (d.kind !== 'chooseOption') return null;
      expect(d.player).toBe('p1');
      expect(d.options.map((o) => o.label)).toEqual(['Destroy all enchantments', 'Destroy all nonwhite enchantments']); // the instructions in the card's words (CR 608.2d)
      return { kind: 'chooseOption', ids: [d.options[option === 'first' ? 0 : 1]!.id] };
    });
  };
  it('is automated: the choice is made as the spell resolves, not as it is cast (no mode, CR 608.2d)', () => {
    expect(full(FILTER)).toBe(true);
    expect(JSON.stringify(FILTER.faces[0]!.abilities[0])).not.toContain('"modes"');
  });
  it('the first instruction destroys every enchantment of every player; a creature stays', () => {
    const s = play('first');
    expect(on(s, 'Test White Seal').length + on(s, 'Test Blue Seal').length + on(s, 'Test Gold Seal').length).toBe(0);
    expect(on(s, 'Test Bear', 'p1').length).toBe(1);
  });
  it('the second instruction destroys only the nonwhite ones: a white and a white-blue enchantment stay (a multicolored one that is white is not nonwhite, CR 105.2)', () => {
    const s = play('second');
    expect(on(s, 'Test White Seal').length).toBe(2);
    expect(on(s, 'Test Gold Seal').length).toBe(1);
    expect(on(s, 'Test Blue Seal').length).toBe(0);
  });
});

// ---- Donna Noble --------------------------------------------------------------------------------------------------------------------------------------------------

const DONNA = card('Test Companion', 'Legendary Creature — Human', "Soulbond\nWhenever ~ or a creature it's paired with is dealt damage, ~ deals that much damage to target opponent.", { pt: ['2', '4'] });
const SWEEP = card('Test Sweep', 'Instant', '~ deals 1 damage to each creature.');
const ZAP3 = card('Test Zap Three', 'Instant', '~ deals 3 damage to target creature.');
const BLAST = card('Test Blast', 'Instant', '~ deals 5 damage to each creature.');

describe('CR 603.2, 702.95b, 120.3: "Whenever ~ or a creature it\'s paired with is dealt damage, ~ deals that much damage to target opponent."', () => {
  const start = (paired: boolean): GameState => mpScenario({
    players: 3, defs: [DONNA, BEAR, SWEEP, ZAP3, ELF, BLAST],
    zones: { p1: { hand: ['Test Zap Three', 'Test Sweep', 'Test Blast'], battlefield: ['Test Companion', 'Test Bear'] }, p2: { battlefield: ['Test Bear'] } },
    setup: (s) => {
      if (!paired) return;
      const a = find(s, 'Test Companion', 'battlefield');
      const b = find(s, 'Test Bear', 'battlefield', 'p1');
      s.objects[a]!.pairedWith = b;
      s.objects[b]!.pairedWith = a;
      s.objects[a]!.pairedBy = s.objects[b]!.pairedBy = 'p1';
    },
  });
  const zap = (s0: GameState, victim: ObjectId): GameState => {
    const s = cast(s0, 'Test Zap Three', 'p1', (d) => (d.kind === 'chooseTargets' ? target('object', victim) : null));
    return resolveAll(s, (d) => (d.kind === 'chooseTargets' ? target('player', 'p3') : null));
  };
  it('is automated: two damage events, the object itself and the creature of its pair', () => {
    expect(full(DONNA)).toBe(true);
    expect(JSON.stringify(DONNA.faces[0]!.abilities[1])).toContain('"on":[{"ev":"damage","recipient":{"object":{"self":true}}},{"ev":"damage","recipient":{"object":{"types":["Creature"],"is":{"ref":"pair"},"other":true}}}]');
  });
  it('damage dealt to the creature it is paired with: it deals that much damage to the target opponent', () => {
    const s0 = start(true);
    const s = zap(s0, on(s0, 'Test Bear', 'p1')[0]!);
    expect(lifeOf(s, 'p3')).toBe(17);
  });
  it('damage dealt to the creature itself: the same', () => {
    const s0 = start(true);
    const s = zap(s0, on(s0, 'Test Companion', 'p1')[0]!);
    expect(lifeOf(s, 'p3')).toBe(17);
  });
  it('the negative cases: damage dealt to another creature (an opponent\'s, or your own unpaired one) does not trigger it', () => {
    const s0 = start(true);
    expect(lifeOf(zap(s0, on(s0, 'Test Bear', 'p2')[0]!), 'p3')).toBe(20);
    const u = start(false);
    expect(lifeOf(zap(u, on(u, 'Test Bear', 'p1')[0]!), 'p3')).toBe(20);
    expect(lifeOf(zap(u, on(u, 'Test Companion', 'p1')[0]!), 'p3')).toBe(17); // unpaired, it still triggers for itself
  });
  it('both are dealt damage at the same time: the ability triggers once for each (two triggers of 1 damage; Scryfall ruling on simultaneous damage)', () => {
    const s0 = start(true);
    const s = resolveAll(cast(s0, 'Test Sweep', 'p1', () => null), (d) => (d.kind === 'chooseTargets' ? target('player', 'p3') : null));
    expect(lifeOf(s, 'p3')).toBe(18);
  });
  it('CR 603.2c, 510.2 (review): two blockers deal combat damage to it at once: ONE trigger with the total (4), not one for each blocker (triggers/occurrences.ts)', () => {
    const s0 = mpScenario({ players: 3, defs: [DONNA, BEAR], zones: { p1: { battlefield: ['Test Companion'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] } } });
    let s = until(s0, (x) => x.pending?.kind === 'declareAttackers' || x.turn.number > 1);
    expect(s.pending?.kind).toBe('declareAttackers');
    const donna = on(s, 'Test Companion', 'p1')[0]!;
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: donna, defender: 'p2' }] } as DecisionAnswer);
    for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = pass(s);
    s = answer(s, { kind: 'declareBlockers', blocks: on(s, 'Test Bear', 'p2').map((blocker) => ({ blocker, attacker: donna })) } as DecisionAnswer);
    let asked = 0;
    for (let i = 0; i < 60 && s.turn.step !== 'main2' && !s.result; i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseTargets') { asked++; s = answer(s, target('player', 'p3')); }
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else if (d.kind === 'assignDamage') s = answer(s, { kind: 'assignDamage', amounts: [{ id: (d as unknown as { recipients: { id: string }[] }).recipients[0]!.id, amount: d.amount }] });
      else throw new Error(dbg(s));
    }
    expect(asked).toBe(1);
    expect(lifeOf(s, 'p3')).toBe(16);
  });
  it('Scryfall ruling 2023-10-13: it triggers when either creature is dealt damage even if one or both were dealt lethal damage (both die: two triggers of 5)', () => {
    const s0 = start(true);
    const s = resolveAll(cast(s0, 'Test Blast', 'p1', () => null), (d) => (d.kind === 'chooseTargets' ? target('player', 'p3') : null));
    expect(on(s, 'Test Companion').length + on(s, 'Test Bear', 'p1').length).toBe(0);
    expect(lifeOf(s, 'p3')).toBe(10);
  });
});
