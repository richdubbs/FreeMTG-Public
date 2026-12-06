/**
 * Commander group E, worker K=1, round edh-k-21: the pieces of this round played through the engine with synthetic cards (invented names, design 6.10), compiled by the
 * game's default compiler. Alice (p1) is the active player of turn 1; Bob (p2) is the opponent. Each test is named after the rule it checks, with its negative case.
 *
 *   CR 113.6, 601.3, 611.3a, 613.1f   "+1: Exile the top three cards of your library. Creature cards exiled this way gain "You may cast this card from exile as long as you control a
 *                                     Lukka planeswalker."" (Lukka, Coppercoat Outcast; rulings 2020-04-17)
 *   CR 202.3, 608.2h, 701.20a         "-2: Exile target creature you control, then reveal cards from the top of your library until you reveal a creature card with greater mana value. Put
 *                                     that card onto the battlefield and the rest on the bottom of your library in a random order." (same card; rulings 2020-04-17)
 * CR cites from memory, unverified: 113.6, 601.3, 611.3a, 613.1f, 202.3, 608.2h, 701.20a.
 */
import { describe, expect, it } from 'vitest';
import { type GameState } from '../../../src/index';
import { controllerOf } from '../../../src/rules/characteristics';
import { act, card, find, full, legal, resolveAll, drive, scenario, obj } from '../r3-cost/support';

const LUKKA = card('Test Copper Walker', 'Legendary Planeswalker — Lukka',
  '+1: Exile the top three cards of your library. Creature cards exiled this way gain "You may cast this card from exile as long as you control a Lukka planeswalker."\n−2: Exile target creature you control, then reveal cards from the top of your library until you reveal a creature card with greater mana value. Put that card onto the battlefield and the rest on the bottom of your library in a random order.');
const OTHER = card('Test Second Walker', 'Legendary Planeswalker — Lukka', '+1: You gain 1 life.');
const NISSA = card('Test Other Walker', 'Legendary Planeswalker — Nissa', '+1: You gain 1 life.');
const B1 = card('Test Cub', 'Creature — Bear', '', '{G}', ['1', '1'], ['G']);
const B2 = card('Test Bear', 'Creature — Bear', '', '{1}{G}', ['2', '2'], ['G']);
const B2b = card('Test Twin Bear', 'Creature — Bear', '', '{1}{G}', ['2', '2'], ['G']);
const B3 = card('Test Grizzly', 'Creature — Bear', '', '{2}{G}', ['3', '3'], ['G']);
const B5 = card('Test Elder Bear', 'Creature — Bear', '', '{3}{G}{G}', ['5', '5'], ['G']);
const SPARK = card('Test Spark', 'Instant', 'You gain 2 life.', '{0}');
const defs = [LUKKA, OTHER, NISSA, B1, B2, B2b, B3, B5, SPARK];

const walker = (s: GameState, name = 'Test Copper Walker'): string => find(s, name, 'battlefield', 'p1');
function loyalty(s0: GameState, index: number, script: Parameters<typeof drive>[1] = {}): GameState {
  const a = legal(s0, 'p1', 'activate').filter((x) => x.object === walker(s0));
  return resolveAll(drive(act(s0, a[index]!.action), script));
}
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => s.objects[id]!.defId).sort();
const castable = (s: GameState, name: string, p: 'p1' | 'p2' = 'p1'): boolean =>
  legal(s, p, 'cast').some((x) => x.object !== undefined && s.objects[x.object]!.defId === name && s.objects[x.object]!.zone === 'exile');

describe('"+1: Exile the top three cards of your library. Creature cards exiled this way gain "You may cast this card from exile as long as you control a Lukka planeswalker."" (CR 113.6, 601.3, 611.3a, 613.1f; Lukka, Coppercoat Outcast)', () => {
  const start = (extra: string[] = []): GameState => scenario(['Forest'], {
    p1: { battlefield: [{ name: 'Test Copper Walker', counters: { loyalty: 3 } }, 'Forest', 'Forest', 'Forest', ...extra.map((name) => ({ name, counters: { loyalty: 3 } }))], library: ['Test Bear', 'Test Spark', 'Test Grizzly', 'Test Cub'] }, defs,
  } as never);
  it('is fully automated', () => expect(full(LUKKA)).toBe(true));
  it('the three exiled cards are the top three; only the creature cards among them can be cast from exile', () => {
    const s = loyalty(start(), 0);
    expect(exiled(s)).toEqual(['Test Bear', 'Test Grizzly', 'Test Spark']);
    expect(castable(s, 'Test Bear')).toBe(true);
    expect(castable(s, 'Test Grizzly')).toBe(true);
    expect(castable(s, 'Test Spark')).toBe(false); // negative: a noncreature card did not gain the ability
  });
  it('the card is cast for its cost (ruling 2020-04-17: you still pay) and enters the battlefield', () => {
    let s = loyalty(start(), 0);
    const bear = s.zones.exile.find((id) => s.objects[id]!.defId === 'Test Bear')!;
    s = resolveAll(drive(act(s, { type: 'cast', player: 'p1', card: bear })));
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Bear')).toBe(true);
  });
  it('the opponent can\'t cast them (the ability is "you may cast", for the card\'s owner)', () => {
    const s = loyalty(start(), 0);
    expect(castable(s, 'Test Bear', 'p2')).toBe(false);
  });
  it('negative: with no Lukka planeswalker under your control the exiled creature cards can\'t be cast; a planeswalker of another subtype does not count', () => {
    let s = loyalty(start(['Test Other Walker']), 0);
    s = { ...s, zones: { ...s.zones, battlefield: s.zones.battlefield.filter((id) => s.objects[id]!.defId !== 'Test Copper Walker') } } as GameState;
    expect(castable(s, 'Test Bear')).toBe(false);
  });
  it('ruling 2020-04-17: any Lukka planeswalker works, not just the one that exiled the card', () => {
    let s = loyalty(start(['Test Second Walker']), 0);
    s = { ...s, zones: { ...s.zones, battlefield: s.zones.battlefield.filter((id) => s.objects[id]!.defId !== 'Test Copper Walker') } } as GameState;
    expect(castable(s, 'Test Bear')).toBe(true);
  });
});

describe('"-2: Exile target creature you control, then reveal cards from the top of your library until you reveal a creature card with greater mana value. Put that card onto the battlefield and the rest on the bottom of your library in a random order." (CR 202.3, 608.2h, 701.20a; Lukka, Coppercoat Outcast)', () => {
  const start = (library: string[]): GameState => scenario(['Forest'], {
    p1: { battlefield: [{ name: 'Test Copper Walker', counters: { loyalty: 4 } }, 'Test Bear'], library }, defs,
  } as never);
  const bf = (s: GameState): string[] => s.zones.battlefield.map((id) => s.objects[id]!.defId).sort();
  const lib = (s: GameState): string[] => s.zones.library.p1!.map((id) => s.objects[id]!.defId).filter((n) => n.startsWith('Test '));
  const run = (library: string[]): GameState => {
    const s0 = start(library);
    return loyalty(s0, 1, { targets: [[obj(find(s0, 'Test Bear', 'battlefield', 'p1'))]] });
  };
  it('the first creature card with MORE mana value than the exiled creature (2) enters; lands, smaller and equal creatures are revealed past and go to the bottom', () => {
    const s = run(['Test Cub', 'Test Twin Bear', 'Test Spark', 'Test Grizzly', 'Test Elder Bear']);
    expect(exiled(s)).toEqual(['Test Bear']);
    expect(bf(s)).toEqual(['Test Copper Walker', 'Test Grizzly']);
    expect(lib(s)).toHaveLength(4);
    expect(lib(s)[0]).toBe('Test Elder Bear'); // the card below the hit stays on top
    expect([...lib(s)].sort()).toEqual(['Test Cub', 'Test Elder Bear', 'Test Spark', 'Test Twin Bear']);
  });
  it('the negative case: a creature card of EQUAL mana value is not enough (ruling: "greater")', () => {
    const s = run(['Test Twin Bear', 'Test Elder Bear']);
    expect(bf(s)).toEqual(['Test Copper Walker', 'Test Elder Bear']);
  });
  it('ruling 2020-04-17: with no creature card of greater mana value in the library nothing enters, the revealed cards go back to the bottom in a random order', () => {
    const s = run(['Test Cub', 'Test Twin Bear', 'Test Spark']);
    expect(bf(s)).toEqual(['Test Copper Walker']);
    expect(exiled(s)).toEqual(['Test Bear']);
    expect([...lib(s)].sort()).toEqual(['Test Cub', 'Test Spark', 'Test Twin Bear']);
  });
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
import { advanceTo, answer, pass, scenario as scen3 } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

describe('"Whenever an opponent attacks with one or more creatures, if ~ is tapped, you may have that opponent gain control of ~ until end of combat. If you do, choose a player or planeswalker that opponent is attacking. ~ is attacking that player or planeswalker." (CR 508.4, 506.3, 613.1b; Tahngarth, First Mate; rulings 2019-08-23)', () => {
  const TAH = card('Test Hired Minotaur', 'Legendary Creature — Minotaur Warrior', 'Whenever an opponent attacks with one or more creatures, if Test Hired Minotaur is tapped, you may have that opponent gain control of Test Hired Minotaur until end of combat. If you do, choose a player or planeswalker that opponent is attacking. Test Hired Minotaur is attacking that player or planeswalker.', '{0}', ['4', '5'], ['R']);
  const WALKER = card('Test Quiet Walker', 'Legendary Planeswalker — Test', '+1: You gain 1 life.');
  const CHEER = card('Test Cheerer', 'Creature — Test', 'Whenever a creature you control attacks, you gain 1 life.', '{0}', ['1', '1']);
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const D = [TAH, WALKER, CHEER, BEAR];
  const name = (s: GameState, id: string): string => s.objects[id]!.defId;
  const on = (s: GameState, n: string, who?: 'p1' | 'p2'): string => s.zones.battlefield.find((id) => name(s, id) === n && (who === undefined || s.objects[id]!.controller === who))!;
  const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
  /** p2 (active on turn 2) attacks with `plan` (bear -> what it attacks); p1 owns a tapped (or untapped) Minotaur; `answers` for the decisions. */
  function run(opts: { plan: ('p1' | 'walker')[]; tapped?: boolean; yes?: boolean; pick?: 'p1' | 'walker' | 'none'; walker?: boolean }): { s: GameState; offered: string[] } {
    const walker = opts.walker ?? opts.plan.includes('walker');
    let s = advanceTo(scen3([], { defs: D, p1: { battlefield: [{ name: 'Test Hired Minotaur', tapped: opts.tapped ?? true }, ...(walker ? [{ name: 'Test Quiet Walker', counters: { loyalty: 4 } }] : [])] }, p2: { battlefield: ['Test Cheerer', ...opts.plan.map(() => 'Test Plain Bear')] } } as never), 2, 'main1');
    s = toDeclareAttackers(s);
    const bears = s.zones.battlefield.filter((id) => name(s, id) === 'Test Plain Bear');
    s = declareAttackers(s, opts.plan.map((w, i) => (w === 'walker' ? [bears[i]!, on(s, 'Test Quiet Walker')] : [bears[i]!])) as never);
    let offered: string[] = [];
    for (let guard = 0; guard < 30 && s.pending && s.pending.kind !== 'declareBlockers'; guard++) {
      const p = s.pending;
      if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: opts.yes ?? true });
      else if (p.kind === 'chooseOption') {
        offered = p.options.map((o) => o.label).sort();
        const want = opts.pick === 'walker' ? p.options.find((o) => o.label === 'Test Quiet Walker') : p.options.find((o) => o.id === 'p1');
        s = answer(s, { kind: 'chooseOption', ids: [(want ?? p.options[0]!).id] });
      } else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s); // (stop with the stack empty: the trigger has resolved, blockers are not declared yet)
      else break;
    }
    return { s, offered };
  }
  const entry = (s: GameState) => s.combat?.attackers.find((a) => name(s, a.id) === 'Test Hired Minotaur');
  it('is fully automated', () => expect(full(TAH)).toBe(true));
  it('CR 508.4: with yes, the opponent gains control and the Minotaur is attacking the player the opponent attacks (it was not declared: no "whenever a creature attacks" trigger)', () => {
    const { s, offered } = run({ plan: ['p1'], pick: 'p1' });
    expect(controllerOf(s, s.objects[on(s, 'Test Hired Minotaur')]!)).toBe('p2');
    expect(entry(s)?.defender).toBe('p1');
    expect(offered).toEqual([]); // one defender: no question
    expect(life(s, 'p2')).toBe(21); // only the declared Bear triggered Test Cheerer, not the Minotaur joining
  });
  it('a player and a planeswalker are attacked: both are offered, and the chosen planeswalker is the Minotaur\'s defender', () => {
    const { s, offered } = run({ plan: ['p1', 'walker'], pick: 'walker' });
    expect(offered).toEqual(['Alice', 'Test Quiet Walker']);
    expect(entry(s)?.defender).toBe(on(s, 'Test Quiet Walker'));
  });
  it('ruling 2019-08-23: only a planeswalker is attacked (not its controller): the player can\'t be chosen, the Minotaur attacks the planeswalker', () => {
    const { s } = run({ plan: ['walker'], pick: 'p1' });
    expect(entry(s)?.defender).toBe(on(s, 'Test Quiet Walker'));
  });
  it('the negative case: declining ("you may") leaves control with its owner and the Minotaur is not attacking', () => {
    const { s } = run({ plan: ['p1'], yes: false });
    expect(controllerOf(s, s.objects[on(s, 'Test Hired Minotaur')]!)).toBe('p1');
    expect(entry(s)).toBeUndefined();
  });
  it('the intervening "if": an untapped Minotaur does nothing', () => {
    const { s } = run({ plan: ['p1'], tapped: false });
    expect(controllerOf(s, s.objects[on(s, 'Test Hired Minotaur')]!)).toBe('p1');
    expect(entry(s)).toBeUndefined();
  });
});
