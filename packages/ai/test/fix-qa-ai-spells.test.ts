/**
 * The computer's spell, ability and choice decisions:
 *  - an enter trigger that draws is not cast into when the draws would empty the library (CR 121.4, 704.5b);
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { mpScenario } from '../../engine/test/m12/rules/helpers';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
function bot(s: S): S {
  for (let i = 0; i < 60 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
/** Alice casts, paying automatically, and answers her other decisions with `answers` (by kind). */
function cast(s: S, name: string, answers: Record<string, (s: S) => unknown> = {}): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
    const k = s.pending.kind;
    s = ans(s, answers[k] ? answers[k]!(s) : { kind: 'payCost', auto: true });
  }
  return s;
}

const handOf = (s: GameState, p: string): string[] => s.zones.hand[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);
/** Leave `n` cards in a player's library. */
function library(s: S, p: 'p1' | 'p2', n: number): S {
  const lib = s.zones.library[p]!;
  for (const id of lib.slice(n)) delete s.objects[id];
  s.zones.library[p] = lib.slice(0, n);
  return s;
}
const evokedFury = (s: GameState): number => logs(s).filter((t) => /casts Fury with evoke/.test(t)).length;
/** Bob's Pacifism, from his hand, enchanting Alice's creature `name`. */
function pacify(s: S, name: string): S {
  const aura = find(s, 'Pacifism', 'hand', 'p2');
  s.zones.hand.p2 = s.zones.hand.p2!.filter((id) => id !== aura);
  s.zones.battlefield.push(aura);
  s.objects[aura] = { ...s.objects[aura]!, zone: 'battlefield', attachedTo: find(s, name, 'battlefield', 'p1') };
  return s;
}
const casts = (s: GameState, name: string): number => logs(s).filter((t) => new RegExp(`Bob casts ${name}\\b`).test(t)).length;

describe('fix-qa-ai-spells', () => {
  it('Mulldrifter: with three cards left in its library the computer neither evokes nor casts it', () => {
    let s = sc({ p2: { hand: ['Mulldrifter'], battlefield: lands(3) } });
    s = library(s, 'p2', 4);
    s = run(s, 2);
    expect(casts(s, 'Mulldrifter')).toBe(0);
    expect(s.result).toBeFalsy();
  });
  it('Mulldrifter: with five lands and three cards left the computer does not hard cast it either', () => {
    let s = sc({ p2: { hand: ['Mulldrifter'], battlefield: lands(5) } });
    s = library(s, 'p2', 4);
    s = run(s, 2);
    expect(casts(s, 'Mulldrifter')).toBe(0);
  });
});

describe('fix-qa-ai-spells: X paid in life', () => {
  it('Toxic Deluge: with no creature of the opponent the computer does not cast it', () => {
    let s = sc({ p1: { battlefield: ['Mountain'] }, p2: { hand: ['Toxic Deluge'], battlefield: [...lands(4, 'Swamp'), 'Viscera Seer'] } });
    s = run(s, 2);
    expect(casts(s, 'Toxic Deluge')).toBe(0);
  });
  it('Toxic Deluge: at 1 life the computer does not cast it (no X above 0 can be paid)', () => {
    let s = sc({ p1: { battlefield: ['Craw Wurm', 'Craw Wurm', 'Forest'] }, p2: { hand: ['Toxic Deluge'], battlefield: lands(4, 'Swamp') } });
    s.players[1]!.life = 1;
    s = run(s, 2, (x) => x.turn.number === 2 && x.turn.step === 'beginCombat');
    expect(casts(s, 'Toxic Deluge')).toBe(0);
  });
  it('Toxic Deluge: against two Craw Wurms the computer still casts it with X = 4', () => {
    let s = sc({ p1: { battlefield: ['Craw Wurm', 'Craw Wurm', 'Forest'] }, p2: { hand: ['Toxic Deluge'], battlefield: lands(4, 'Swamp') } });
    s = run(s, 2);
    expect(zone(s, 'Craw Wurm')).toBe('graveyard');
    expect(lifeOf(s, "p2")).toBe(16);
  });
});

describe('fix-qa-ai-spells: enter triggers with no target', () => {
  it('Journey to Nowhere: with no creature on the battlefield the computer keeps it', () => {
    let s = sc({ p1: { battlefield: ['Forest'] }, p2: { hand: ['Journey to Nowhere'], battlefield: lands(2, 'Plains') } });
    s = run(s, 2);
    expect(casts(s, 'Journey to Nowhere')).toBe(0);
  });
  it('Journey to Nowhere: with a Craw Wurm to exile the computer casts it', () => {
    let s = sc({ p1: { battlefield: ['Craw Wurm', 'Forest'] }, p2: { hand: ['Journey to Nowhere'], battlefield: lands(2, 'Plains') } });
    s = run(s, 2);
    expect(zone(s, 'Craw Wurm')).toBe('exile');
  });
});

describe('fix-qa-ai-spells: a creature already pacified', () => {
  it('Fury: the computer does not evoke it on a Llanowar Elves under its own Pacifism', () => {
    let s = sc({ p1: { battlefield: ['Llanowar Elves', 'Forest'] }, p2: { hand: ['Fury', 'Fireball', 'Pacifism'], battlefield: lands(3, 'Mountain') } });
    s = pacify(s, 'Llanowar Elves');
    s = run(s, 2);
    expect(evokedFury(s)).toBe(0);
    expect(zone(s, 'Llanowar Elves')).toBe('battlefield');
  });
  // a Grizzly Bears, not a Llanowar Elves: Pacifism is not put on a mana creature, which still taps for mana (full-games-6-41.test.ts)
  it('Fury: after casting Pacifism on the Grizzly Bears, the computer does not evoke Fury on it the same turn', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', 'Forest'] }, p2: { hand: ['Pacifism', 'Fury', 'Fireball'], battlefield: ['Mountain', 'Mountain', 'Plains'] } });
    s = run(s, 2);
    expect(casts(s, 'Pacifism')).toBe(1);
    expect(evokedFury(s)).toBe(0);
    expect(zone(s, 'Pacifism')).toBe('battlefield');
    expect(zone(s, 'Grizzly Bears')).toBe('battlefield');
  });
  it('Fury: the computer still evokes it on a Llanowar Elves that is not pacified', () => {
    let s = sc({ p1: { battlefield: ['Llanowar Elves', 'Grizzly Bears', 'Forest'] }, p2: { hand: ['Fury', 'Shivan Dragon'], battlefield: lands(3, 'Mountain') } });
    s = run(s, 2);
    expect(evokedFury(s)).toBe(1);
  });
});

describe('fix-qa-ai-spells: instant draws', () => {
  it('Stroke of Genius: the computer does not cast it in its own main phase; it casts it at the end of the opponent turn', () => {
    let s = sc({ p2: { hand: ['Stroke of Genius', 'Counterspell'], battlefield: lands(4).map((name) => ({ name, tapped: true })) } });
    s = run(s, 2, (x) => x.turn.number === 2 && x.turn.step === 'end');
    expect(casts(s, 'Stroke of Genius')).toBe(0);
    s = run(s, 3);
    expect(casts(s, 'Stroke of Genius')).toBe(1);
  });
});

describe('fix-qa-ai-spells: life paid into burn range', () => {
  it('Sign in Blood: at 4 life against an opponent who has cast Lava Spikes and holds a card, the computer does not cast it on itself', () => {
    let s = sc({ p1: { hand: ['Mountain'], graveyard: ['Lava Spike', 'Lava Spike', 'Lava Spike'], battlefield: ['Mountain'] }, p2: { hand: ['Sign in Blood'], battlefield: lands(2, 'Swamp') } });
    s.players[1]!.life = 4;
    s = run(s, 2);
    expect(casts(s, 'Sign in Blood')).toBe(0);
    expect(lifeOf(s, 'p2')).toBe(4);
  });
  it('Sign in Blood: at 4 life against an opponent who has shown no burn, the computer still casts it', () => {
    let s = sc({ p1: { hand: ['Forest'], battlefield: ['Forest'] }, p2: { hand: ['Sign in Blood'], battlefield: lands(2, 'Swamp') } });
    s.players[1]!.life = 4;
    s = run(s, 2);
    expect(casts(s, 'Sign in Blood')).toBe(1);
  });
});

describe('fix-qa-ai-spells: sacrifice and life costs', () => {
  const BOLT_AT = (name: string) => ({ chooseTargets: (x: S) => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(x, name, 'battlefield', 'p2') }] }) });
  it('Mogg Fanatic: when a Lightning Bolt targets it, the computer sacrifices it for its damage', () => {
    let s = sc({ p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Mogg Fanatic', 'Mountain'] } });
    s = cast(s, 'Lightning Bolt', BOLT_AT('Mogg Fanatic'));
    s = pass1(s);
    s = run(s, 1, (x) => zone(x, 'Lightning Bolt') !== 'stack');
    expect(logs(s).some((t) => /Bob sacrifices Mogg Fanatic/.test(t))).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(19);
  });
  it('Mogg Fanatic: with nothing threatening it, the computer keeps it', () => {
    let s = sc({ p1: { battlefield: ['Mountain'] }, p2: { battlefield: ['Mogg Fanatic', 'Mountain'] } });
    s = run(s, 3);
    expect(zone(s, 'Mogg Fanatic')).toBe('battlefield');
  });
  it('Goblin Bombardment: with the opponent at 2 life and two tokens, the computer sacrifices them for the win', () => {
    let s = sc({ p1: { battlefield: ['Forest'] }, p2: { hand: ['Raise the Alarm'], battlefield: ['Goblin Bombardment', 'Plains', 'Plains'] } });
    s.players[0]!.life = 2;
    s = run(s, 2, (x) => !!x.result);
    expect(s.result?.winner ?? (s.result as { winners?: string[] } | undefined)?.winners?.[0]).toBe('p2');
    expect(logs(s).some((t) => /cost of Goblin Bombardment/.test(t))).toBe(true);
  });
  it('Goblin Bombardment: a creature chump-blocking a Craw Wurm is sacrificed for 1 damage before combat damage', () => {
    let s = sc({ p1: { battlefield: [{ name: 'Craw Wurm', since: -1 } as never, 'Forest'] }, p2: { battlefield: ['Goblin Bombardment', 'Llanowar Elves', 'Plains'] } });
    s.players[1]!.life = 6;
    // Alice attacks with the Wurm on her turn 1; Bob blocks with the Elves (a chump block) and should then sacrifice them to the Bombardment
    for (let i = 0; i < 400 && !s.result && s.turn.number <= 1; i++) {
      const k = s.pending.kind;
      if (s.pending.player === 'p2') s = bot1(s);
      else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: [{ attacker: find(s, 'Craw Wurm', 'battlefield', 'p1'), defender: 'p2' }] });
      else if (k === 'declareBlockers') s = ans(s, { kind: k, blocks: [] });
      else s = pass1(s);
    }
    expect(logs(s).some((t) => /Llanowar Elves blocks Craw Wurm/.test(t))).toBe(true);
    expect(logs(s).some((t) => /Bob sacrifices Llanowar Elves/.test(t))).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(19);
  });
  it('Necropotence: at 20 life the computer pays life with it', () => {
    let s = sc({ p2: { battlefield: ['Necropotence', ...lands(3, 'Swamp')] } });
    s = run(s, 3);
    expect(logs(s).some((t) => /Bob activates Necropotence/.test(t))).toBe(true);
  });
  it('Seal of Fire: with one on the battlefield the computer still casts a second (each is sacrificed for its use)', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', 'Llanowar Elves', 'Forest'] }, p2: { hand: ['Seal of Fire'], battlefield: ['Seal of Fire', ...lands(2, 'Mountain')] } });
    s = run(s, 2);
    expect(casts(s, 'Seal of Fire')).toBe(1);
  });
  it('Goblin Bombardment: with one on the battlefield the computer does not cast a second', () => {
    let s = sc({ p2: { hand: ['Goblin Bombardment'], battlefield: ['Goblin Bombardment', ...lands(3, 'Mountain')] } });
    s = run(s, 2);
    expect(casts(s, 'Goblin Bombardment')).toBe(0);
  });
});

describe('fix-qa-ai-spells: explore', () => {
  /** Put `name` second from the top of Bob's library (under the card he draws on his turn). */
  function top(s: S, name: string): S {
    const lib = s.zones.library.p2!;
    const id = lib.find((x) => s.defs[s.objects[x]!.defId]?.name === name)!;
    const rest = lib.filter((x) => x !== id);
    s.zones.library.p2 = [rest[0]!, id, ...rest.slice(1)];
    return s;
  }
  it('Merfolk Branchwalker: the computer keeps a Grizzly Bears it can cast on top of its library', () => {
    let s = sc({ p2: { hand: ['Merfolk Branchwalker'], library: ['Grizzly Bears'], battlefield: lands(3, 'Forest') } });
    s = top(s, 'Grizzly Bears');
    s = run(s, 2, (x) => logs(x).some((t) => /reveals Grizzly Bears/.test(t)) && x.zones.stack.length === 0);
    expect(logs(s).some((t) => /reveals Grizzly Bears/.test(t))).toBe(true);
    expect(zone(s, 'Grizzly Bears')).not.toBe('graveyard');
  });
  it('Merfolk Branchwalker: the computer puts a Craw Wurm it cannot cast soon into its graveyard', () => {
    let s = sc({ p2: { hand: ['Merfolk Branchwalker'], library: ['Craw Wurm'], battlefield: lands(3, 'Forest') } });
    s = top(s, 'Craw Wurm');
    s = run(s, 2, (x) => logs(x).some((t) => /reveals Craw Wurm/.test(t)) && x.zones.stack.length === 0);
    expect(zone(s, 'Craw Wurm')).toBe('graveyard');
  });
});

describe('fix-qa-ai-spells: a sacrifice that buys nothing', () => {
  const TALENT = "Scavenger's Talent";
  const level3 = (s: S): S => { s.objects[find(s, TALENT, 'battlefield', 'p2')]!.classLevel = 3; return s; };
  it("Scavenger's Talent: with no creature card in its graveyard, the computer does not sacrifice three permanents", () => {
    let s = sc({ p2: { battlefield: [TALENT, 'Gray Ogre', 'Grizzly Bears', 'Llanowar Elves', 'Swamp'] } });
    s = run(level3(s), 2);
    expect(zone(s, 'Grizzly Bears')).toBe('battlefield');
    expect(zone(s, 'Llanowar Elves')).toBe('battlefield');
  });
  it("Scavenger's Talent: with a Craw Wurm in its graveyard, the computer still sacrifices for it", () => {
    let s = sc({ p2: { graveyard: ['Craw Wurm'], battlefield: [TALENT, 'Grizzly Bears', 'Llanowar Elves', 'Gray Ogre', 'Swamp'] } });
    s = run(level3(s), 2);
    expect(zone(s, 'Craw Wurm')).toBe('battlefield');
  });
});

describe('fix-qa-ai-spells: join forces and "draw up to"', () => {
  it('Minds Aglow: with one land the computer does not cast it (nothing left to pay)', () => {
    let s = sc({ p2: { hand: ['Minds Aglow'], library: Array(15).fill('Grizzly Bears') as string[], battlefield: ['Island'] } });
    s = library(s, 'p2', 15);
    s = run(s, 2, (x) => x.turn.number === 2 && x.turn.step === 'end');
    expect(casts(s, 'Minds Aglow')).toBe(0);
  });
  it('Minds Aglow: with spare mana the computer pays into its own spell and draws', () => {
    let s = sc({ p2: { hand: ['Minds Aglow'], battlefield: lands(4) } });
    s = run(s, 2, (x) => x.turn.number === 2 && x.turn.step === 'end');
    expect(casts(s, 'Minds Aglow')).toBe(1);
    expect(logs(s).some((t) => /Bob doesn't pay/.test(t))).toBe(false);
    expect(handOf(s, 'p2').length).toBeGreaterThan(1);
  });
  it('Truce: at 20 life the computer draws two cards', () => {
    let s = sc({ p1: { hand: ['Truce'], battlefield: lands(3, 'Plains') }, p2: { battlefield: ['Island'] } });
    const before = s.zones.hand.p2!.length;
    s = cast(s, 'Truce');
    s = pass1(s);
    for (let i = 0; i < 60 && zone(s, 'Truce') === 'stack'; i++) {
      const k = s.pending.kind;
      s = s.pending.player === 'p2' ? bot1(s) : k === 'yesNo' ? ans(s, { kind: 'yesNo', yes: false }) : pass1(s);
    }
    expect(s.zones.hand.p2!.length).toBe(before + 2);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
});

describe('fix-qa-ai-spells: gifts and searches for a target player', () => {
  it('Hunted Horror with three opponents: the Centaurs go to the opponent with no creatures, not the one with the biggest attackers', () => {
    const horror = indexCard('Hunted Horror');
    let s = mpScenario({ defs: [horror], cards: ['Swamp', 'Craw Wurm', 'Grizzly Bears'], zones: { p1: { hand: ['Hunted Horror'], battlefield: ['Swamp', 'Swamp'] }, p2: { battlefield: ['Craw Wurm', 'Craw Wurm'] }, p3: { battlefield: ['Plains'] }, p4: { battlefield: ['Grizzly Bears'] } } }) as S;
    s = step(s, { type: 'cast', player: 'p1', card: find(s, 'Hunted Horror', 'hand', 'p1') });
    for (let i = 0; i < 80 && !logs(s).some((t) => /(?:triggered ability on the stack| triggers) targeting/.test(t)); i++) {
      if (s.pending.player === 'p1') { const v = viewFor(s, 'p1'); s = step(s, chooseAction(v, v.pending!, 'seed')); } else s = step(s, { type: 'pass', player: s.pending.player });
    }
    const line = logs(s).find((t) => /(?:triggered ability on the stack| triggers) targeting/.test(t)) ?? '';
    expect(line).toMatch(new RegExp(`targeting ${s.players[2]!.name}`));
  });
  it('Trynn, Champion of Freedom: the computer targets itself with the partner search', () => {
    let s = sc({ p2: { hand: ['Trynn, Champion of Freedom'], library: ['Silvar, Devourer of the Free'], battlefield: lands(4, 'Plains') } });
    const lib = s.zones.library.p2!;
    s.zones.library.p2 = [...lib.slice(1, 6), lib[0]!, ...lib.slice(6)]; // Silvar deeper than the card Bob draws
    s = run(s, 2, (x) => zone(x, 'Silvar, Devourer of the Free') === 'hand' || logs(x).some((t) => /searches their library/.test(t)));
    expect(logs(s).some((t) => /Alice searches their library/.test(t))).toBe(false);
    expect(zone(s, 'Silvar, Devourer of the Free')).toBe('hand');
  });
});

describe('fix-qa-ai-spells: piles', () => {
  it('Truth or Tale: choosing for the caster, the computer gives the pile whose best card is worst (the lone Fireball)', () => {
    let s = sc({ p1: { hand: ['Truth or Tale'], library: ['Fireball', 'Counterspell', 'Fireball', 'Island', 'Wind Drake'], battlefield: lands(2) }, p2: { battlefield: ['Island'] } });
    s = cast(s, 'Truth or Tale');
    s = pass1(s);
    for (let i = 0; i < 40 && !logs(s).some((t) => /chooses pile/.test(t)); i++) {
      const d = s.pending as S['pending'] & { options?: string[]; prompt?: string };
      if (d.player === 'p2') s = bot1(s);
      else if (d.kind === 'chooseObjects' && /pile/i.test(d.prompt ?? '')) s = ans(s, { kind: 'chooseObjects', ids: [s.zones.library.p1![0]!] });
      else if (d.kind === 'chooseObjects') s = ans(s, { kind: 'chooseObjects', ids: [(d.options as unknown as string[])[0]!] });
      else s = pass1(s);
    }
    expect(logs(s).find((t) => /Bob chooses pile/.test(t))).toMatch(/Bob chooses pile 1/);
  });
});

describe('fix-qa-ai-spells: Curses', () => {
  it('Curse of the Pierced Heart: the computer casts it on its opponent', () => {
    let s = sc({ p2: { hand: ['Curse of the Pierced Heart'], battlefield: lands(2, 'Mountain') } });
    s = run(s, 2);
    expect(logs(s).some((t) => /Bob casts Curse of the Pierced Heart targeting Alice/.test(t))).toBe(true);
  });
});

describe('fix-qa-ai-spells: Crown of Doom', () => {
  it('Crown of Doom: the computer hands it on to its opponent in its own turn', () => {
    let s = sc({ p2: { battlefield: ['Crown of Doom', ...lands(2, 'Mountain')] } });
    s = run(s, 2);
    const crown = find(s, 'Crown of Doom', 'battlefield');
    expect(viewFor(s, 'p1').objects[crown]?.controller ?? s.objects[crown]!.controller).toBe('p1');
  });
});
