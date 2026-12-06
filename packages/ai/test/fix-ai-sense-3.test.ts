/**
 * The computer's choices that threw away its own creatures or board:
 *  - bushido and "whenever this creature blocks or becomes blocked, it gets +N/+N" in the combat estimate (CR 702.45a);
 *  - "choose ... to keep; the rest are sacrificed / discarded": the chosen objects are the ones that stay (CR 608.2d, 701.21a);
 *  - "pay any amount of life" as a creature enters, and "chooses a number" against Choice of Damnations (CR 107.1, 608.2d, 119.4).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { battlefieldNames, castAuto, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';
import { makeCtx } from '../src/context';
import { fight, fighter } from '../src/fight';

/** p1 = the computer; p2 attacks with everything and blocks the first attacker it can with its first creature. */
function combat(s: GameState, last: number): GameState {
  for (let n = 0; n < 300 && !s.result && s.turn.number <= last; n++) {
    const d: any = s.pending!; const v = viewFor(s, d.player); let a: any;
    if (d.player === 'p1') a = chooseAction(v, v.pending!, 'k');
    else if (d.kind === 'declareAttackers') a = { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: d.candidates.map((c: any) => ({ attacker: c.id, defender: 'p1' })) } };
    else if (d.kind === 'declareBlockers') { const at = s.combat!.attackers[0]!.id; const c = d.candidates.find((c: any) => c.attackers.includes(at)); a = { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareBlockers', blocks: c ? [{ blocker: c.id, attacker: at }] : [] } }; }
    else a = d.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'k');
    s = applyAction(s, a).state;
  }
  return s;
}

/** Resolves the stack: Bob (p2) is the computer, every non-priority decision too; Alice passes. */
function resolve(s: GameState): GameState {
  for (let n = 0; n < 40 && s.zones.stack.length > 0; n++) {
    const d = s.pending!; const v = viewFor(s, d.player);
    s = applyAction(s, d.player === 'p2' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: 'p1' }).state;
  }
  return s;
}

describe('bushido in the combat estimate', () => {
  it('the computer does not attack Hill Giant into Takeno', () => {
    let s = scenario(['Plains', 'Hill Giant', 'Takeno, Samurai General'], { p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Takeno, Samurai General'] } });
    s = combat(s, 1);
    expect(battlefieldNames(s, 'p1')).toContain('Hill Giant');
  });
  it('the computer does not attack Grizzly Bears into Samurai of the Pale Curtain', () => {
    let s = scenario(['Plains', 'Grizzly Bears', 'Samurai of the Pale Curtain'], { p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Samurai of the Pale Curtain'] } });
    s = combat(s, 1);
    expect(battlefieldNames(s, 'p1')).toContain('Grizzly Bears');
  });
  it('the computer does not block an attacking Takeno with Serra Angel', () => {
    let s = scenario(['Plains', 'Serra Angel', 'Takeno, Samurai General'], { p1: { battlefield: ['Serra Angel'] }, p2: { battlefield: ['Takeno, Samurai General'] } });
    s = combat(s, 2);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  });
  it('bushido is counted once: a 6/6 attacks into Takeno (a 5/5 when it blocks)', () => {
    const SIX = compileCard({ name: 'Test Six', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Beast', oracle_text: '', colors: [], power: '6', toughness: '6' } as OracleCard);
    let s = scenario(['Plains', 'Takeno, Samurai General'], { p1: { battlefield: ['Test Six'] }, p2: { battlefield: ['Takeno, Samurai General'] }, defs: [SIX] });
    s = combat(s, 1);
    expect(s.log.some((l) => /Alice attacks with Test Six/.test(l.text))).toBe(true);
    expect(battlefieldNames(s, 'p2')).not.toContain('Takeno, Samurai General');
  });
  it('once blocked, the pump already in its power is not added again', () => {
    const SIX = compileCard({ name: 'Test Six', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Beast', oracle_text: '', colors: [], power: '6', toughness: '6' } as OracleCard);
    let s = scenario(['Plains', 'Takeno, Samurai General'], { p1: { battlefield: ['Takeno, Samurai General'] }, p2: { battlefield: ['Test Six'] }, defs: [SIX] });
    for (let n = 0; n < 60 && !(s.combat?.attackers[0]?.blocked && s.zones.stack.length === 0 && s.pending?.kind === 'priority'); n++) {
      const d: any = s.pending!;
      if (d.kind === 'declareAttackers') s = applyAction(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: d.candidates.map((c: any) => ({ attacker: c.id, defender: 'p2' })) } } as any).state;
      else if (d.kind === 'declareBlockers') s = applyAction(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [{ blocker: d.candidates[0].id, attacker: s.combat!.attackers[0]!.id }] } } as any).state;
      else if (d.kind === 'priority') s = applyAction(s, { type: 'pass', player: d.player }).state;
      else { const v = viewFor(s, d.player); s = applyAction(s, chooseAction(v, v.pending!, 'k')).state; }
    }
    expect(s.combat?.attackers[0]?.blocked).toBe(true);
    const v = viewFor(s, 'p1');
    const ctx = makeCtx(v, v.pending!, 'k');
    const att = fighter(ctx, s.combat!.attackers[0]!.id);
    expect(att.power).toBe(5);
    expect(fight(att, [fighter(ctx, s.combat!.blockers[0]!.id)]).attackerDies).toBe(true);
  });
  it('the computer still attacks Hill Giant into a plain 2/2 it beats', () => {
    let s = scenario(['Plains', 'Hill Giant', 'Grizzly Bears'], { p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = combat(s, 1);
    expect(s.log.some((l) => /Alice attacks with Hill Giant/.test(l.text))).toBe(true);
  });
});

const BOB = ['Serra Angel', 'Craw Wurm', 'Llanowar Elves', 'Grizzly Bears', 'Forest', 'Forest', 'Plains', 'Mountain'];

const PUMPER = compileCard({ name: 'Test Pumper', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Beast', oracle_text: 'Whenever this creature blocks or becomes blocked, it gets +2/+2 until end of turn.', colors: [], power: '3', toughness: '3' } as OracleCard);

describe('"whenever this creature blocks or becomes blocked, it gets +N/+N" in the combat estimate', () => {
  it('the computer does not attack Hill Giant into it', () => {
    let s = scenario(['Plains', 'Hill Giant'], { p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Test Pumper'] }, defs: [PUMPER] });
    s = combat(s, 1);
    expect(battlefieldNames(s, 'p1')).toContain('Hill Giant');
  });
  it('the computer does not block it with Serra Angel', () => {
    let s = scenario(['Plains', 'Serra Angel'], { p1: { battlefield: ['Serra Angel'] }, p2: { battlefield: ['Test Pumper'] }, defs: [PUMPER] });
    s = combat(s, 2);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  });
});

describe('"choose ... to keep": the chosen ones stay', () => {
  it('Tragic Arrogance cast by the computer: it keeps the opponent\'s weakest creature and its own best', () => {
    let s = scenario(['Plains', 'Forest', 'Tragic Arrogance', 'Serra Angel', 'Craw Wurm', 'Llanowar Elves', 'Grizzly Bears'], { p1: { hand: ['Tragic Arrogance'], battlefield: [...Array(5).fill('Plains'), 'Serra Angel', 'Grizzly Bears'] }, p2: { battlefield: ['Craw Wurm', 'Llanowar Elves', 'Forest'] } });
    s = castAuto(s, 'Tragic Arrogance');
    for (let n = 0; n < 40 && s.zones.stack.length > 0; n++) {
      const d = s.pending!; const v = viewFor(s, d.player);
      s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player }).state;
    }
    expect(battlefieldNames(s, 'p2')).toContain('Llanowar Elves');
    expect(battlefieldNames(s, 'p2')).not.toContain('Craw Wurm');
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  });
  it('the legend rule still keeps the untapped copy', () => {
    let s = scenario(['Plains', 'Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } });
    const [a, b] = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
    s = { ...s, objects: { ...s.objects, [a!]: { ...s.objects[a!]!, tapped: true } } } as GameState;
    const d: any = { kind: 'chooseObjects', id: 'dx', player: 'p1', options: [a, b], min: 1, max: 1, rules: ['CR 704.5j'],
      prompt: "Legend rule: you control more than one legendary permanent named Grizzly Bears. Choose one to keep; the rest are put into their owners' graveyards." };
    const v = { ...viewFor(s, 'p1'), pending: d } as any;
    const act: any = chooseAction(v, d, 'k');
    expect(act.answer.ids).toEqual([b]);
  });
  it('Cataclysm: the computer keeps a big creature and sacrifices Llanowar Elves', () => {
    let s = scenario(['Plains', 'Forest', 'Mountain', 'Cataclysm', 'Serra Angel', 'Craw Wurm', 'Llanowar Elves', 'Grizzly Bears'], { p1: { hand: ['Cataclysm'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Grizzly Bears'] }, p2: { battlefield: BOB } });
    s = resolve(castAuto(s, 'Cataclysm'));
    expect(battlefieldNames(s, 'p2').some((n) => n === 'Serra Angel' || n === 'Craw Wurm')).toBe(true);
    expect(battlefieldNames(s, 'p2')).not.toContain('Llanowar Elves');
  });
  it('Balancing Act: the computer keeps Serra Angel', () => {
    let s = scenario(['Plains', 'Forest', 'Mountain', 'Balancing Act', 'Serra Angel', 'Grizzly Bears', 'Llanowar Elves', 'Craw Wurm', 'Lightning Bolt'], { p1: { hand: ['Balancing Act', 'Lightning Bolt'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Grizzly Bears'] }, p2: { hand: ['Craw Wurm', 'Forest', 'Llanowar Elves'], battlefield: ['Serra Angel', 'Llanowar Elves', 'Grizzly Bears', 'Forest', 'Forest', 'Plains', 'Mountain'] } });
    s = resolve(castAuto(s, 'Balancing Act'));
    expect(battlefieldNames(s, 'p2')).toContain('Serra Angel');
    expect(battlefieldNames(s, 'p2')).not.toContain('Plains');
  });
  it('Balancing Act with six lands each: the computer keeps a spell in hand and discards the Forest', () => {
    let s = scenario(['Plains', 'Forest', 'Balancing Act', 'Llanowar Elves', 'Craw Wurm', 'Lightning Bolt'], { p1: { hand: ['Balancing Act', 'Lightning Bolt'], battlefield: Array(6).fill('Plains') }, p2: { hand: ['Craw Wurm', 'Forest', 'Llanowar Elves'], battlefield: Array(6).fill('Forest') } });
    s = resolve(castAuto(s, 'Balancing Act'));
    expect(s.log.some((l) => /^Balancing Act resolves: Bob discards .*Forest/.test(l.text))).toBe(true);
  });
});

describe('numbers and life payments', () => {
  it('Minion of the Wastes: the computer pays life for its body and it survives', () => {
    let s = scenario(['Swamp', 'Minion of the Wastes', 'Grizzly Bears'], { p1: { hand: ['Minion of the Wastes'], battlefield: Array(6).fill('Swamp') }, p2: { battlefield: ['Grizzly Bears'] } });
    for (let n = 0; n < 100 && s.turn.number <= 1; n++) {
      const d = s.pending!; const v = viewFor(s, d.player);
      s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player }).state;
    }
    expect(s.log.some((l) => l.text === 'Alice pays 0 life as Minion of the Wastes enters.')).toBe(false);
    if (battlefieldNames(s, 'p1').includes('Minion of the Wastes')) expect(s.players.find((p) => p.id === 'p1')!.life).toBeGreaterThan(5);
  });
  it('Nameless Race and Phyrexian Processor: the computer pays some life', () => {
    for (const [name, lands] of [['Nameless Race', 4], ['Phyrexian Processor', 4]] as const) {
      let s = scenario(['Swamp', name, 'Serra Angel'], { p1: { hand: [name], battlefield: Array(lands).fill('Swamp') }, p2: { battlefield: ['Serra Angel'] } });
      s = castAuto(s, name);
      for (let n = 0; n < 20 && s.zones.stack.length > 0; n++) {
        const d = s.pending!; const v = viewFor(s, d.player);
        s = applyAction(s, d.kind === 'priority' ? { type: 'pass', player: d.player } : chooseAction(v, v.pending!, 'k')).state;
      }
      expect(s.log.some((l) => l.text === `Alice pays 0 life as ${name} enters.`)).toBe(false);
      expect(s.players.find((p) => p.id === 'p1')!.life).toBeGreaterThanOrEqual(13);
    }
  });
  it('Choice of Damnations: the computer does not choose 0 and keep nothing', () => {
    let s = scenario(['Swamp', 'Forest', 'Plains', 'Mountain', 'Choice of Damnations', 'Serra Angel', 'Craw Wurm', 'Llanowar Elves', 'Grizzly Bears'], { p1: { hand: ['Choice of Damnations'], battlefield: Array(6).fill('Swamp') }, p2: { battlefield: ['Serra Angel', 'Craw Wurm', 'Llanowar Elves', 'Grizzly Bears', 'Forest', 'Forest', 'Plains', 'Mountain'] } });
    s = castAuto(s, 'Choice of Damnations');
    for (let n = 0; n < 40 && s.zones.stack.length > 0; n++) {
      const d: any = s.pending!; const v = viewFor(s, d.player);
      if (d.player === 'p1' && d.kind === 'yesNo') s = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'yesNo', yes: false } } as any).state;
      else s = applyAction(s, d.player === 'p2' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: 'p1' }).state;
    }
    expect(battlefieldNames(s, 'p2').length).toBeGreaterThan(0);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBeGreaterThan(0);
  });
});

describe('an X whose damage or life loss to the computer would kill it', () => {
  const BASICS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];
  for (const card of ['Molten Disaster', 'Exocrine', "Terisiare's Devastation"]) {
    it(`${card} at 8 life with fifteen lands: the computer survives its own spell`, () => {
      let s = scenario([...BASICS, card, 'Grizzly Bears'], { p1: { hand: [card], battlefield: BASICS.flatMap((b) => Array(3).fill(b)) }, p2: { battlefield: ['Grizzly Bears'] } });
      s.players[0]!.life = 8;
      for (let n = 0; n < 200 && !s.result && s.turn.number === 1 && s.pending; n++) { const v = viewFor(s, s.pending.player); s = applyAction(s, chooseAction(v, v.pending!, 'k' + n)).state; }
      expect(s.result ?? null).toBeNull();
      expect(s.players[0]!.life).toBeGreaterThan(0);
    }, 60000);
  }
  it('Exocrine at 20 life with fifteen lands: cast with a large X, not 0', () => {
    let s = scenario([...BASICS, 'Exocrine', 'Grizzly Bears', 'Hill Giant'], { p1: { hand: ['Exocrine'], battlefield: BASICS.flatMap((b) => Array(3).fill(b)) }, p2: { battlefield: ['Grizzly Bears', 'Hill Giant'] } });
    for (let n = 0; n < 200 && !s.result && s.turn.number === 1 && s.pending; n++) { const v = viewFor(s, s.pending.player); s = applyAction(s, chooseAction(v, v.pending!, 'k' + n)).state; }
    const cast = s.log.find((l) => /^Alice casts Exocrine/.test(l.text))?.text ?? '';
    expect(Number(/X = (\d+)/.exec(cast)?.[1] ?? 0)).toBeGreaterThanOrEqual(3);
    expect(s.players[0]!.life).toBeGreaterThan(0);
  }, 60000);
  it('Molten Disaster at 20 life against an opponent at 5: an X that wins', () => {
    let s = scenario(['Mountain', 'Molten Disaster', 'Grizzly Bears'], { p1: { hand: ['Molten Disaster'], battlefield: Array(10).fill('Mountain') }, p2: { battlefield: ['Grizzly Bears'] } });
    s.players[1]!.life = 5;
    for (let n = 0; n < 200 && !s.result && s.turn.number === 1 && s.pending; n++) { const v = viewFor(s, s.pending.player); s = applyAction(s, chooseAction(v, v.pending!, 'k' + n)).state; }
    expect((s.result as any)?.winner ?? (s.result as any)?.winners?.[0]).toBe('p1');
  }, 60000);
  it('Molten Disaster at 20 life still kills the Bears', () => {
    let s = scenario(['Mountain', 'Molten Disaster', 'Grizzly Bears'], { p1: { hand: ['Molten Disaster'], battlefield: Array(6).fill('Mountain') }, p2: { battlefield: ['Grizzly Bears'] } });
    for (let n = 0; n < 200 && !s.result && s.turn.number === 1 && s.pending; n++) { const v = viewFor(s, s.pending.player); s = applyAction(s, chooseAction(v, v.pending!, 'k' + n)).state; }
    expect(battlefieldNames(s, 'p2')).not.toContain('Grizzly Bears');
    expect(s.players[0]!.life).toBeGreaterThan(0);
  }, 60000);
});
