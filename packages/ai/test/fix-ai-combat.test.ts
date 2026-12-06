/**
 * The bot in combat with the cards whose worth depends on the fight in front of it:
 *  - it prevents or removes an attack that would kill it (Fog, Maze of Ith, Settle the Wreckage; CR 615.1, 506.4), and keeps Fog when the attack is small;
 *  - it attacks through an attack tax when the attack is lethal and it can pay (Propaganda; CR 508.1h-j);
 *  - it crews a Vehicle that attacks better than its crew, and saddles a Mount with creatures that could not attack (CR 702.122, 702.171);
 *  - it attacks a planeswalker its attacker finishes, and a battle it controls (CR 506.3, 508.1b, 310.12);
 *  - it regenerates a creature about to be destroyed, and not for nothing at the end of the turn (CR 701.19).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction, explainPriority } from '../src/index';

const SETTLE = compileCard({
  name: 'Settle the Wreckage', layout: 'normal', mana_cost: '{2}{W}{W}', type_line: 'Instant', colors: ['W'],
  oracle_text: 'Exile all attacking creatures target player controls. That player may search their library for that many basic land cards, put those cards onto the battlefield tapped, then shuffle.',
} as OracleCard);
const RIVER_BOA = compileCard({
  name: 'River Boa', layout: 'normal', mana_cost: '{1}{G}', type_line: 'Creature — Snake', colors: ['G'], power: '2', toughness: '1',
  oracle_text: "Islandwalk (This creature can't be blocked as long as defending player controls an Island.)\n{G}: Regenerate this creature.",
} as OracleCard);

const bot = (s: GameState, p: 'p1' | 'p2'): GameState => { const v = viewFor(s, p); return act(s, chooseAction(v, v.pending!, 'seed')); };

/** p1 (a scripted player) attacks p2 with every creature and never blocks or casts; p2 is the bot. Plays until p1's first turn is over. */
function p1AttacksAll(s: GameState): GameState {
  s = act(s, { type: 'pass', player: 'p1' });
  const d = s.pending!;
  if (d.kind !== 'declareAttackers') throw new Error(`expected the attack, got ${d.kind}`);
  s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: d.candidates.map((c) => ({ attacker: c.id, defender: 'p2' })) } });
  for (let i = 0; i < 60 && !s.result && s.turn.number === 1; i++) {
    const p = s.pending!;
    s = p.player === 'p2' ? bot(s, 'p2') : p.kind === 'priority' ? act(s, { type: 'pass', player: 'p1' }) : bot(s, 'p1');
  }
  return s;
}

/** Pass (and declare no attack) until p2's declare-attackers decision of turn 2. */
function toP2Attack(s: GameState): GameState {
  while (!(s.turn.number === 2 && s.pending?.kind === 'declareAttackers')) {
    const d = s.pending!;
    s = act(s, d.kind === 'declareAttackers' ? { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } } : { type: 'pass', player: d.player });
  }
  return s;
}

/** p2 (the bot) plays from its first main phase of turn 2 to the end of that turn; p1 only passes and blocks nothing. */
function p2Turn(s: GameState): GameState {
  while (!(s.turn.number === 2 && s.turn.step === 'main1' && s.pending?.player === 'p2')) {
    const d = s.pending!;
    s = act(s, d.kind === 'declareAttackers' ? { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } } : { type: 'pass', player: d.player });
  }
  for (let i = 0; i < 80 && !s.result && s.turn.number === 2; i++) {
    const p = s.pending!;
    if (p.player === 'p2') s = bot(s, 'p2');
    else if (p.kind === 'declareBlockers') s = act(s, { type: 'answer', player: 'p1', decisionId: p.id, answer: { kind: 'declareBlockers', blocks: [] } });
    else s = act(s, { type: 'pass', player: p.player });
  }
  return s;
}

const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('the bot stops an attack that would kill it', () => {
  it('Fog at 6 life against 6 damage', () => {
    const s = p1AttacksAll(scenario(['Hill Giant', 'Forest', 'Fog'], { life: 6, stops: AI_STOPS, p1: { battlefield: ['Hill Giant', 'Hill Giant'] }, p2: { battlefield: ['Forest', 'Forest'], hand: ['Fog'] } }));
    expect(s.result ?? null).toBeNull();
    expect(lifeOf(s, 'p2')).toBe(6);
    expect(s.zones.graveyard.p2).toContain(find(s, 'Fog', 'graveyard'));
  });

  it('Fog is kept against an attack that takes little of its life', () => {
    const s = p1AttacksAll(scenario(['Grizzly Bears', 'Forest', 'Fog'], { stops: AI_STOPS, p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Forest', 'Forest'], hand: ['Fog'] } }));
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(s.zones.hand.p2).toContain(find(s, 'Fog', 'hand'));
  });

  it('Fog is kept when its blockers win the fight', () => {
    const s = p1AttacksAll(scenario(['Grizzly Bears', 'Hill Giant', 'Forest', 'Fog'], { life: 4, stops: AI_STOPS, p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant', 'Hill Giant', 'Forest', 'Forest'], hand: ['Fog'] } }));
    expect(s.zones.hand.p2).toContain(find(s, 'Fog', 'hand'));
    expect(lifeOf(s, 'p2')).toBe(4);
  });

  it('Maze of Ith on the attacker at 3 life', () => {
    const s = p1AttacksAll(scenario(['Hill Giant', 'Maze of Ith'], { life: 3, stops: AI_STOPS, p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Maze of Ith'] } }));
    expect(s.result ?? null).toBeNull();
    expect(lifeOf(s, 'p2')).toBe(3);
  });

  it('Maze of Ith, an ability it can use every turn, also against a small attack', () => {
    const s = p1AttacksAll(scenario(['Grizzly Bears', 'Maze of Ith'], { stops: AI_STOPS, p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Maze of Ith'] } }));
    expect(lifeOf(s, 'p2')).toBe(20);
  });

  it('Settle the Wreckage exiles the attackers', () => {
    const defs: CardDef[] = [SETTLE];
    const s = p1AttacksAll(scenario(['Hill Giant', 'Plains'], { defs, life: 6, stops: AI_STOPS, p1: { battlefield: ['Hill Giant', 'Hill Giant'] }, p2: { battlefield: ['Plains', 'Plains', 'Plains', 'Plains'], hand: ['Settle the Wreckage'] } }));
    expect(s.result ?? null).toBeNull();
    expect(lifeOf(s, 'p2')).toBe(6);
    expect(s.zones.exile.length).toBe(2);
  });
});

describe('the bot attacks through an attack tax when the attack is lethal', () => {
  it('Propaganda: three Hill Giants into 6 life with eight Islands, the tax paid', () => {
    let s = toP2Attack(scenario(['Hill Giant', 'Island', 'Propaganda'], { life: 6, stops: AI_STOPS, p1: { battlefield: ['Propaganda'] }, p2: { battlefield: ['Hill Giant', 'Hill Giant', 'Hill Giant', ...Array(8).fill('Island')] } }));
    for (let i = 0; i < 40 && !s.result; i++) s = s.pending!.player === 'p2' ? bot(s, 'p2') : act(s, { type: 'pass', player: 'p1' });
    expect(s.result?.winner).toBe('p2');
  });

  it('Propaganda: a mana creature that attacks pays no tax', () => {
    let s = toP2Attack(scenario(['Hill Giant', 'Island', 'Llanowar Elves', 'Propaganda'], { life: 6, stops: AI_STOPS, p1: { battlefield: ['Propaganda'] }, p2: { battlefield: ['Hill Giant', 'Hill Giant', 'Hill Giant', 'Llanowar Elves', ...Array(7).fill('Island')] } }));
    for (let i = 0; i < 40 && !s.result; i++) s = s.pending!.player === 'p2' ? bot(s, 'p2') : act(s, { type: 'pass', player: 'p1' });
    expect(s.result?.winner).toBe('p2');
  });

  it('Propaganda: no attack when the tax can not be paid', () => {
    const s = toP2Attack(scenario(['Hill Giant', 'Island', 'Propaganda'], { life: 6, stops: AI_STOPS, p1: { battlefield: ['Propaganda'] }, p2: { battlefield: ['Hill Giant', 'Hill Giant', 'Hill Giant', 'Island'] } }));
    const v = viewFor(s, 'p2');
    const a = chooseAction(v, v.pending!, 'seed');
    expect(a.type === 'answer' && a.answer.kind === 'declareAttackers' ? a.answer.attacks : null).toEqual([]);
  });
});

describe('the bot crews and saddles', () => {
  it("Smuggler's Buggy is crewed by a Hill Giant and attacks", () => {
    const s0 = scenario(['Grizzly Bears', 'Hill Giant', "Smuggler's Buggy"], { stops: AI_STOPS, life: 30, p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ["Smuggler's Buggy", 'Hill Giant', 'Hill Giant'] } });
    const buggy = find(s0, "Smuggler's Buggy", 'battlefield');
    const s = p2Turn(s0);
    expect(s.objects[buggy]?.tapped).toBe(true); // a Vehicle taps only by attacking here: nothing else taps it
    expect(lifeOf(s, 'p1')).toBeLessThanOrEqual(30 - 5);
  });

  it('a Vehicle is not crewed when its crew attacks better on its own', () => {
    let s = scenario(['Grizzly Bears', 'Hill Giant', 'Colossal Dreadmaw', "Smuggler's Buggy"], { stops: AI_STOPS, p2: { battlefield: ["Smuggler's Buggy", 'Colossal Dreadmaw'] } });
    while (!(s.turn.number === 2 && s.turn.step === 'main1' && s.pending?.player === 'p2')) s = act(s, { type: 'pass', player: s.pending!.player });
    expect(explainPriority(viewFor(s, 'p2'), 'seed').map((x) => x.label).some((l) => /Crew/.test(l))).toBe(false);
  });

  it('a Mount is saddled by a creature that can not attack this turn, and not by one that can', () => {
    const at = (sick: boolean): string[] => {
      let s = scenario(['Caustic Bronco', 'Hill Giant'], { stops: AI_STOPS, p2: { battlefield: ['Caustic Bronco', { name: 'Hill Giant', ...(sick ? { since: 2 } : {}) }] } });
      while (!(s.turn.number === 2 && s.turn.step === 'main1' && s.pending?.player === 'p2')) s = act(s, { type: 'pass', player: s.pending!.player });
      return explainPriority(viewFor(s, 'p2'), 'seed').map((x) => x.label);
    };
    expect(at(true).some((l) => /Saddle/.test(l))).toBe(true);
    expect(at(false).some((l) => /Saddle/.test(l))).toBe(false);
  });
});

describe('the bot attacks a planeswalker or a battle', () => {
  it('Jace Beleren with 3 loyalty and nothing to block: one Hill Giant finishes him', () => {
    const s = toP2Attack(scenario(['Hill Giant', 'Jace Beleren'], { stops: AI_STOPS, p1: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 3 } }] }, p2: { battlefield: ['Hill Giant', 'Hill Giant'] } }));
    const jace = find(s, 'Jace Beleren', 'battlefield');
    const v = viewFor(s, 'p2');
    const a = chooseAction(v, v.pending!, 'seed');
    const attacks = a.type === 'answer' && a.answer.kind === 'declareAttackers' ? a.answer.attacks : [];
    expect(attacks.filter((x) => x.defender === jace).length).toBe(1);
    expect(attacks.filter((x) => x.defender === 'p1').length).toBe(1);
  });

  it('a lethal attack still goes at the player', () => {
    const s = toP2Attack(scenario(['Hill Giant', 'Jace Beleren'], { life: 6, stops: AI_STOPS, p1: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 3 } }] }, p2: { battlefield: ['Hill Giant', 'Hill Giant'] } }));
    const v = viewFor(s, 'p2');
    const a = chooseAction(v, v.pending!, 'seed');
    const attacks = a.type === 'answer' && a.answer.kind === 'declareAttackers' ? a.answer.attacks : [];
    expect(attacks.map((x) => x.defender)).toEqual(['p1', 'p1']);
  });

  it('a battle the bot controls (Invasion of Ergamon, 3 defense) is attacked by a Hill Giant', () => {
    const s0 = scenario(['Hill Giant', 'Invasion of Ergamon // Truga Cliffcharger'], { stops: AI_STOPS, p2: { battlefield: ['Hill Giant', { name: 'Invasion of Ergamon // Truga Cliffcharger', counters: { defense: 3 } }] } });
    const battle = find(s0, 'Invasion of Ergamon // Truga Cliffcharger', 'battlefield');
    const s = toP2Attack(s0);
    const d = s.pending!;
    if (d.kind !== 'declareAttackers') throw new Error(d.kind);
    expect(d.candidates.some((c) => c.defenders.includes(battle))).toBe(true);
    const v = viewFor(s, 'p2');
    const a = chooseAction(v, v.pending!, 'seed');
    const attacks = a.type === 'answer' && a.answer.kind === 'declareAttackers' ? a.answer.attacks : [];
    expect(attacks.some((x) => x.defender === battle)).toBe(true);
  });
});

describe('the bot regenerates', () => {
  it('Drudge Skeletons hit by Lightning Bolt: regenerated in response', () => {
    let s = scenario(['Drudge Skeletons', 'Swamp', 'Mountain', 'Lightning Bolt'], { stops: AI_STOPS, p1: { battlefield: ['Mountain', 'Mountain'], hand: ['Lightning Bolt'] }, p2: { battlefield: ['Drudge Skeletons', 'Swamp', 'Swamp'] } });
    const sk = find(s, 'Drudge Skeletons', 'battlefield');
    s = act(s, legalActions(s, 'p1').find((l) => l.action.type === 'cast')!.action);
    s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'object', id: sk }] } });
    if (s.pending?.kind === 'payCost') s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } });
    for (let i = 0; i < 12 && s.zones.stack.length > 0; i++) s = s.pending!.player === 'p2' ? bot(s, 'p2') : act(s, { type: 'pass', player: s.pending!.player });
    expect(s.zones.battlefield).toContain(sk);
  });

  it('River Boa is not regenerated for nothing at the end of the turn', () => {
    const defs: CardDef[] = [RIVER_BOA];
    let s = scenario(['Forest', 'Mountain'], { defs, stops: AI_STOPS, p1: { battlefield: ['Mountain'] }, p2: { battlefield: ['River Boa', 'Forest', 'Forest'] } });
    let regenerations = 0;
    for (let i = 0; i < 60 && s.turn.number === 1; i++) {
      const p = s.pending!;
      if (p.player === 'p2') {
        const v = viewFor(s, 'p2');
        const a = chooseAction(v, v.pending!, 'seed');
        if (a.type === 'activate') regenerations++;
        s = act(s, a);
      } else s = act(s, p.kind === 'declareAttackers' ? { type: 'answer', player: 'p1', decisionId: p.id, answer: { kind: 'declareAttackers', attacks: [] } } : { type: 'pass', player: p.player });
    }
    expect(regenerations).toBe(0);
  });
});
