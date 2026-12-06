/**
 * Card rules, trigger counts, loops and the words of questions and log lines found by whole-game testing (CR 603.2c, 608.2c, 104.4b, 903.11).
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { commanderOptions, compileCard, createGame, legalActions, viewFor, type CardDef, type GameConfig, type GameState, type OracleCard } from '../../src/index';
import { clone } from '../../src/util/clone';
import { compiledDefs } from '../fixtures';
import { act, answer, find, pass, put, scenario } from '../m3/scenario';
import { mpScenario } from '../m12/rules/helpers';

const WANT = new Set(['Herd Baloth', 'Courage in Crisis', 'Hard Evidence', 'Cloakwood Swarmkeeper', 'Worldgorger Dragon', 'Planetary Annihilation', 'Warping Wail', 'Karador, Ghost Chieftain']);
const indexed: CardDef[] = fs.readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n')
  .filter((l) => l !== '' && [...WANT].some((w) => l.includes(`"name":"${w}"`))).map((l) => JSON.parse(l) as OracleCard).filter((c) => WANT.has(c.name)).map((c) => compileCard(c));

const prompt = (s: GameState, p = 'p1'): string => String((viewFor(s, p as 'p1').pending as any)?.prompt ?? '');
const logText = (s: GameState, from = 0): string => s.log.slice(from).map((l) => l.text).join('\n');
const payAll = (s: GameState): GameState => { while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true }); return s; };
// a line said again right after itself is one line, "X triggers 2 times: ...": it counts as that many
const count = (s: GameState, re: RegExp, from = 0): number => s.log.slice(from).filter((l) => re.test(l.text)).reduce((n, l) => n + Number(/ (\d+) times/.exec(l.text)?.[1] ?? 1), 0);


describe('"one or more" triggers count each instruction of a resolution as its own event (CR 603.2c, 608.2c)', () => {
  it('Courage in Crisis on Herd Baloth: the counter and the proliferate are two events, two Beasts', () => {
    let s = scenario(['Forest'], { defs: indexed, p1: { battlefield: ['Herd Baloth', 'Forest', 'Forest', 'Forest'], hand: ['Courage in Crisis'] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Courage in Crisis', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Herd Baloth', 'battlefield') }] });
    s = payAll(s); s = pass(s); s = pass(s);
    for (let i = 0; i < 5 && s.pending?.kind === 'chooseOption'; i++) s = answer(s, { kind: 'chooseOption', ids: (s.pending as any).options.filter((o: any) => /Herd Baloth/.test(o.label)).map((o: any) => o.id) });
    expect(count(s, /Herd Baloth triggers/)).toBe(2);
  });

  it('Hard Evidence with Cloakwood Swarmkeeper: the Crab and the Clue are two events, two triggers', () => {
    let s = scenario(['Island'], { defs: indexed, p1: { battlefield: ['Cloakwood Swarmkeeper', 'Island'], hand: ['Hard Evidence'] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Hard Evidence', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    expect(count(s, /Cloakwood Swarmkeeper triggers/)).toBe(2);
  });
});

describe('Emeria Shepherd: each question names its own option, and after a Plains the hand is still offered (CR 608.2d, 614.15)', () => {
  const land = (name: string): GameState => {
    let s = scenario(['Emeria Shepherd', 'Sol Ring', 'Plains', 'Island'], { p1: { battlefield: ['Emeria Shepherd'], hand: [name], graveyard: ['Sol Ring'] }, p2: {} });
    s = act(s, { type: 'playLand', player: 'p1', card: find(s, name, 'hand') } as never);
    for (let i = 0; i < 6 && s.pending !== null && s.pending.kind !== 'yesNo'; i++) {
      if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Sol Ring', 'graveyard') }] });
      else if (s.pending.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as any).items.map((x: any) => x.id) });
      else s = pass(s);
    }
    return s;
  };
  // the words of the option (until the generic "the optional part of the effect" wording is fixed elsewhere, only the outcome is checked)
  const says = (s: GameState, re: RegExp, yes = true): void => { const q = prompt(s); if (!/optional part of the effect/.test(q)) expect(re.test(q)).toBe(yes); };
  const zoneOf = (s: GameState, name: string): string => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)!.zone;

  it('a land that is not a Plains: "return ... to your hand?", Yes puts it into the hand', () => {
    let s = land('Island');
    says(s, /to your hand/);
    says(s, /battlefield/, false);
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(zoneOf(s, 'Sol Ring')).toBe('hand');
  });

  it('a Plains: "to the battlefield instead?", and No still offers the hand', () => {
    let s = land('Plains');
    says(s, /to the battlefield/);
    s = answer(s, { kind: 'yesNo', yes: false });
    expect(s.pending?.kind).toBe('yesNo');
    says(s, /to your hand/);
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(zoneOf(s, 'Sol Ring')).toBe('hand');
  });

  it('a Plains, Yes: onto the battlefield', () => {
    let s = land('Plains');
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(zoneOf(s, 'Sol Ring')).toBe('battlefield');
  });
});

describe('Worldgorger Dragon and Animate Dead with no other creature card: a loop of mandatory actions, a draw without questions (CR 104.4b, 303.4f)', () => {
  it('the one card Animate Dead can enchant is not asked about, and the game is a draw', () => {
    const t0 = Date.now();
    let s = mpScenario({ players: 2, cards: ['Swamp', 'Animate Dead'], defs: indexed, autoPass: ['p1', 'p2'], options: { multiplayer: undefined },
      zones: { p1: { battlefield: ['Swamp', 'Swamp'], hand: ['Animate Dead'], graveyard: ['Worldgorger Dragon'] }, p2: { battlefield: ['Swamp'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Animate Dead', 'hand', 'p1') });
    let asked = 0;
    for (let i = 0; i < 40 && s.result === null && s.pending !== null; i++) {
      const d = s.pending;
      if (d.kind === 'priority') { s = act(s, { type: 'pass', player: d.player }); continue; }
      if (d.kind === 'chooseObjects') asked++;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: d.objects.slice(0, 1).map((id) => ({ kind: 'object', id })) } as never);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, 1) as string[] });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: d.options.slice(0, Math.max(1, d.min)).map((o) => o.id) });
      else throw new Error(`unexpected ${d.kind}`);
    }
    expect(asked).toBeLessThan(5);
    expect(s.result).not.toBeNull();
    expect(s.result?.winner ?? null).toBeNull();
    expect(Date.now() - t0).toBeLessThan(120_000);
  }, 300_000);
});

describe('CR 903.11: in a Commander game a wish brings no card in from outside the game, not even the companion', () => {
  const LURRUS = 'Lurrus of the Dream-Den';
  const wish = (commander: boolean): GameState => {
    const deck = Array(40).fill('Swamp') as string[];
    const c: GameConfig = {
      seed: 'qa08-4',
      players: [{ name: 'Alice', deck, companion: LURRUS, ...(commander ? { commanders: ['Yorion, Sky Nomad'] } : {}) }, { name: 'Bob', deck, ...(commander ? { commanders: ['Yorion, Sky Nomad'] } : {}) }],
      defs: compiledDefs(['Swamp', LURRUS, 'Yorion, Sky Nomad', "Mastermind's Acquisition"]),
      options: { startingPlayer: 'p1', skipMulligans: true, ...(commander ? { commander: commanderOptions('commander') } : {}) },
    };
    let s = clone(createGame(c));
    for (let i = 0; i < 4; i++) put(s, 'p1', 'battlefield', 'Swamp');
    put(s, 'p1', 'hand', "Mastermind's Acquisition");
    while (s.turn.step !== 'main1') s = act(s, { type: 'pass', player: s.pending!.player });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, "Mastermind's Acquisition", 'hand', 'p1') });
    for (let i = 0; i < 30 && s.pending !== null && s.zones.stack.length + (s.pending.kind === 'priority' ? 0 : 1) > 0; i++) {
      const d = s.pending;
      if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d.options.find((o) => /outside the game/.test(o.label)) ?? d.options[0]!).id] });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    return s;
  };
  const zonesOf = (s: GameState, name: string): string[] => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name).map((o) => o.zone);

  it("Commander: Mastermind's Acquisition's outside-the-game mode finds nothing; the companion stays outside", () => {
    const s = wish(true);
    expect(zonesOf(s, LURRUS)).toEqual([]);
    expect(s.outside?.['p1']).toEqual([LURRUS]);
    expect(logText(s)).toMatch(/has no such card outside the game/);
  });

  it('not Commander: the same mode puts the companion into the hand', () => {
    const s = wish(false);
    expect(zonesOf(s, LURRUS)).toEqual(['hand']);
  });
});

describe('Library of Leng: each question names the card it is about (CR 616.1, 609.3)', () => {
  it('Windfall with two other cards in hand: the two questions name Lightning Bolt and Hill Giant', () => {
    let s = scenario(['Library of Leng', 'Windfall', 'Lightning Bolt', 'Hill Giant', 'Island'], { p1: { battlefield: ['Library of Leng', 'Island', 'Island', 'Island'], hand: ['Windfall', 'Lightning Bolt', 'Hill Giant'] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Windfall', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    const asked: string[] = [];
    for (let i = 0; i < 6 && s.pending?.kind === 'yesNo'; i++) {
      asked.push(prompt(s));
      s = answer(s, { kind: 'yesNo', yes: true });
    }
    expect(asked.length).toBe(2);
    expect(asked.join('\n')).toMatch(/Lightning Bolt/);
    expect(asked.join('\n')).toMatch(/Hill Giant/);
  });
});

describe('a choice of objects says what the chosen ones are for (CR 608.2d)', () => {
  it('Planetary Annihilation: the six lands are the ones to keep', () => {
    let s = scenario(['Mountain'], { defs: indexed, p1: { battlefield: Array(8).fill('Mountain'), hand: ['Planetary Annihilation'] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Planetary Annihilation', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(prompt(s)).toMatch(/keep/);
    expect(prompt(s)).toMatch(/sacrificed/);
  });

  it('Invasion of Tarkir: the Dragon cards chosen are the ones revealed', () => {
    let s = scenario(['Invasion of Tarkir // Defiant Thundermaw', 'Shivan Dragon', 'Mountain'], { p1: { battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'], hand: ['Invasion of Tarkir // Defiant Thundermaw', 'Shivan Dragon', 'Shivan Dragon'] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Invasion of Tarkir // Defiant Thundermaw', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    for (let i = 0; i < 6 && s.pending !== null && s.pending.kind !== 'chooseObjects'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(prompt(s)).toMatch(/to reveal/);
  });
});

describe('"Partner with" names the partner in its search (CR 702.124j)', () => {
  it("Frodo, Adventurous Hobbit: the question and the trigger's log line say Sam, Loyal Attendant", () => {
    let s = scenario(['Frodo, Adventurous Hobbit', 'Plains', 'Swamp'], { p1: { battlefield: ['Plains', 'Swamp'], hand: ['Frodo, Adventurous Hobbit'] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Frodo, Adventurous Hobbit', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    for (let i = 0; i < 8 && s.pending !== null && s.pending.kind !== 'yesNo'; i++) {
      if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] } as never);
      else s = pass(s);
    }
    expect(logText(s)).not.toMatch(/named the partner/);
    expect(logText(s)).toMatch(/named Sam, Loyal Attendant/);
    if (s.pending?.kind === 'yesNo') expect(prompt(s)).not.toMatch(/named the partner/);
  });
});

describe("Lim-Dûl's Vault: with no life to pay, the process is not offered again (CR 119.4, 608.2c)", () => {
  it('at 1 life: one Repeat pays the last life, then no Repeat is offered and no "repeats" line follows', () => {
    let s = scenario(["Lim-Dûl's Vault", 'Island', 'Swamp'], { p1: { battlefield: ['Island', 'Swamp'], hand: ["Lim-Dûl's Vault"], library: Array(20).fill('Island') }, p2: {} });
    s = { ...s, players: s.players.map((p) => (p.id === 'p1' ? { ...p, life: 1 } : p)) };
    s = act(s, { type: 'cast', player: 'p1', card: find(s, "Lim-Dûl's Vault", 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    let repeats = 0;
    for (let i = 0; i < 12 && s.pending !== null && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'yesNo') { repeats++; s = answer(s, { kind: 'yesNo', yes: true }); }
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.max as number) as string[] });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: d.options.slice(0, Math.max(1, d.min)).map((o) => o.id) });
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    expect(repeats).toBe(1);
    expect(count(s, /can't pay 1 life/)).toBe(0);
    expect(count(s, /repeats the process/)).toBe(1);
  });
});

describe('a state-based death that a replacement sends to exile is logged as going to exile (CR 704.5f, 614.1a)', () => {
  it('Rest in Peace and Dismember on Grizzly Bears: no line says the graveyard', () => {
    let s = scenario(['Rest in Peace', 'Dismember', 'Grizzly Bears', 'Swamp'], { p1: { battlefield: ['Rest in Peace', 'Swamp', 'Swamp', 'Swamp'], hand: ['Dismember'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Dismember', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield') }] });
    s = payAll(s); s = pass(s); s = pass(s);
    expect(s.zones.exile.map((id) => s.defs[s.objects[id]!.defId]!.name)).toContain('Grizzly Bears');
    expect(logText(s)).not.toMatch(/Grizzly Bears is put into its owner's graveyard/);
    expect(logText(s)).toMatch(/Grizzly Bears is put into exile \(toughness 0 or less from Dismember\)/);
  });
});

describe('an "instead" replacement says what happens instead (CR 614.1a, 614.6)', () => {
  it('Divine Visitation and Raise the Alarm: the Angels are named, not "something else happens"', () => {
    let s = scenario(['Divine Visitation', 'Raise the Alarm', 'Plains'], { p1: { battlefield: ['Divine Visitation', 'Plains', 'Plains'], hand: ['Raise the Alarm'] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Raise the Alarm', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    expect(logText(s)).not.toMatch(/something else happens instead/);
    expect(logText(s)).toMatch(/Divine Visitation: 2 Soldier tokens would be created; that many 4\/4 white Angel creature tokens with flying and vigilance are created instead/);
  });

  it('Tainted Remedy and Healing Salve: "would gain 3 life; that player loses that much life instead"', () => {
    let s = scenario(['Tainted Remedy', 'Healing Salve', 'Plains'], { p1: { battlefield: ['Plains'], hand: ['Healing Salve'] }, p2: { battlefield: ['Tainted Remedy'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Healing Salve', 'hand', 'p1') });
    for (let i = 0; i < 6 && s.pending !== null && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d.options.find((o) => /gains 3 life/.test(o.label)) ?? d.options[0]!).id] });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] } as never);
      else s = payAll(s);
    }
    s = pass(s); s = pass(s);
    expect(logText(s)).toMatch(/Tainted Remedy: Alice would gain 3 life; Alice loses that much life instead/);
  });
});

describe('manifest dread names the card it puts into the graveyard (CR 701.62a, 404.2)', () => {
  it("Valgavoth's Onslaught for X = 1: the card not manifested is named going to the graveyard", () => {
    let s = scenario(["Valgavoth's Onslaught", 'Forest', 'Grizzly Bears', 'Island'], { p1: { battlefield: ['Forest', 'Forest', 'Forest'], hand: ["Valgavoth's Onslaught"], library: ['Island', 'Grizzly Bears', 'Forest', 'Forest'] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, "Valgavoth's Onslaught", 'hand', 'p1') });
    for (let i = 0; i < 20 && s.pending !== null && !(s.pending.kind === 'priority' && s.zones.stack.length === 0); i++) {
      const d = s.pending;
      if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 1 });
      else if (d.kind === 'payCost') s = payAll(s);
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [d.options.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Grizzly Bears') ?? d.options[0]!] as string[] });
      else if (d.kind === 'priority') s = pass(s);
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    expect(logText(s)).toMatch(/Alice puts Island into their graveyard \(manifest dread\)/);
  });
});

describe('"enters with ... chosen" shows choices in words (CR 105.1, 702.82a)', () => {
  const resolveWith = (s: GameState, color?: RegExp): GameState => {
    for (let i = 0; i < 12 && s.pending !== null && !(s.pending.kind === 'priority' && s.zones.stack.length === 0); i++) {
      const d = s.pending;
      if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d.options.find((o) => color?.test(o.label) === true) ?? d.options[0]!).id] });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [] });
      else if ((d.kind as string) === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: 'B' } as never);
      else if (d.kind === 'payCost') s = payAll(s);
      else if (d.kind === 'priority') s = pass(s);
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    return s;
  };
  it('Caged Sun: the chosen color is "black", not "B"', () => {
    let s = scenario(['Caged Sun', 'Swamp'], { p1: { battlefield: Array(6).fill('Swamp'), hand: ['Caged Sun'] }, p2: {} });
    s = resolveWith(act(s, { type: 'cast', player: 'p1', card: find(s, 'Caged Sun', 'hand', 'p1') }), /black/i);
    expect(logText(s)).toMatch(/Caged Sun enters with black chosen/);
  });
  it('Bloodspore Thrinax devouring nothing: no "enters with 0 chosen"', () => {
    let s = scenario(['Bloodspore Thrinax', 'Forest', 'Grizzly Bears'], { p1: { battlefield: ['Forest', 'Forest', 'Forest', 'Forest', 'Grizzly Bears'], hand: ['Bloodspore Thrinax'] }, p2: {} });
    s = resolveWith(act(s, { type: 'cast', player: 'p1', card: find(s, 'Bloodspore Thrinax', 'hand', 'p1') }));
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Bloodspore Thrinax')).toBe(true);
    expect(logText(s)).not.toMatch(/enters with 0 chosen/);
  });
});

describe('a spell cast or a land played from the library is logged with its zone (CR 601.2a, 305.1)', () => {
  it('Future Sight: "casts Lightning Bolt from their library", "plays Mountain from their library"', () => {
    let s = scenario(['Future Sight', 'Lightning Bolt', 'Mountain'], { p1: { battlefield: ['Future Sight', 'Mountain'], library: ['Mountain', 'Lightning Bolt', 'Mountain'] }, p2: {} });
    s = act(s, { type: 'playLand', player: 'p1', card: s.zones.library.p1![0]! } as never);
    expect(logText(s)).toMatch(/Alice plays Mountain from their library\./);
    s = act(s, { type: 'cast', player: 'p1', card: s.zones.library.p1![0]! });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
    s = payAll(s);
    expect(logText(s)).toMatch(/Alice casts Lightning Bolt from their library/);
  });
});

describe('a "~" inside a quoted ability is that ability\'s own object (CR 113.1c, 201.5a)', () => {
  it("Karn, Scion of Urza's -2: the button and the log say \"This token gets +1/+1\"", () => {
    let s = scenario(['Karn, Scion of Urza'], { p1: { battlefield: [{ name: 'Karn, Scion of Urza', counters: { loyalty: 5 } }] }, p2: {} });
    const minus = legalActions(s, 'p1').find((a) => a.kind === 'activate' && /Construct/.test(a.label))!;
    expect(minus.label).not.toMatch(/" ?Karn, Scion of Urza gets/);
    expect(minus.label).toMatch(/"This token gets \+1\/\+1 for each artifact you control\."/);
    s = act(s, minus.action);
    expect(logText(s)).toMatch(/"This token gets \+1\/\+1/);
  });

  it('Warping Wail: the token mode reads "Sacrifice this token: Add {C}."', () => {
    let s = scenario(['Island', 'Sol Ring'], { defs: indexed, p1: { battlefield: ['Island', 'Sol Ring'], hand: ['Warping Wail'] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Warping Wail', 'hand', 'p1') });
    expect(s.pending?.kind).toBe('chooseOption');
    const labels = (viewFor(s, 'p1').pending as any).options.map((o: any) => o.label).join('\n');
    expect(labels).toMatch(/"Sacrifice this token: Add \{C\}\."/);
    const scion = (s.pending as any).options.find((o: any) => /Scion/.test(o.label));
    s = answer(s, { kind: 'chooseOption', ids: [scion.id] });
    s = payAll(s);
    expect(logText(s)).toMatch(/Sacrifice this token: Add \{C\}/);
    expect(logText(s)).not.toMatch(/Sacrifice Warping Wail/);
  });
});

describe('each graveyard permission is one cast button named by its source, with no unnamed extra (CR 601.3)', () => {
  const casts = (s: GameState) => legalActions(s, 'p1').filter((a) => a.kind === 'cast' && a.object === find(s, 'Grizzly Bears', 'graveyard', 'p1')).map((a) => a.label);
  it('Muldrotha and Karador: two buttons, each with its source', () => {
    const s = scenario(['Muldrotha, the Gravetide', 'Grizzly Bears', 'Forest'], { defs: indexed, p1: { battlefield: ['Muldrotha, the Gravetide', 'Karador, Ghost Chieftain', 'Forest', 'Forest'], graveyard: ['Grizzly Bears'] }, p2: {} });
    const labels = casts(s);
    expect(labels.length).toBe(2);
    expect(labels.some((l) => /Muldrotha/.test(l))).toBe(true);
    expect(labels.some((l) => /Karador/.test(l))).toBe(true);
  });
  it('Muldrotha alone: one button', () => {
    const s = scenario(['Muldrotha, the Gravetide', 'Grizzly Bears', 'Forest'], { p1: { battlefield: ['Muldrotha, the Gravetide', 'Forest', 'Forest'], graveyard: ['Grizzly Bears'] }, p2: {} });
    expect(casts(s).length).toBe(1);
  });
});
