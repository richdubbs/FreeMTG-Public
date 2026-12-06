import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, castAuto, find, pass, put, scenario } from '../m3/scenario';
import { runCombat } from '../m4/helpers';
import { activate, cast } from '../m5/cr-examples/helpers';

const names = (s: GameState, ids: readonly string[]): string[] => ids.map((id) => s.defs[s.objects[id]!.defId]!.name);
const triggerLines = (s: GameState, re: RegExp): number => s.log.filter((l) => re.test(l.text)).length;

/** Answer every decision the plain way (auto payment, offered order, first choices, yes) until priority with an empty stack. */
function settle(s: GameState, max = 80): GameState {
  for (let i = 0; i < max; i++) {
    const d = s.pending as any;
    if (!d || (d.kind === 'priority' && s.zones.stack.length === 0)) return s;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: d.players.length > 0 ? [{ kind: 'player', id: d.players[d.players.length - 1] }] : [{ kind: 'object', id: d.objects[0] }] });
    else throw new Error(`unexpected ${d.kind}`);
  }
  return s;
}

/** Pass (no attackers, no blockers) until the turn number reaches `untilTurn` or the game ends. */
function runTurns(s: GameState, untilTurn: number): GameState {
  for (let i = 0; i < 600 && !s.result && s.turn.number < untilTurn; i++) {
    const d = s.pending as any;
    if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d?.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) });
    else if (d?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
    else if (d?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else s = pass(s);
  }
  return s;
}

describe('engine triggers', () => {
  it('M6: an "enters" trigger judges the permanent as it entered, not after the rest of the resolution (CR 603.6a)', () => {
    const lands = [...(Array(8).fill('Forest') as string[]), 'Island', 'Swamp'];
    let s = scenario(['Ezuri, Claw of Progress', 'Hiveheart Shaman', 'Elvish Visionary', 'Forest', 'Island', 'Swamp'], {
      p1: { hand: ['Elvish Visionary'], battlefield: ['Ezuri, Claw of Progress', 'Hiveheart Shaman', 'Elvish Visionary', 'Elvish Visionary', 'Elvish Visionary', ...lands] },
    });
    s = settle(cast(s, 'Elvish Visionary')); // control: Ezuri triggers for a 1/1
    expect(s.players.find((p) => p.id === 'p1')!.counters['experience'] ?? 0).toBe(1);
    s = settle(activate(s, find(s, 'Hiveheart Shaman', 'battlefield'), [], /Insect/)); // a 1/1 token, then +1/+1 counters on it
    expect(s.players.find((p) => p.id === 'p1')!.counters['experience'] ?? 0).toBe(2);
  }, 30000);

  it('B-2: a permanent that leaves in the middle of a resolution triggers on what happened before, not after (CR 603.2, 603.10a)', () => {
    const TERGRID = "Tergrid, God of Fright // Tergrid's Lantern";
    let s = scenario([TERGRID, 'Pox', 'Swamp', 'Sylvan Library'], {
      p1: { hand: ['Pox'], battlefield: [TERGRID, 'Swamp', 'Swamp', 'Swamp'] },
      p2: { hand: ['Sylvan Library'], battlefield: ['Swamp', 'Swamp'] },
    });
    s = settle(cast(s, 'Pox'));
    const mine = names(s, s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1'));
    expect({ library: mine.includes('Sylvan Library'), swamps: mine.filter((n) => n === 'Swamp').length }).toEqual({ library: true, swamps: 2 });
  }, 30000);

  it('M6 control: the counters a permanent enters with are part of how it entered (CR 614.1c, 603.6a)', () => {
    const run = (x: number): number => {
      let s = scenario(['Ezuri, Claw of Progress', 'Endless One', 'Forest'], { p1: { hand: ['Endless One'], battlefield: ['Ezuri, Claw of Progress', 'Forest', 'Forest', 'Forest', 'Forest'] } });
      s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Endless One', 'hand') });
      for (let i = 0; i < 10 && s.pending?.kind !== 'priority'; i++) {
        const d = s.pending as any;
        if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
        else s = answer(s, { kind: 'chooseNumber', n: x });
      }
      s = settle(s);
      return s.players.find((p) => p.id === 'p1')!.counters['experience'] ?? 0;
    };
    expect(run(2)).toBe(1); // a 2/2: power 2 or less
    expect(run(3)).toBe(0); // a 3/3
  }, 30000);

  it('B-2 control: a permanent that leaves with others in one instruction still sees them (CR 603.10a)', () => {
    let s = scenario(['Blood Artist', 'Pox', 'Swamp', 'Grizzly Bears'], {
      p1: { hand: ['Pox'], battlefield: ['Blood Artist', 'Swamp', 'Swamp', 'Swamp'] },
      p2: { battlefield: ['Grizzly Bears'] },
    });
    s = settle(cast(s, 'Pox'));
    expect(triggerLines(s, /^Blood Artist triggers 2 times: /)).toBe(1); // both triggers, one line
  }, 30000);

  it('S-3: Neerdiv does not trigger on a land tapped for mana or a spell cast from the hand', () => {
    const s = scenario(['Island', 'Neerdiv, Devious Diver'], { p1: { battlefield: ['Island', 'Neerdiv, Devious Diver'] } });
    const mana = legalActions(s, 'p1').find((a) => a.isMana)!;
    expect(act(s, mana.action).zones.stack.length).toBe(0);
  });

  it('X-1: the "triggers:" log line names the card, not "~"', () => {
    let s = scenario(['Gravedigger', 'Swamp', 'Grizzly Bears'], { p1: { hand: ['Gravedigger'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp'], graveyard: ['Grizzly Bears'] }, p2: {} });
    s = castAuto(s, 'Gravedigger');
    s = pass(pass(s));
    const lines = (viewFor(s, 'p2').log as { text: string }[]).map((e) => e.text).filter((t) => /triggers:/.test(t));
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.filter((t) => t.includes('~'))).toEqual([]);
    expect(lines.some((t) => t.includes('When Gravedigger enters'))).toBe(true);
  });

  it('A-29: recover does not trigger on the death of the card that has it (CR 702.59a, 603.10a)', () => {
    let s = scenario(["Garza's Assassin", 'Wrath of God', 'Grizzly Bears'], { p1: { hand: ['Wrath of God'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', "Garza's Assassin", "Garza's Assassin"] } });
    s = cast(s, 'Wrath of God');
    s = pass(pass(s));
    expect(triggerLines(s, /^(?:\w+'s )?Garza's Assassin triggers/)).toBe(0);
    // control: another creature dying while the card is already in the graveyard does trigger it
    let t = scenario(["Garza's Assassin", 'Wrath of God', 'Grizzly Bears'], { p1: { hand: ['Wrath of God'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Grizzly Bears'], graveyard: ["Garza's Assassin"] } });
    t = cast(t, 'Wrath of God');
    t = pass(pass(t));
    expect(triggerLines(t, /^(?:\w+'s )?Garza's Assassin triggers/)).toBe(1);
  });

  it('B-6: Fractured Realm doubles the Siege defeat trigger (CR 603.2d, 310.12b)', () => {
    const SIEGE = 'Invasion of Ergamon // Truga Cliffcharger';
    const ROOM = 'Mirror Room // Fractured Realm';
    let s = scenario([ROOM, 'Hill Giant', SIEGE], { p1: { battlefield: [ROOM, 'Hill Giant', { name: SIEGE, counters: { defense: 3 } }] } });
    s.objects[find(s, ROOM, 'battlefield')]!.unlocked = [1];
    s = runCombat(s, { attack: [[find(s, 'Hill Giant', 'battlefield'), find(s, SIEGE, 'battlefield')]], until: 'combatDamage' });
    expect(triggerLines(s, /triggers: When the last defense counter/)).toBe(2);
  }, 30000);

  it('L8: "at the beginning of your next upkeep" fires in an additional upkeep of the same turn (CR 603.7a, 500.9)', () => {
    // Paradox Haze on Alice gives her an additional upkeep after her first one each turn; Pact of the Titan is cast in the first one
    let s = scenario(['Paradox Haze', 'Pact of the Titan', 'Mountain'], { p1: { hand: ['Pact of the Titan'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'] } });
    s.objects[put(s, 'p1', 'battlefield', 'Paradox Haze')]!.attachedTo = 'p1';
    s = runTurns(s, 3);
    expect([s.turn.number, s.turn.step]).toEqual([3, 'upkeep']);
    s = settle(castAuto(s, 'Pact of the Titan'));
    expect(s.delayedTriggers.length).toBe(1);
    for (let i = 0; i < 40 && s.turn.step === 'upkeep'; i++) s = settle(pass(s));
    expect(s.turn.upkeeps).toBe(2);
    expect(s.delayedTriggers.length).toBe(0);
    expect(triggerLines(s, /A delayed triggered ability of Pact of the Titan triggers/)).toBe(1);
  });
});

const ORACLE: Record<string, OracleCard> = {
  'Mana Drain': { name: 'Mana Drain', layout: 'normal', mana_cost: '{U}{U}', type_line: 'Instant', colors: ['U'], oracle_text: "Counter target spell. At the beginning of your next main phase, add an amount of {C} equal to that spell's mana value." },
  'Aggravated Assault': { name: 'Aggravated Assault', layout: 'normal', mana_cost: '{2}{R}', type_line: 'Enchantment', colors: ['R'], oracle_text: '{3}{R}{R}: Untap all creatures you control. After this main phase, there is an additional combat phase followed by an additional main phase. Activate only as a sorcery.' },
};
const indexDefs = (...n: string[]): CardDef[] => n.map((x) => compileCard(ORACLE[x]!));

describe('engine triggers: delayed triggers and turns', () => {
  it('A-30: "at the beginning of that turn\'s end step" belongs to the extra turn: skipped, nothing happens (CR 500.7, 603.7a, 614.10)', () => {
    let s = scenario(['Chance for Glory', 'Stranglehold', 'Mountain'], {
      p1: { battlefield: ['Mountain', 'Mountain', 'Plains'], hand: ['Chance for Glory'] }, p2: { battlefield: ['Stranglehold'] } });
    s = settle(castAuto(s, 'Chance for Glory'));
    expect(s.delayedTriggers.length).toBe(1);
    s = runTurns(s, 4);
    expect(s.result).toBeNull();
    expect(s.delayedTriggers.length).toBe(0); // the turn it waited for was skipped: the record is gone
  }, 30000);

  it('A-30: with a later extra turn taken first, the loss comes in the Chance for Glory turn', () => {
    let s = scenario(['Chance for Glory', 'Nexus of Fate', 'Mountain', 'Island'], {
      p1: { battlefield: ['Mountain', 'Mountain', 'Plains', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island'], hand: ['Chance for Glory', 'Nexus of Fate'] } });
    s = settle(castAuto(s, 'Chance for Glory'));
    s = settle(castAuto(s, 'Nexus of Fate'));
    s = runTurns(s, 3); // turn 2 is the Nexus turn (the most recent extra turn first, CR 500.7)
    expect(s.result).toBeNull();
    s = runTurns(s, 4);
    expect((s.result as { winner?: string } | null)?.winner).toBe('p2'); // Alice lost at the end step of turn 3, the Chance for Glory turn
    expect(s.turn.number).toBe(3);
  }, 30000);

  it('Z2-1: "your next main phase" made in an additional main phase fires at the later main phase of the same turn (CR 603.7a, 505.1a)', () => {
    const M = Array(9).fill('Mountain') as string[];
    let s = scenario(['Mountain', 'Island', 'Shock'], { defs: indexDefs('Mana Drain', 'Aggravated Assault'), p1: { hand: ['Mana Drain', 'Shock'], battlefield: ['Aggravated Assault', ...M, 'Island', 'Island'] } });
    s = settle(activate(s, find(s, 'Aggravated Assault', 'battlefield')));
    for (let i = 0; i < 60 && !(s.turn.step === 'main2' && s.pending?.kind === 'priority'); i++) s = settle(pass(s)); // the additional combat, then the additional main phase
    expect(s.turn.mains).toBe(2);
    s = castAuto(s, 'Shock', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] });
    const shock = s.zones.stack[s.zones.stack.length - 1]!;
    s = castAuto(s, 'Mana Drain', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: shock }] }] });
    s = settle(s);
    expect(s.delayedTriggers.length).toBe(1);
    s = runTurns(s, 2);
    expect(triggerLines(s, /A delayed triggered ability of Mana Drain triggers/)).toBe(1);
    expect(s.delayedTriggers.length).toBe(0);
  }, 30000);
});

const synth = (name: string, type: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{B}', type_line: type, colors: ['B'], oracle_text: text, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) });

describe('engine triggers: review cases', () => {
  it('M6: permanents that enter in one instruction are judged together (CR 603.6d): a lord entering with an Elf counts', () => {
    const defs = [
      synth('Mass Return Test', 'Sorcery', 'Return all creature cards from your graveyard to the battlefield.'),
      synth('Test Elf Lord', 'Creature — Elf', 'Other Elf creatures you control get +1/+1.', ['4', '4']),
      synth('Test Elf', 'Creature — Elf', '', ['2', '2']),
    ];
    for (const order of [['Test Elf', 'Test Elf Lord'], ['Test Elf Lord', 'Test Elf']]) {
      let s = scenario(['Ezuri, Claw of Progress', 'Swamp'], { defs, p1: { hand: ['Mass Return Test'], battlefield: ['Ezuri, Claw of Progress', 'Swamp'], graveyard: order } });
      s = settle(cast(s, 'Mass Return Test'));
      expect(s.zones.battlefield.length, order.join(',')).toBe(4);
      expect(triggerLines(s, /^Ezuri, Claw of Progress triggers/), order.join(',')).toBe(0); // the Elf entered as a 3/3 with the lord: power 2 or less is false
    }
  }, 30000);

  it('A-29: recover does not see its own death when the card leaves the graveyard later in the same resolution', () => {
    const defs = [synth('Wipe And Exile Test', 'Sorcery', 'Destroy all creatures. Exile all graveyards.')];
    let s = scenario(["Garza's Assassin", 'Swamp'], { defs, p1: { hand: ['Wipe And Exile Test'], battlefield: ['Swamp', "Garza's Assassin"] } });
    s = settle(cast(s, 'Wipe And Exile Test'));
    expect(s.zones.exile.length).toBeGreaterThan(0);
    expect(triggerLines(s, /^(?:\w+'s )?Garza's Assassin triggers/)).toBe(0);
  }, 30000);
});
