/**
 * Choices of the bot that help its opponent:
 *  - a color choice made to hurt (protection, "return all permanents of the color of your choice", "discards all cards of that color"): an opponent's
 *    color, not the bot's own (CR 105.1, 702.16);
 *  - word and object votes in a two-player game: the word or permanent whose result is best for the bot (CR 701.38a-b);
 *  - a pile chosen for an opponent's spell: the worse pile for that opponent (CR 608.2d);
 *  - a creature whose "enters" trigger could only hit the bot's own creatures (protection from the source's color, CR 702.16b): not cast;
 *  - "exchange life totals with target player" only when the bot has less life (CR 701.12);
 *  - an extra turn promised as a gift (CR 702.174a) only when it saves the bot from a lethal attack;
 *  - an ability made free by its own cost reduction (CR 601.2f, 602.2b) is not activated again and again; monstrosity is not activated on a creature
 *    that is already monstrous (CR 701.37a).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, battlefieldNames, castAuto, scenario, zoneNames } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const CACHE = new Map<string, CardDef>();
const card = (name: string): CardDef => {
  let d = CACHE.get(name);
  if (!d) {
    const line = LINES.find((l) => l.includes(`"name":${JSON.stringify(name)}`) && (JSON.parse(l) as { name: string }).name === name);
    if (!line) throw new Error(`not in the index: ${name}`);
    d = compileCard(JSON.parse(line) as OracleCard);
    CACHE.set(name, d);
  }
  return d;
};
const BASICS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];
/** A two-player scenario: basics from the fixtures, every other card compiled from the index. */
function game(opts: { p1?: Record<string, string[]>; p2?: Record<string, string[]> }): GameState {
  const names = [...new Set([...Object.values(opts.p1 ?? {}), ...Object.values(opts.p2 ?? {})].flat())].filter((n) => !BASICS.includes(n));
  return scenario(BASICS, { defs: names.map(card), ...opts } as Parameters<typeof scenario>[1]);
}

const bot = (s: GameState, n: number) => { const v = viewFor(s, s.pending!.player); return chooseAction(v, v.pending!, 'sense2-' + n); };
const step = (s: GameState, a: Parameters<typeof applyAction>[1]): GameState => { const r = applyAction(s, a); if (r.error) throw new Error(r.error.message); return r.state; };

/** p1 is the bot; p2 only passes (and never attacks) until turn `upTo` begins. */
function computerTurns(s: GameState, upTo = 2): GameState {
  for (let n = 0; n < 400 && !s.result && s.pending && s.turn.number < upTo; n++) {
    const d = s.pending;
    const a = d.player === 'p1' ? bot(s, n)
      : d.kind === 'declareAttackers' ? { type: 'answer' as const, player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers' as const, attacks: [] } }
      : d.kind === 'priority' ? { type: 'pass' as const, player: d.player } : bot(s, n);
    s = step(s, a);
  }
  return s;
}

/** Resolves the stack: p2 (the bot) answers its own decisions; p1 answers votes and piles with `p1` and passes otherwise. */
type P1 = (d: NonNullable<GameState['pending']>, s: GameState) => unknown;
function resolveAgainstBot(s: GameState, p1: P1): GameState {
  for (let n = 0; n < 60 && !s.result && s.zones.stack.length > 0; n++) {
    const d = s.pending!;
    if (d.player === 'p2') { s = step(s, bot(s, n)); continue; }
    const answer = p1(d, s);
    s = answer === undefined ? act(s, { type: 'pass', player: 'p1' }) : act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer } as never);
  }
  return s;
}
const said = (s: GameState, text: string): boolean => s.log.some((l) => l.text === text);

describe('the color of the bot\'s choice (CR 105.1, 702.16)', () => {
  it('Wash Out: the opponent\'s color (two Serra Angels), not green (its own Llanowar Elves)', () => {
    let s = game({ p1: { hand: ['Wash Out'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Forest', 'Llanowar Elves'] }, p2: { battlefield: ['Serra Angel', 'Serra Angel'] } });
    s = computerTurns(s);
    expect(said(s, 'Alice chooses green (Wash Out).')).toBe(false);
    expect(battlefieldNames(s, 'p1')).toContain('Llanowar Elves');
  });

  it('Voice of All: protection from red against a Hill Giant, not from white', () => {
    let s = game({ p1: { hand: ['Voice of All'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Hill Giant'] } });
    s = computerTurns(s);
    expect(said(s, 'Voice of All enters with red chosen.')).toBe(true);
  });

  it('Persecute: the color of the opponent\'s lands (red), not black', () => {
    let s = game({ p1: { hand: ['Persecute'], battlefield: Array(4).fill('Swamp') }, p2: { hand: ['Hill Giant', 'Lightning Bolt'], battlefield: ['Mountain', 'Mountain'] } });
    s = computerTurns(s);
    expect(zoneNames(s, 'hand', 'p2')).toEqual([]);
  });

  it('Teferi\'s Moat: red against two Hill Giants', () => {
    let s = game({ p1: { hand: ["Teferi's Moat"], battlefield: ['Plains', 'Plains', 'Island', 'Island', 'Island'] }, p2: { battlefield: ['Hill Giant', 'Hill Giant'] } });
    s = computerTurns(s);
    expect(said(s, "Teferi's Moat enters with red chosen.")).toBe(true);
  });

  it('a color for mana is still the bot\'s own (Birds of Paradise in a green deck)', () => {
    let s = game({ p1: { hand: ['Grizzly Bears'], battlefield: ['Birds of Paradise', 'Forest'] }, p2: { battlefield: ['Hill Giant'] } });
    s = computerTurns(s);
    expect(battlefieldNames(s, 'p1')).toContain('Grizzly Bears');
  });
});

describe('votes in a two-player game (CR 701.38a-b)', () => {
  const words = (word: string): P1 => (d) => (d.kind === 'chooseOption' ? { kind: 'chooseOption', ids: [word] } : undefined);
  const objects = (name: string): P1 => (d, s) => (d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: d.options.filter((o) => s.objects[o]!.defId === name).slice(0, 1) } : undefined);

  it('Capital Punishment: with an empty hand the bot votes taxes and keeps Serra Angel', () => {
    let s = game({ p1: { hand: ['Capital Punishment'], battlefield: Array(6).fill('Swamp') }, p2: { battlefield: ['Serra Angel'] } });
    s = resolveAgainstBot(castAuto(s, 'Capital Punishment'), words('taxes'));
    expect(battlefieldNames(s, 'p2')).toContain('Serra Angel');
  });

  it('Tyrant\'s Choice at 20 life: the bot votes torture (4 life) and keeps Serra Angel', () => {
    let s = game({ p1: { hand: ["Tyrant's Choice"], battlefield: Array(4).fill('Swamp') }, p2: { battlefield: ['Serra Angel'] } });
    s = resolveAgainstBot(castAuto(s, "Tyrant's Choice"), words('death'));
    expect(said(s, 'Bob votes for torture.')).toBe(true);
    expect(battlefieldNames(s, 'p2')).toContain('Serra Angel');
  });

  it('Council\'s Judgment by the human: the bot votes for its Grizzly Bears too, and keeps Serra Angel', () => {
    let s = game({ p1: { hand: ["Council's Judgment"], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Serra Angel', 'Grizzly Bears'] } });
    s = resolveAgainstBot(castAuto(s, "Council's Judgment"), objects('Grizzly Bears'));
    expect(battlefieldNames(s, 'p2')).toContain('Serra Angel');
  });

  it('Council\'s Judgment by the bot: its vote goes to the opponent\'s best permanent', () => {
    let s = game({ p1: { hand: ["Council's Judgment"], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Serra Angel', 'Grizzly Bears'] } });
    s = computerTurns(s);
    expect(said(s, 'Alice votes for Grizzly Bears.')).toBe(false);
    expect(battlefieldNames(s, 'p2')).not.toContain('Serra Angel');
  });
});

describe('a vote that helps the card voted for (CR 701.38a)', () => {
  it('Custodi Squire by the bot: its vote returns its best card, Serra Angel', () => {
    let s = game({ p1: { hand: ['Custodi Squire'], battlefield: Array(5).fill('Plains'), graveyard: ['Serra Angel', 'Grizzly Bears'] } });
    s = computerTurns(s);
    expect(said(s, 'Alice votes for Serra Angel.')).toBe(true);
  });
});

describe('a pile chosen for an opponent\'s spell (CR 608.2d)', () => {
  const angels: P1 = (d, s) => (d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: d.options.filter((o) => s.objects[o]!.defId === 'Serra Angel') } : undefined);

  it('Intrude on the Mind: the bot gives the human the three lesser cards, not both Serra Angels', () => {
    let s = game({ p1: { hand: ['Intrude on the Mind'], battlefield: Array(5).fill('Island'), library: ['Serra Angel', 'Serra Angel', 'Grizzly Bears', 'Island', 'Island'] } });
    s = resolveAgainstBot(castAuto(s, 'Intrude on the Mind'), angels);
    expect(zoneNames(s, 'hand', 'p1')).not.toContain('Serra Angel');
  });

  it('Death or Glory: the bot exiles the Serra Angels, not the Grizzly Bears', () => {
    let s = game({ p1: { hand: ['Death or Glory'], battlefield: Array(5).fill('Plains'), graveyard: ['Serra Angel', 'Serra Angel', 'Grizzly Bears'] } });
    s = resolveAgainstBot(castAuto(s, 'Death or Glory'), angels);
    expect(said(s, 'Grizzly Bears is put into exile.')).toBe(false);
    expect(battlefieldNames(s, 'p1')).not.toContain('Serra Angel');
  });
});

describe('an "enters" trigger with no opposing target (CR 702.16b, 603.3d)', () => {
  it('Flametongue Kavu is not cast when the only opposing creature has protection from red', () => {
    let s = game({ p1: { hand: ['Flametongue Kavu'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Serra Angel'] }, p2: { battlefield: ["Galina's Knight"] } });
    s = computerTurns(s);
    expect(said(s, 'Flametongue Kavu deals 4 damage to Flametongue Kavu.')).toBe(false);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  });

  it('Flametongue Kavu is still cast against a creature it can hit', () => {
    let s = game({ p1: { hand: ['Flametongue Kavu'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Hill Giant'] } });
    s = computerTurns(s);
    expect(battlefieldNames(s, 'p1')).toContain('Flametongue Kavu');
    expect(battlefieldNames(s, 'p2')).not.toContain('Hill Giant');
  });
});

describe('exchange of life totals (CR 701.12)', () => {
  it('Psychic Transfer is not cast at 20 life against 16', () => {
    let s = game({ p1: { hand: ['Psychic Transfer'], battlefield: Array(5).fill('Island') } });
    s.players[1]!.life = 16;
    s = computerTurns(s, 2);
    expect(s.players[0]!.life).toBe(20);
  });

  it('Psychic Transfer is cast at 16 life against 20', () => {
    let s = game({ p1: { hand: ['Psychic Transfer'], battlefield: Array(5).fill('Island') } });
    s.players[0]!.life = 16;
    s = computerTurns(s, 2);
    expect(s.players[0]!.life).toBe(20);
  });
});

describe('a gift (CR 702.174a)', () => {
  it('Perch Protection: no extra turn is promised to an opponent who is not attacking', () => {
    let s = game({ p1: { hand: ['Perch Protection'], battlefield: Array(6).fill('Plains') }, p2: { battlefield: ['Hill Giant'] } });
    s = computerTurns(s, 3);
    expect(said(s, 'Bob will take an extra turn after this one.')).toBe(false);
  });
});

/** The bot (p2) answers everything of its own; p1 only passes. The most activations of one ability in one turn, and the last state. */
function run(s0: GameState, steps = 900): { activations: number; s: GameState } {
  let s = s0;
  const perTurn = new Map<string, number>();
  for (let i = 0; i < steps && !s.result && s.pending; i++) {
    const p = s.pending;
    const a = p.kind === 'priority' && p.player !== 'p2' ? { type: 'pass' as const, player: p.player } : bot(s, i);
    if (a.type === 'activate') { const k = `${s.turn.number}|${a.source}|${a.ability}`; perTurn.set(k, (perTurn.get(k) ?? 0) + 1); }
    s = step(s, a);
  }
  return { activations: Math.max(0, ...perTurn.values()), s };
}

describe('activations that change nothing', () => {
  it('Mobilized District made free by four legendary creatures: at most once a turn (CR 601.2f, 602.2b)', () => {
    const s0 = game({ p1: { battlefield: ['Island', 'Island'] }, p2: { battlefield: ['Mobilized District', 'Isamaru, Hound of Konda', 'Akroma, Angel of Wrath', "Kroxa, Titan of Death's Hunger", 'Mikaeus, the Lunarch', 'Island'] } });
    const { activations, s } = run(s0, 1500);
    expect(activations).toBeLessThanOrEqual(1);
    expect(s.result !== null || s.turn.number > 4).toBe(true); // the game goes on (or Bob's legends win it)
  });

  it('Giggling Skitterspike: monstrosity is not activated again once it is monstrous (CR 701.37a)', () => {
    const s0 = game({ p1: { battlefield: ['Forest', 'Forest'] }, p2: { battlefield: ['Giggling Skitterspike', ...Array(12).fill('Forest')] } });
    const { s } = run(s0, 600);
    expect(s.log.filter((l) => l.text === 'Giggling Skitterspike is already monstrous.')).toHaveLength(0);
    expect(s.log.some((l) => l.text === 'Giggling Skitterspike: monstrosity.')).toBe(true);
  });
});

describe('a pile of the bot\'s own cards (CR 608.2d)', () => {
  it('Do or Die aimed at the bot: it lets its two Grizzly Bears go and keeps Serra Angel', () => {
    let s = game({ p1: { hand: ['Do or Die'], battlefield: ['Swamp', 'Swamp'] }, p2: { battlefield: ['Serra Angel', 'Grizzly Bears', 'Grizzly Bears'] } });
    const angel: P1 = (d, st) => (d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: d.options.filter((o) => st.objects[o]!.defId === 'Serra Angel') } : undefined);
    s = resolveAgainstBot(castAuto(s, 'Do or Die', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never] }), angel);
    expect(battlefieldNames(s, 'p2')).toContain('Serra Angel');
    expect(battlefieldNames(s, 'p2')).not.toContain('Grizzly Bears');
  });
});

describe('control given away (CR 108.4, 701.12b)', () => {
  it('Sky Swallower is not cast with lands and Serra Angel to give away', () => {
    let s = game({ p1: { hand: ['Sky Swallower'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Mountain', 'Mountain', 'Mountain', 'Serra Angel'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = computerTurns(s);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
    expect(battlefieldNames(s, 'p1')).toContain('Island');
  });

  it('Spawnbroker: Serra Angel is not traded for Llanowar Elves', () => {
    let s = game({ p1: { hand: ['Spawnbroker'], battlefield: ['Island', 'Island', 'Island', 'Serra Angel'] }, p2: { battlefield: ['Llanowar Elves'] } });
    s = computerTurns(s);
    expect(battlefieldNames(s, 'p1')).toContain('Serra Angel');
  });

  it('Spawnbroker: its own 1/1 body is traded for a better creature it may take', () => {
    let s = game({ p1: { hand: ['Spawnbroker'], battlefield: ['Island', 'Island', 'Island'] }, p2: { battlefield: ['Birds of Paradise'] } });
    s = computerTurns(s);
    expect(battlefieldNames(s, 'p1').filter((n) => n !== 'Island')).toEqual(['Birds of Paradise']);
  });
});
