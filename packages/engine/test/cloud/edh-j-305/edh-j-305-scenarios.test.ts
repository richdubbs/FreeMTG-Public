/**
 * edh-j-305: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and wordings, design 6.10), in four-player games.
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, legal } from '../../m3/scenario';
import { mpScenario, passUntil } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const castable = (s: GameState, p: PlayerId): ObjectId[] => legal(s, p, 'cast').map((a) => a.object!);
const landable = (s: GameState, p: PlayerId): ObjectId[] => legal(s, p, 'playLand').map((a) => a.object!);

interface Script { yes?: boolean[]; objects?: ObjectId[][]; targets?: TargetChoice[][] }
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: script.objects?.shift() ?? p.options.slice(0, p.min) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
const castFrom = (s: GameState, id: ObjectId, player: PlayerId): GameState => {
  const offered = legal(s, player, 'cast').filter((a) => a.object === id); // a free one is a granted alternative cost
  const pick = offered.find((a) => (a.action as { method?: string }).method !== undefined) ?? offered[0];
  return settle(drive(act(s, pick?.action ?? { type: 'cast', player, card: id })));
};
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const named = (s: GameState, zone: 'exile' | 'battlefield', name: string): ObjectId[] => s.zones[zone].filter((id) => nameOf(s, id) === name);

describe('CR 607.2a, 305.1, 601.3, 118.9: "Once during each of your turns, you may play a land or cast a spell from among the cards exiled with ~ without paying its mana cost."', () => {
  const WARDEN = card('Test Warden', 'Creature — Wizard', 'At the beginning of your upkeep, exile the top two cards of your library.\nOnce during each of your turns, you may play a land or cast a spell from among the cards exiled with this creature without paying its mana cost.', { cost: '{1}', pt: ['1', '1'] });
  const DRAGON = card('Test Dragon', 'Creature — Dragon', '', { cost: '{5}{R}{R}', pt: ['5', '5'] });
  const OAK = card('Test Oak', 'Land', '{T}: Add {G}.');
  const ELK = card('Test Elk', 'Creature — Elk', '', { cost: '{G}', pt: ['1', '1'] });
  const OTHER = card('Test Hoarder', 'Creature — Wizard', 'At the beginning of your upkeep, exile the top card of your library.', { cost: '{1}', pt: ['1', '1'] });
  const setup = (library: string[]): GameState => mpScenario({
    defs: [WARDEN, DRAGON, OAK, ELK, OTHER],
    zones: { p1: { battlefield: ['Test Warden'], library }, p2: { battlefield: ['Test Hoarder'], library: ['Test Elk', 'Test Elk', 'Test Elk', 'Test Elk'] }, p3: {}, p4: {} },
  });
  const atMain = (s: GameState, n: number, p: PlayerId): GameState => passUntil(s, (x) => x.turn.number === n && x.turn.step === 'main1' && x.pending?.kind === 'priority' && x.pending.player === p, `main 1 of ${p}`);
  const lib = ['Test Elk', 'Test Oak', 'Test Dragon', 'Test Elk', 'Test Elk', 'Test Elk', 'Test Elk', 'Test Elk', 'Test Elk', 'Test Elk', 'Test Elk'];
  it('is automated', () => expect(full(WARDEN)).toBe(true));
  it('a spell with no mana available is cast from among the exiled cards without paying its mana cost (CR 118.9), and then no land can be played from among them the same turn (one use each turn)', () => {
    const s0 = atMain(setup(lib), 5, 'p1');
    const dragon = named(s0, 'exile', 'Test Dragon')[0]!;
    const oak = named(s0, 'exile', 'Test Oak')[0]!;
    expect(castable(s0, 'p1')).toContain(dragon);
    expect(landable(s0, 'p1')).toContain(oak);
    const s = castFrom(s0, dragon, 'p1');
    expect(named(s, 'battlefield', 'Test Dragon').length).toBe(1); // no mana source: it was free
    expect(landable(s, 'p1')).not.toContain(oak);
  });
  it('a land is played from among the exiled cards, and then no spell is cast from among them the same turn (the land and the spell share the one use)', () => {
    const s0 = atMain(setup(['Test Elk', 'Test Dragon', 'Test Oak', ...lib.slice(3)]), 5, 'p1');
    const dragon = named(s0, 'exile', 'Test Dragon')[0]!;
    const oak = named(s0, 'exile', 'Test Oak')[0]!;
    const s = act(s0, { type: 'playLand', player: 'p1', card: oak });
    expect(named(s, 'battlefield', 'Test Oak').length).toBe(1);
    expect(castable(s, 'p1')).not.toContain(dragon);
  });
  it('the use comes back on the next turn of the controller', () => {
    let s = atMain(setup(['Test Elk', 'Test Dragon', 'Test Oak', ...lib.slice(3)]), 5, 'p1');
    s = castFrom(s, named(s, 'exile', 'Test Dragon')[0]!, 'p1');
    s = atMain(s, 9, 'p1');
    expect(landable(s, 'p1')).toContain(named(s, 'exile', 'Test Oak')[0]!);
  });
  it('only during the controller\'s own turns: an instant exiled with ~ is castable free on their turn and never on an opponent\'s turn (CR 611.3a)', () => {
    const BOLT = card('Test Bolt', 'Instant', '', { cost: '{5}{R}' });
    const s0 = mpScenario({ defs: [WARDEN, DRAGON, OAK, ELK, OTHER, BOLT], zones: { p1: { battlefield: ['Test Warden'], library: ['Test Elk', 'Test Bolt', 'Test Bolt', ...lib.slice(3)] }, p2: {}, p3: {}, p4: {} } });
    const mine = atMain(s0, 5, 'p1');
    const bolt = named(mine, 'exile', 'Test Bolt')[0]!;
    expect(castable(mine, 'p1')).toContain(bolt);
    const theirs = passUntil(mine, (x) => x.turn.number === 6 && x.turn.step === 'main1' && x.pending?.kind === 'priority', 'main 1 of p2');
    expect(theirs.turn.activePlayer).toBe('p2');
    expect(castable(theirs, 'p1')).not.toContain(bolt);
  });
  it('only the controller, only on their own turn: an opponent never plays them, and a card another object exiled is not "exiled with" it (CR 607.2a)', () => {
    const s0 = atMain(setup(lib), 5, 'p1');
    const dragon = named(s0, 'exile', 'Test Dragon')[0]!;
    for (const p of ['p2', 'p3', 'p4'] as PlayerId[]) expect(castable(s0, p)).not.toContain(dragon);
    const s1 = atMain(setup(lib), 2, 'p2'); // p2's own Hoarder exiled an Elk with itself: p1's Warden does not make it playable by p1 nor by p2
    const elk = s1.zones.exile.find((id) => nameOf(s1, id) === 'Test Elk' && s1.objects[id]!.owner === 'p2')!;
    expect(elk).toBeDefined();
    expect(castable(s1, 'p1')).not.toContain(elk);
    expect(castable(s1, 'p2')).not.toContain(elk);
  });
});

describe('CR 205.3i, 608.2d, 707.2, 611.2c, 613.1: "Choose a nonbasic land type. Each land you control of that type becomes a copy of target creature you control until end of turn and gains haste until end of turn."', () => {
  const MARCH = card('Test March', 'Sorcery', 'Choose a nonbasic land type. Each land you control of that type becomes a copy of target creature you control until end of turn and gains haste until end of turn.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', { cost: '{1}{G}', pt: ['2', '2'] });
  const GATE = card('Test Gate', 'Land — Gate', '{T}: Add {C}.');
  const setup = (): GameState => mpScenario({
    defs: [MARCH, BEAR, GATE],
    zones: { p1: { hand: ['Test March'], battlefield: ['Test Bear', 'Test Gate', 'Test Gate', 'Plains'] }, p2: { battlefield: ['Test Gate'] }, p3: {}, p4: {} },
  });
  const run = (choice: string): GameState => {
    const s0 = setup();
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test March', 'hand', 'p1') });
    for (let i = 0; i < 30; i++) {
      const d = s.pending;
      if (!d) break;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s0, 'Test Bear', 'battlefield', 'p1') }] } as never);
      else if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: choice } as never);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: d.player }); }
      else throw new Error(`unexpected decision ${JSON.stringify(d).slice(0, 200)}`);
    }
    return s;
  };
  it('is automated', () => expect(full(MARCH)).toBe(true));
  it('your Gates become copies of the Bear with haste (they are no longer lands); your Plains and the opponent\'s Gate are untouched', () => {
    const s = run('Gate');
    const copies = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && getChars(s, id).names[0] === 'Test Bear');
    expect(copies.length).toBe(3); // the Bear and the two Gates
    const copyGates = copies.filter((id) => getChars(s, id).types.includes('Creature') && !getChars(s, id).types.includes('Land') && s.defs[s.objects[id]!.defId]!.name === 'Test Gate');
    expect(copyGates.length).toBe(2);
    for (const id of copyGates) expect(getChars(s, id).abilities.some((a) => JSON.stringify(a.def).includes('haste'))).toBe(true);
    expect(getChars(s, find(s, 'Plains', 'battlefield', 'p1')).types).toContain('Land');
    const theirs = s.zones.battlefield.find((id) => s.objects[id]!.controller === 'p2' && s.defs[s.objects[id]!.defId]!.name === 'Test Gate')!;
    expect(getChars(s, theirs).names[0]).toBe('Test Gate');
  });
  it('a land type nothing of yours has changes nothing, and at end of turn the Gates are lands again', () => {
    const none = run('Desert');
    expect(none.zones.battlefield.filter((id) => getChars(none, id).names[0] === 'Test Bear').length).toBe(1);
    let s = run('Gate');
    s = passUntil(s, (x) => x.turn.number === 2, 'the next turn');
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && getChars(s, id).names[0] === 'Test Gate').length).toBe(2);
  });
});

describe('CR 701.20e, 608.2c-d, 401.4, 118.9: "Look at the top three cards of your library. Exile up to one nonland card from among them and put the rest on the bottom of your library in a random order. You may cast the exiled card without paying its mana cost."', () => {
  const PEEK = card('Test Peek', 'Sorcery', 'Look at the top three cards of your library. Exile up to one nonland card from among them and put the rest on the bottom of your library in a random order. You may cast the exiled card without paying its mana cost.');
  const DRAGON = card('Test Dragon', 'Creature — Dragon', '', { cost: '{5}{R}{R}', pt: ['5', '5'] });
  const OAK = card('Test Oak', 'Land', '{T}: Add {G}.');
  const ELK = card('Test Elk', 'Creature — Elk', '', { cost: '{G}', pt: ['1', '1'] });
  const run = (pick: 'dragon' | 'none' | 'land', cast: boolean): { s: GameState; offered: string[] } => {
    const s0 = mpScenario({ defs: [PEEK, DRAGON, OAK, ELK], zones: { p1: { hand: ['Test Peek'], library: ['Test Elk', 'Test Oak', 'Test Dragon', 'Test Elk', 'Test Elk'] }, p2: {}, p3: {}, p4: {} } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Peek', 'hand', 'p1') });
    let offered: string[] = [];
    for (let i = 0; i < 30; i++) {
      const d = s.pending;
      if (!d) break;
      if (d.kind === 'chooseObjects') {
        offered = d.options.map((id) => nameOf(s, id));
        const dragon = d.options.filter((id) => nameOf(s, id) === 'Test Dragon');
        s = answer(s, { kind: 'chooseObjects', ids: pick === 'dragon' ? dragon : [] } as never);
      } else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: cast } as never);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: d.player }); }
      else throw new Error(`unexpected decision ${JSON.stringify(d).slice(0, 200)}`);
    }
    void pick;
    return { s, offered };
  };
  it('is automated', () => expect(full(PEEK)).toBe(true));
  it('the nonland cards of the three looked at are offered (the land is not); the chosen Dragon is exiled and cast for free with no mana; the rest go to the bottom of the library', () => {
    const { s, offered } = run('dragon', true);
    expect(offered.sort()).toEqual(['Test Dragon', 'Test Elk']);
    expect(named(s, 'battlefield', 'Test Dragon').length).toBe(1);
    expect(named(s, 'exile', 'Test Dragon').length).toBe(0);
    const lib = s.zones.library['p1']!.map((id) => nameOf(s, id));
    expect(lib.slice(-2).sort()).toEqual(['Test Elk', 'Test Oak']); // the land and the Elk looked at are the last two, after the untouched cards
    expect(lib.indexOf('Test Dragon')).toBe(-1);
  });
  it('choosing nothing (up to one) exiles nothing: all three looked-at cards go to the bottom and nothing is cast', () => {
    const { s } = run('none', false);
    expect(s.zones.exile.length).toBe(0);
    const lib = s.zones.library['p1']!.map((id) => nameOf(s, id));
    expect(lib.slice(-3).sort()).toEqual(['Test Dragon', 'Test Elk', 'Test Oak']);
    expect(named(s, 'battlefield', 'Test Dragon').length).toBe(0);
  });
  it('declining the free cast leaves the exiled card in exile', () => {
    const { s } = run('dragon', false);
    expect(named(s, 'exile', 'Test Dragon').length).toBe(1);
    expect(named(s, 'battlefield', 'Test Dragon').length).toBe(0);
  });
});
