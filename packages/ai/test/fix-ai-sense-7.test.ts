/**
 * The computer's answers to choices that the generic rules of answers.ts got wrong:
 *  - tribute and clash (CR 702.104a, 701.30a); the face-down / face-up piles (CR 700.3, 608.2d); "put or remove" a counter (CR 608.2d);
 *  - "each player chooses a creature type", "target player chooses a card name, then reveals the top card of their library" (CR 205.3m, 201.3);
 *  - the creature it chooses for an opponent's fight (CR 701.14a); a vote whose sweep spares a creature (CR 701.38a);
 *  - group target rules ("two target creatures that share a creature type", CR 115.1, 601.2c), an X for "target creature with power X" (CR 601.2c);
 *  - a search of an opponent's library that exiles; life totals that "become" a number (CR 119.5); Ad Nauseam's repeats (CR 608.2d);
 *  - ward costs paid in life or not payable at all (CR 702.21a); counted amounts ("equal to the number of ..."); a mode that destroys nothing.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, legalActions, viewFor, type GameState, type OracleCard, type PlayerId } from '@openmtg/engine';
import { act, battlefieldNames, castAuto, find, life, put, scenario, zoneNames } from '../../engine/test/m3/scenario';
import { mpScenario } from '../../engine/test/m12/rules/helpers';
import { chooseAction, explainPriority } from '../src/index';
import { makeCtx } from '../src/context';
import { withCounts } from '../src/intent';
import { countOf } from '../src/readings';
import { incomingDamage } from '../src/source';

const card = (o: Partial<OracleCard> & { name: string; oracle_text: string; type_line: string }): ReturnType<typeof compileCard> =>
  compileCard({ layout: 'normal', mana_cost: '', colors: [], ...o } as OracleCard);
const SECRET_TUNNEL = card({ name: 'Secret Tunnel', type_line: 'Land — Cave',
  oracle_text: "This land can't be blocked.\n{T}: Add {C}.\n{4}, {T}: Two target creatures you control that share a creature type can't be blocked this turn." });
const BIORHYTHM = card({ name: 'Biorhythm', mana_cost: '{6}{G}{G}', cmc: 8, type_line: 'Sorcery', colors: ['G'],
  oracle_text: "Each player's life total becomes the number of creatures they control." } as never);
const BASIN = card({ name: 'Ent-Draught Basin', mana_cost: '{2}', cmc: 2, type_line: 'Artifact',
  oracle_text: '{X}, {T}: Put a +1/+1 counter on target creature with power X. Activate only as a sorcery.' } as never);
const WITCH = card({ name: 'Sedgemoor Witch', mana_cost: '{2}{B}', cmc: 3, type_line: 'Creature — Human Warlock', colors: ['B'], power: '3', toughness: '2',
  oracle_text: 'Menace, ward—Pay 3 life.\nMagecraft — Whenever you cast or copy an instant or sorcery spell, create a 1/1 black and green Pest creature token with "When this token dies, you gain 1 life."' } as never);
const TENDRILS = card({ name: 'Tendrils of Corruption', mana_cost: '{3}{B}', cmc: 4, type_line: 'Instant', colors: ['B'],
  oracle_text: 'Tendrils of Corruption deals X damage to target creature and you gain X life, where X is the number of Swamps you control.' } as never);
const BROTHERHOODS_END = card({ name: "Brotherhood's End", mana_cost: '{1}{R}{R}', cmc: 3, type_line: 'Sorcery', colors: ['R'],
  oracle_text: 'Choose one —\n• Brotherhood\'s End deals 3 damage to each creature and each planeswalker.\n• Destroy all artifacts with mana value 3 or less.' } as never);

const bot = (s: GameState, p: PlayerId): GameState => { const v = viewFor(s, p); return applyAction(s, chooseAction(v, v.pending!, 'k')).state; };
const counters = (s: GameState, name: string): number => s.objects[s.zones.battlefield.find((id) => s.objects[id]!.defId === name)!]!.counters['+1/+1'] ?? 0;
const texts = (s: GameState): string[] => s.log.map((l) => l.text);

/** Alice (p1) passes and answers no and Human; Bob (p2) is the computer. */
function resolveBob(s: GameState): GameState {
  for (let n = 0; n < 60 && !s.result && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); n++) {
    const d: any = s.pending!;
    if ((d.decidedBy ?? d.player) === 'p2' && d.kind !== 'priority') { s = bot(s, 'p2'); continue; }
    if (d.kind === 'yesNo' && d.player === 'p1') { s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'yesNo', yes: false } } as any); continue; }
    if (d.kind === 'chooseName' && d.player === 'p1') { s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseName', name: 'Human' } } as any); continue; }
    if (d.kind !== 'priority') { s = bot(s, d.player); continue; }
    s = act(s, { type: 'pass', player: d.player });
  }
  return s;
}

/** The computer (p1) plays its whole turn 1; Bob only passes. */
function computerTurn(s: GameState): GameState {
  for (let n = 0; n < 80 && !s.result && s.turn.number === 1 && s.pending; n++) {
    const d = s.pending; const v = viewFor(s, d.player);
    s = applyAction(s, d.player === 'p1' ? chooseAction(v, v.pending!, 'k' + n) : { type: 'pass', player: d.player }).state;
  }
  return s;
}

describe('tribute and clash (C1-9)', () => {
  it('Snake of the Golden Grove: no tribute for 4 life', () => {
    let s = scenario(['Forest', 'Snake of the Golden Grove', 'Grizzly Bears'], { p1: { hand: ['Snake of the Golden Grove'], battlefield: Array(5).fill('Forest') }, p2: { battlefield: ['Grizzly Bears'] } });
    s = resolveBob(castAuto(s, 'Snake of the Golden Grove'));
    expect(counters(s, 'Snake of the Golden Grove')).toBe(0);
  });
  it('Thunder Brute: no tribute for one turn of haste', () => {
    let s = scenario(['Mountain', 'Thunder Brute', 'Grizzly Bears'], { p1: { hand: ['Thunder Brute'], battlefield: Array(6).fill('Mountain') }, p2: { battlefield: ['Grizzly Bears'] } });
    s = resolveBob(castAuto(s, 'Thunder Brute'));
    expect(counters(s, 'Thunder Brute')).toBe(0);
  });
  it('Pulling Teeth: Bob keeps the Shivan Dragon he can cast on top', () => {
    let s = scenario(['Swamp', 'Pulling Teeth', 'Shivan Dragon', 'Mountain'], { p1: { hand: ['Pulling Teeth'], battlefield: ['Swamp', 'Swamp'] }, p2: { hand: ['Mountain'], battlefield: Array(5).fill('Mountain'), library: ['Shivan Dragon'] } });
    s = resolveBob(castAuto(s, 'Pulling Teeth', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as any] }));
    expect(s.objects[s.zones.library.p2![0]!]!.defId).toBe('Shivan Dragon');
  });
});

describe('"each player chooses a creature type" (C1-10)', () => {
  it('Harsh Mercy: the computer keeps its Serra Angel', () => {
    let s = scenario(['Plains', 'Harsh Mercy', 'Serra Angel', 'Grizzly Bears'], { p1: { hand: ['Harsh Mercy'], battlefield: Array(3).fill('Plains') }, p2: { hand: ['Grizzly Bears', 'Grizzly Bears'], battlefield: ['Serra Angel'] } });
    s = resolveBob(castAuto(s, 'Harsh Mercy'));
    expect(battlefieldNames(s, 'p2')).toContain('Serra Angel');
  });
  it("Patriarch's Bidding: the computer returns its Serra Angel", () => {
    let s = scenario(['Swamp', "Patriarch's Bidding", 'Serra Angel', 'Grizzly Bears'], { p1: { hand: ["Patriarch's Bidding"], battlefield: Array(5).fill('Swamp') }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'], graveyard: ['Serra Angel'] } });
    s = resolveBob(castAuto(s, "Patriarch's Bidding"));
    expect(battlefieldNames(s, 'p2')).toContain('Serra Angel');
  });
});

describe('the face-down and face-up piles (C1-11)', () => {
  it("Fortune's Favor cast by the computer: it keeps the four face-up cards", () => {
    let s = scenario(['Island', "Fortune's Favor", 'Serra Angel', 'Grizzly Bears', 'Shivan Dragon'], {
      p1: { hand: ["Fortune's Favor"], battlefield: Array(4).fill('Island'), library: ['Serra Angel', 'Grizzly Bears', 'Shivan Dragon', 'Island'] },
    });
    s = castAuto(s, "Fortune's Favor", { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as any] });
    for (let n = 0; n < 40 && s.pending && s.zones.stack.length > 0; n++) {
      const d: any = s.pending;
      if (d.player === 'p2' && d.kind === 'chooseObjects') s = act(s, { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'chooseObjects', ids: [] } } as any);
      else if (d.player === 'p1' && d.kind !== 'priority') s = bot(s, 'p1');
      else s = act(s, { type: 'pass', player: d.player });
    }
    expect(zoneNames(s, 'hand', 'p1').length).toBe(4);
  });
});

describe('naming the top card of its own library (C1-12)', () => {
  it('Vexing Arcanix: the computer names a card it can reveal', () => {
    let s = scenario(['Island', 'Vexing Arcanix', 'Serra Angel', 'Grizzly Bears', 'Forest', 'Lightning Bolt'], {
      p1: { battlefield: ['Vexing Arcanix', 'Island', 'Island', 'Island'], hand: ['Lightning Bolt'] },
      p2: { battlefield: ['Serra Angel', 'Forest'], hand: ['Grizzly Bears'], library: ['Forest', 'Forest', 'Forest'] },
    });
    s = act(s, legalActions(s, 'p1').find((x) => x.kind === 'activate' && s.objects[x.object!]!.defId === 'Vexing Arcanix')!.action);
    for (let n = 0; n < 40 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); n++) {
      const d: any = s.pending;
      if (d.kind === 'chooseTargets' && d.player === 'p1') s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } } as any);
      else if (d.kind === 'payCost' && d.player === 'p1') s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'payCost', auto: true } } as any);
      else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else s = bot(s, d.player);
    }
    expect(life(s, 'p2')).toBe(20);
  });
});

describe("an opponent's fight (C1-13)", () => {
  it('Arena: the computer fights with its Serra Angel', () => {
    let s = scenario(['Arena', 'Hill Giant', 'Serra Angel', 'Grizzly Bears', 'Llanowar Elves', 'Swamp', 'Forest'], {
      p1: { battlefield: ['Arena', 'Hill Giant', 'Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Serra Angel', 'Grizzly Bears', 'Llanowar Elves', 'Forest'] },
    });
    const giant = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Hill Giant')!;
    s = act(s, legalActions(s, 'p1').find((x) => x.kind === 'activate' && !x.isMana && s.objects[x.object!]!.defId === 'Arena')!.action);
    for (let n = 0; n < 40 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); n++) {
      const d: any = s.pending;
      if ((d.decidedBy ?? d.player) === 'p2' && d.kind !== 'priority') s = bot(s, 'p2');
      else if (d.kind === 'chooseTargets') s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'object', id: giant }] } } as any);
      else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else s = bot(s, d.player);
    }
    expect(battlefieldNames(s, 'p1')).not.toContain('Hill Giant');
    expect(battlefieldNames(s, 'p2')).toContain('Serra Angel');
  });
});

describe('votes (C1-14)', () => {
  it('Magister of Worth, three players: the computer keeps its Serra Angel', () => {
    const board = { battlefield: ['Serra Angel', 'Grizzly Bears', 'Forest'] };
    let s = mpScenario({ players: 3, cards: ['Magister of Worth', 'Serra Angel', 'Grizzly Bears', 'Forest', 'Swamp'], zones: { p1: { hand: ['Magister of Worth'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Swamp', 'Grizzly Bears'] }, p2: board, p3: board } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Magister of Worth', 'hand', 'p1') } as any);
    for (let n = 0; n < 120 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); n++) {
      const d: any = s.pending;
      if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.player === 'p1' && d.kind === 'chooseOption') s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseOption', ids: ['grace'] } } as any);
      else if (d.player === 'p1' && d.kind === 'payCost') s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'payCost', auto: true } } as any);
      else s = bot(s, d.decidedBy ?? d.player);
    }
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Serra Angel' && s.objects[id]!.controller === 'p2')).toBe(true);
  });
});

describe('group target rules (C1-15)', () => {
  it('Secret Tunnel: the computer picks two creatures that share a creature type', () => {
    const s = scenario(['Grizzly Bears', 'Hill Giant', 'Mountain'], { defs: [SECRET_TUNNEL],
      p1: { battlefield: ['Secret Tunnel', 'Hill Giant', 'Grizzly Bears', 'Grizzly Bears', 'Mountain', 'Mountain', 'Mountain', 'Mountain'] } });
    const a = legalActions(s, 'p1').find((x) => /Two target creatures/.test(x.label))!;
    const r = applyAction(s, a.action);
    expect(r.state.pending?.kind).toBe('chooseTargets');
    const ai = chooseAction(viewFor(r.state, 'p1'), r.state.pending!, 'x');
    expect(applyAction(r.state, ai).error).toBeUndefined();
  });
});

describe('"put or remove" (C3-14)', () => {
  it('Jinxed Choker it controls: the computer removes a charge counter', () => {
    let s = scenario(['Island', 'Jinxed Choker'], { p1: { battlefield: [{ name: 'Jinxed Choker', counters: { charge: 3 } }, 'Island', 'Island', 'Island'] } });
    s = act(s, legalActions(s, 'p1').find((x) => x.kind === 'activate' && /\{3\}/.test(x.label) && s.objects[x.object!]!.defId === 'Jinxed Choker')!.action);
    for (let n = 0; n < 10 && s.pending?.kind !== 'chooseOption'; n++) {
      const d = s.pending!;
      s = d.kind === 'payCost' ? act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'payCost', auto: true } } as any) : act(s, { type: 'pass', player: d.player });
    }
    expect(s.pending?.kind).toBe('chooseOption');
    const a: any = chooseAction(viewFor(s, 'p1'), s.pending!, 'x');
    expect(a.answer.ids).toEqual(['1']);
  });
});

describe("searching an opponent's library (C3-16)", () => {
  it("Jester's Cap: the computer exiles the opponent's best cards, not three Plains", () => {
    let s = scenario(['Swamp', "Jester's Cap", 'Serra Angel', 'Hill Giant', 'Lightning Bolt'], { p1: { battlefield: ["Jester's Cap", 'Swamp', 'Swamp'] }, p2: { library: ['Serra Angel', 'Hill Giant', 'Lightning Bolt'] } });
    s = act(s, legalActions(s, 'p1').find((x) => x.kind === 'activate' && s.objects[x.object!]?.defId === "Jester's Cap")!.action);
    for (let n = 0; n < 40 && s.pending && !texts(s).some((t) => /searches Bob's library/.test(t)); n++) {
      const d: any = s.pending;
      if (d.kind === 'chooseTargets') s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } } as any);
      else if (d.kind === 'payCost') s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'payCost', auto: true } } as any);
      else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else s = bot(s, d.player);
    }
    expect((s.zones.exile ?? []).map((id) => s.objects[id]!.defId).sort()).toEqual(['Hill Giant', 'Lightning Bolt', 'Serra Angel']);
  });
  it('Sadistic Sacrament: the computer exiles cards, it does not find nothing', () => {
    let s = scenario(['Swamp', 'Sadistic Sacrament', 'Serra Angel', 'Hill Giant', 'Lightning Bolt'], { p1: { battlefield: ['Swamp', 'Swamp', 'Swamp'], hand: ['Sadistic Sacrament'] }, p2: { library: ['Serra Angel', 'Hill Giant', 'Lightning Bolt'] } });
    for (let i = 0; i < 60 && s.pending && !texts(s).some((l) => /searches Bob's library/.test(l)); i++) {
      const d = s.pending; s = act(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(viewFor(s, d.player), d, 'k' + i) : { type: 'pass', player: d.player });
    }
    expect(texts(s)).not.toContain("Alice searches Bob's library and finds nothing.");
    // Bob has drawn the Serra Angel by the time it resolves: the two best cards left go
    expect((s.zones.exile ?? []).map((id) => s.objects[id]!.defId)).toEqual(expect.arrayContaining(['Hill Giant', 'Lightning Bolt']));
  });
});

describe('a life total that becomes a number (C3-19)', () => {
  const L = ['Forest', 'Forest', 'Forest', 'Island', 'Island', 'Island', 'Mountain', 'Mountain', 'Mountain', 'Plains', 'Plains', 'Plains', 'Swamp', 'Swamp', 'Swamp'];
  it('Biorhythm with no creature: the computer does not cast it', () => {
    const s = scenario(['Hill Giant', 'Grizzly Bears', 'Forest', 'Island', 'Mountain', 'Swamp'], { defs: [BIORHYTHM], p1: { hand: ['Biorhythm'], battlefield: L }, p2: { battlefield: ['Hill Giant', 'Grizzly Bears'] } });
    expect(explainPriority(viewFor(s, 'p1'), 'x').filter((p) => /Biorhythm/.test(p.label))).toEqual([]);
    const v = viewFor(s, 'p1');
    expect(chooseAction(v, v.pending!, 'x').type).toBe('pass');
  });
  it('Biorhythm with three creatures against one: the computer casts it', () => {
    const s = scenario(['Hill Giant', 'Grizzly Bears', 'Forest', 'Island', 'Mountain', 'Swamp'], { defs: [BIORHYTHM], p1: { hand: ['Biorhythm'], battlefield: [...L, 'Grizzly Bears', 'Grizzly Bears', 'Hill Giant'] }, p2: { battlefield: ['Hill Giant'] } });
    expect(explainPriority(viewFor(s, 'p1'), 'x').some((p) => /Biorhythm/.test(p.label) && p.score > 0)).toBe(true);
  });
});

describe('X for "target creature with power X" (C3-22)', () => {
  it('Ent-Draught Basin: the computer announces an X with a target', () => {
    let s = scenario(['Plains', 'Grizzly Bears', 'Hill Giant'], { defs: [BASIN], p1: { battlefield: [...Array(6).fill('Plains'), 'Ent-Draught Basin', 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] } });
    s = act(s, legalActions(s, 'p1').find((x) => x.kind === 'activate' && s.objects[x.object!]?.defId === 'Ent-Draught Basin')!.action);
    expect(s.pending?.kind).toBe('chooseNumber');
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, 'x');
    expect(applyAction(s, a).error).toBeUndefined();
    expect((a as any).answer.n).toBe(2);
  });
});

describe('Ad Nauseam (C4-13)', () => {
  it('the computer at 26 life does not repeat into a second Emrakul and die', () => {
    let s = scenario(['Ad Nauseam', 'Swamp', 'Emrakul, the Aeons Torn'], { p1: { hand: ['Ad Nauseam'], battlefield: Array(5).fill('Swamp') } });
    for (const id of s.zones.library.p1!) delete s.objects[id];
    s.zones.library.p1 = [];
    for (let i = 0; i < 8; i++) put(s, 'p1', 'library', 'Emrakul, the Aeons Torn');
    s.players[0]!.life = 26;
    for (let n = 0; n < 600 && !s.result && s.turn.number < 4 && s.pending; n++) { const v = viewFor(s, s.pending.player); s = applyAction(s, chooseAction(v, v.pending!, 'k' + n)).state; }
    expect(s.result).toBeNull();
  }, 120000);
});

describe('Lost Legacy (C4-25)', () => {
  it('is aimed at the opponent', () => {
    let s = scenario(['Swamp', 'Lost Legacy', 'Lightning Bolt', 'Grizzly Bears'], { p1: { hand: ['Lost Legacy'], battlefield: Array(4).fill('Swamp') }, p2: { hand: ['Lightning Bolt', 'Lightning Bolt'], library: ['Grizzly Bears'] } });
    s = computerTurn(s);
    expect(texts(s).some((t) => /casts Lost Legacy targeting Bob/.test(t))).toBe(true);
  });
});

describe('ward (C4-37, C4-38)', () => {
  it('Lightning Bolt at Sedgemoor Witch at 3 life: the computer does not pay its last life', () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], { defs: [WITCH], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Sedgemoor Witch'] } });
    s.players[0]!.life = 3;
    s = computerTurn(s);
    expect(s.result).toBeNull();
    expect(life(s, 'p1')).toBeGreaterThan(0);
  });
  it('Doom Blade at Phyrexian Fleshgorger at 7 life: the computer does not lose the game to the ward', () => {
    let s = scenario(['Doom Blade', 'Phyrexian Fleshgorger', 'Swamp'], { p1: { hand: ['Doom Blade'], battlefield: ['Swamp', 'Swamp'] }, p2: { battlefield: ['Phyrexian Fleshgorger'] } });
    s.players[0]!.life = 7;
    s = computerTurn(s);
    expect(s.result).toBeNull();
  });
  it('Doom Blade at Aboleth Spawn (ward {2}) with two Swamps: the computer keeps its Doom Blade', () => {
    let s = scenario(['Doom Blade', 'Aboleth Spawn', 'Swamp'], { p1: { hand: ['Doom Blade'], battlefield: ['Swamp', 'Swamp'] }, p2: { battlefield: ['Aboleth Spawn'] } });
    s = computerTurn(s);
    expect(zoneNames(s, 'hand', 'p1')).toContain('Doom Blade');
  });
  it('Doom Blade at Aboleth Spawn with four Swamps: the computer casts it and pays the ward', () => {
    let s = scenario(['Doom Blade', 'Aboleth Spawn', 'Swamp'], { p1: { hand: ['Doom Blade'], battlefield: Array(4).fill('Swamp') }, p2: { battlefield: ['Aboleth Spawn'] } });
    s = computerTurn(s);
    expect(battlefieldNames(s, 'p2')).not.toContain('Aboleth Spawn');
  });
});

describe('counted amounts (C5-54)', () => {
  it('Tendrils of Corruption with four Swamps: the computer kills Hill Giant', () => {
    let s = scenario(['Swamp', 'Hill Giant'], { defs: [TENDRILS], p1: { hand: ['Tendrils of Corruption'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Hill Giant'] } });
    for (let i = 0; i < 8 && s.pending && s.pending.player === 'p1'; i++) { const v: any = viewFor(s, 'p1'); s = act(s, chooseAction(v, v.pending, 'k' + i)); }
    expect(texts(s)).toContain('Alice casts Tendrils of Corruption targeting Hill Giant.');
  });
});

describe("Brotherhood's End (C5-55)", () => {
  it('no artifact anywhere: the computer picks 3 damage to each creature', () => {
    let s = scenario(['Mountain', 'Grizzly Bears', 'Hill Giant'], { defs: [BROTHERHOODS_END], p1: { hand: ["Brotherhood's End"], battlefield: ['Mountain', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Grizzly Bears', 'Hill Giant'] } });
    for (let i = 0; i < 30 && s.pending && s.turn.number === 1 && (s.zones.hand.p1!.length > 0 || s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) {
      const d = s.pending; const v: any = viewFor(s, d.player);
      s = act(s, d.player === 'p1' ? chooseAction(v, v.pending, 'k' + i) : { type: 'pass', player: 'p2' });
    }
    expect(texts(s).some((t) => t.startsWith("Alice casts Brotherhood's End"))).toBe(true);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2')).toHaveLength(0);
  });
});

describe('further cases of the fixes above', () => {
  const SHATTERSTORM = card({ name: 'Shatterstorm', mana_cost: '{2}{R}{R}', cmc: 4, type_line: 'Sorcery', colors: ['R'], oracle_text: "Destroy all artifacts. They can't be regenerated." } as never);
  it('Shatterstorm against two artifact creatures: the computer still casts a sweep of non-creatures', () => {
    const s = scenario(['Mountain', 'Ornithopter'], { defs: [SHATTERSTORM], p1: { hand: ['Shatterstorm'], battlefield: Array(5).fill('Mountain') }, p2: { battlefield: ['Ornithopter', 'Ornithopter', 'Ornithopter'] } });
    expect(explainPriority(viewFor(s, 'p1'), 'x').some((p) => /Shatterstorm/.test(p.label) && p.score > 0)).toBe(true);
  });
  it("Pharagax Giant at 4 life with no creature: the computer pays tribute rather than take 5", () => {
    let s = scenario(['Mountain', 'Pharagax Giant'], { p1: { hand: ['Pharagax Giant'], battlefield: Array(5).fill('Mountain') } });
    s.players[1]!.life = 4;
    s = resolveBob(castAuto(s, 'Pharagax Giant'));
    expect(s.result).toBeNull();
    expect(life(s, 'p2')).toBe(4);
  });
  it('Shrike Harpy: the computer lets its Llanowar Elves go rather than pay two counters', () => {
    let s = scenario(['Swamp', 'Shrike Harpy', 'Serra Angel', 'Llanowar Elves'], { p1: { hand: ['Shrike Harpy'], battlefield: Array(5).fill('Swamp') }, p2: { battlefield: ['Serra Angel', 'Llanowar Elves'] } });
    s = resolveBob(castAuto(s, 'Shrike Harpy'));
    expect(counters(s, 'Shrike Harpy')).toBe(0);
    expect(battlefieldNames(s, 'p2')).toContain('Serra Angel');
  });
  it("an opponent's Tendrils of Corruption: the computer counts the caster's Swamps", () => {
    let s = scenario(['Swamp', 'Serra Angel', 'Forest'], { defs: [TENDRILS], p1: { hand: ['Tendrils of Corruption'], battlefield: Array(6).fill('Swamp') }, p2: { battlefield: ['Serra Angel', 'Forest'] } });
    const angel = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Serra Angel')!;
    s = castAuto(s, 'Tendrils of Corruption', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: angel }] } as any] });
    for (let n = 0; n < 5 && s.pending?.player === 'p1'; n++) s = act(s, { type: 'pass', player: 'p1' });
    const v = viewFor(s, 'p2');
    const ctx = makeCtx(v, v.pending!, 'k');
    expect(withCounts((you) => (of) => countOf(you === undefined ? ctx : { ...ctx, me: you as PlayerId }, of), () => incomingDamage(ctx, angel))).toBe(6);
  });
});

describe("Lich's Mastery (CI07-2)", () => {
  it('the computer pays its life loss with Swamps, never with the Mastery', () => {
    let s = scenario(['Swamp', "Lich's Mastery", 'Lightning Bolt', 'Mountain'], {
      p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] },
      p2: { hand: ["Lich's Mastery", 'Swamp'], battlefield: ["Lich's Mastery", ...Array(6).fill('Swamp')] },
    });
    s.players[1]!.life = 6;
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as any] });
    for (let n = 0; n < 40 && !s.result && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); n++) {
      const d: any = s.pending;
      if (d.kind !== 'priority' && (d.decidedBy ?? d.player) === 'p2') s = bot(s, 'p2');
      else s = act(s, { type: 'pass', player: d.player });
    }
    expect(s.result).toBeNull();
    expect(battlefieldNames(s, 'p2')).toContain("Lich's Mastery");
    expect(zoneNames(s, 'hand', 'p2')).toContain("Lich's Mastery");
  });
});
