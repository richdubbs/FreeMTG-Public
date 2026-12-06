import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, legalActions, viewFor, type Action, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, passBoth, scenario } from '../m3/scenario';

// Messages, log lines and refusals never name a card the receiving player can't see (CR 400.2: hands and libraries are hidden zones; CR 701.20a: only a
// reveal shows such a card).
const ORACLE: Record<string, Omit<OracleCard, 'layout'>> = {
  'Myr Superion': { name: 'Myr Superion', mana_cost: '{2}', type_line: 'Artifact Creature — Myr', oracle_text: 'Spend only mana produced by creatures to cast this spell.', colors: [], power: '5', toughness: '6' },
  'Tainted Specter': {
    name: 'Tainted Specter', mana_cost: '{3}{B}', type_line: 'Creature — Specter', colors: ['B'], power: '2', toughness: '2',
    oracle_text: 'Flying\n{1}{B}{B}, {T}: Target player discards a card unless they put a card from their hand on top of their library. If that player discards a card this way, this creature deals 1 damage to each creature and each player. Activate only as a sorcery.',
  },
  Penance: { name: 'Penance', mana_cost: '{2}{W}', type_line: 'Enchantment', colors: ['W'], oracle_text: 'Put a card from your hand on top of your library: The next time a black or red source of your choice would deal damage this turn, prevent that damage.' },
  'Library of Leng': { name: 'Library of Leng', mana_cost: '{1}', type_line: 'Artifact', colors: [], oracle_text: 'You have no maximum hand size.\nIf an effect causes you to discard a card, discard it, but you may put it on top of your library instead of into your graveyard.' },
  'Nephalia Academy': {
    name: 'Nephalia Academy', mana_cost: '', type_line: 'Land', colors: [],
    oracle_text: 'If a spell or ability an opponent controls causes you to discard a card, you may reveal that card and put it on top of your library instead of putting it anywhere else.\n{T}: Add {C}.',
  },
  'Mind Rot': { name: 'Mind Rot', mana_cost: '{2}{B}', type_line: 'Sorcery', colors: ['B'], oracle_text: 'Target player discards two cards.' },
  Eureka: { name: 'Eureka', mana_cost: '{2}{G}{G}', type_line: 'Sorcery', colors: ['G'], oracle_text: 'Starting with you, each player may put a permanent card from their hand onto the battlefield. Repeat this process until no one puts a card onto the battlefield.' },
  'Planetarium of Wan Shi Tong': {
    name: 'Planetarium of Wan Shi Tong', mana_cost: '{6}', type_line: 'Legendary Artifact', colors: [],
    oracle_text: '{1}, {T}: Scry 2.\nWhenever you scry or surveil, look at the top card of your library. You may cast that card without paying its mana cost. Do this only once each turn. (Look at the card after you scry or surveil.)',
  },
};
const DEFS = new Map<string, CardDef>();
function def(name: string): CardDef {
  let d = DEFS.get(name);
  if (!d) DEFS.set(name, (d = compileCard({ layout: 'normal', ...ORACLE[name]! } as OracleCard)));
  return d;
}
const activation = (s: GameState, source: string): Action => legalActions(s, 'p1').find((l) => l.object === source && !l.isMana)!.action;
const texts = (s: GameState, viewer: 'p1' | 'p2' | null): string[] => viewFor(s, viewer).log.map((l) => l.text);

describe('hidden cards are never named to a player who cannot see them', () => {
  it.each(Object.keys(ORACLE))('%s compiles full', (name) => expect(def(name).automation.level).toBe('full'));

  it('a refused mana payment answer names no hidden card (CR 400.2, 605.3)', () => {
    let s = scenario(['Forest', 'Llanowar Elves', 'Shivan Dragon', 'Lightning Bolt', 'Sol Ring', 'Serra Angel'], {
      defs: [def('Myr Superion')],
      p1: { hand: ['Myr Superion'], battlefield: ['Llanowar Elves', 'Llanowar Elves', 'Forest', 'Forest'], library: ['Serra Angel'] },
      p2: { hand: ['Shivan Dragon', 'Lightning Bolt', 'Sol Ring'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Myr Superion', 'hand', 'p1') });
    expect(s.pending?.kind).toBe('payCost');
    const v = viewFor(s, 'p1');
    const probe = (id: string, key = 'p:0:0'): string | undefined =>
      applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'payCost', auto: false, activations: [{ objectId: id, abilityKey: key }] } } as Action).error?.message;
    const hidden = [...v.zones.hand.p2!, ...v.zones.library.p1!, ...v.zones.library.p2!];
    expect(hidden.length).toBeGreaterThan(3);
    const msgs = new Set(hidden.flatMap((id) => [probe(id), probe(id, 'r:basic:G')]));
    expect(msgs.size).toBe(1);
    const [m] = [...msgs];
    expect(m).toBeDefined();
    for (const n of ['Shivan Dragon', 'Lightning Bolt', 'Sol Ring', 'Serra Angel', 'Plains']) expect(m).not.toContain(n);
    // a visible source the spell's rule refuses is still named
    expect(probe(find(s, 'Forest', 'battlefield', 'p1'), 'r:basic:G')).toBe("Forest can't make mana for this payment.");
  });

  // Answer every decision in a simple way until priority with an empty stack: pay automatically, pass, keep scry cards on top in their order.
  function settle(s0: GameState): GameState {
    let s = s0;
    for (let i = 0; i < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending as { kind: string; items?: { id: string }[] } | undefined;
      if (!d) break;
      s = d.kind === 'priority' ? passBoth(s)
        : d.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true } as never)
        : d.kind === 'chooseObjects' ? answer(s, { kind: 'chooseObjects', ids: [] } as never)
        : answer(s, { kind: 'order', ids: d.items!.map((x) => x.id) } as never);
    }
    return s;
  }

  it('a library card looked at and not cast is named only to the player who looked (CR 401.2, 608.2g)', () => {
    let s = scenario(['Forest', 'Island', 'Hill Giant'], {
      defs: [def('Planetarium of Wan Shi Tong')],
      p1: { battlefield: ['Planetarium of Wan Shi Tong', 'Island', 'Island'], library: ['Forest', 'Hill Giant'] }, p2: { battlefield: ['Island'] },
    });
    const pl = find(s, 'Planetarium of Wan Shi Tong', 'battlefield', 'p1');
    s = act(s, activation(s, pl));
    s = settle(s);
    const bob = texts(s, 'p2');
    expect(bob.some((l) => /Alice can't cast or play a card now\./.test(l))).toBe(true);
    expect(bob.some((l) => /Forest/.test(l))).toBe(false);
    expect(texts(s, null).some((l) => /Forest/.test(l))).toBe(false);
    expect(texts(s, 'p1').some((l) => /Alice can't cast Forest now/.test(l))).toBe(true);
  });

  it('a library card whose free cast is undone because its cost cannot be paid is named only to the player who looked (CR 400.2, 601.2)', () => {
    let s = scenario(['Island', 'Doom Blade', 'Kopala, Warden of Waves'], {
      defs: [def('Planetarium of Wan Shi Tong')],
      p1: { battlefield: ['Planetarium of Wan Shi Tong', 'Island'], library: ['Doom Blade', 'Island'] }, p2: { battlefield: ['Kopala, Warden of Waves'] },
    });
    s = act(s, activation(s, find(s, 'Planetarium of Wan Shi Tong', 'battlefield', 'p1')));
    for (let i = 0; i < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending as { kind: string; items?: { id: string }[] } | undefined;
      if (!d) break;
      s = d.kind === 'priority' ? passBoth(s)
        : d.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true } as never)
        : d.kind === 'yesNo' ? answer(s, { kind: 'yesNo', yes: true } as never)
        : d.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Kopala, Warden of Waves', 'battlefield', 'p2') }] } as never)
        : d.kind === 'chooseObjects' ? answer(s, { kind: 'chooseObjects', ids: [] } as never)
        : answer(s, { kind: 'order', ids: d.items!.map((x) => x.id) } as never);
    }
    expect(s.zones.library.p1!.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Doom Blade')).toBe(true);
    expect(texts(s, 'p1').some((l) => /Alice can't cast Doom Blade/.test(l))).toBe(true);
    for (const v of ['p2', null] as const) expect(texts(s, v).filter((l) => /Doom Blade/.test(l))).toEqual([]);
  });

  it('a card put from the hand on top of the library to pay a cost is named only to its owner (CR 400.2, 701.20a)', () => {
    let s = scenario(['Swamp', 'Island', 'Hill Giant', 'Sol Ring'], {
      defs: [def('Tainted Specter')],
      p1: { battlefield: ['Swamp', 'Swamp', 'Swamp', 'Island', 'Tainted Specter'] }, p2: { hand: ['Hill Giant', 'Sol Ring'] },
    });
    s = act(s, activation(s, find(s, 'Tainted Specter', 'battlefield', 'p1')));
    for (let i = 0; i < 20; i++) {
      const d = s.pending!;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true } as never);
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Sol Ring', 'hand', 'p2')] } as never);
      else if (d.kind === 'priority' && s.zones.stack.length > 0) s = passBoth(s);
      else break;
    }
    expect(s.zones.library.p2!.map((id) => s.defs[s.objects[id]!.defId]!.name)[0]).toBe('Sol Ring');
    expect(texts(s, 'p1').some((l) => /Sol Ring/.test(l))).toBe(false);
    expect(texts(s, null).some((l) => /Sol Ring/.test(l))).toBe(false);
    expect(texts(s, 'p1').some((l) => /Bob puts a card from their hand on top of their library/.test(l))).toBe(true);
    expect(texts(s, 'p2').some((l) => /Bob puts Sol Ring on top of their library/.test(l))).toBe(true);
  });

  it("Library of Leng: discarded cards put on top of the library instead are named only to their owner (CR 400.2, 701.9a)", () => {
    let s = scenario(['Swamp', 'Shivan Dragon', 'Serra Angel', 'Hill Giant'], {
      defs: [def('Library of Leng'), def('Mind Rot')],
      p1: { hand: ['Mind Rot'], battlefield: ['Swamp', 'Swamp', 'Swamp'] },
      p2: { hand: ['Shivan Dragon', 'Serra Angel', 'Hill Giant'], battlefield: ['Library of Leng'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Mind Rot', 'hand', 'p1') });
    for (let i = 0; i < 20; i++) {
      const d = s.pending!;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true } as never);
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) } as never); // CR 401.4: the two cards put on top together
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Shivan Dragon', 'hand', 'p2'), find(s, 'Serra Angel', 'hand', 'p2')] } as never);
      else if (d.kind === 'priority' && s.zones.stack.length > 0) s = passBoth(s);
      else break;
    }
    expect(s.zones.library.p2!.slice(0, 2).map((id) => s.defs[s.objects[id]!.defId]!.name).sort()).toEqual(['Serra Angel', 'Shivan Dragon']);
    for (const v of ['p1', null] as const) expect(texts(s, v).filter((l) => /Shivan Dragon|Serra Angel/.test(l))).toEqual([]);
    expect(texts(s, 'p1')).toContain("A card is put into Bob's library instead (Library of Leng).");
    expect(texts(s, 'p1')).toContain('Bob discards 2 cards.');
    expect(texts(s, 'p2')).toContain('Bob discards Shivan Dragon, Serra Angel.');
  });  it("Nephalia Academy: discarded cards it reveals and puts on top of the library are named to every player (CR 701.20a)", () => {
    let s = scenario(['Swamp', 'Shivan Dragon', 'Serra Angel', 'Hill Giant'], {
      defs: [def('Nephalia Academy'), def('Mind Rot')],
      p1: { hand: ['Mind Rot'], battlefield: ['Swamp', 'Swamp', 'Swamp'] },
      p2: { hand: ['Shivan Dragon', 'Serra Angel', 'Hill Giant'], battlefield: ['Nephalia Academy'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Mind Rot', 'hand', 'p1') });
    for (let i = 0; i < 20; i++) {
      const d = s.pending!;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true } as never);
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) } as never); // CR 401.4: the two cards put on top together
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Shivan Dragon', 'hand', 'p2'), find(s, 'Serra Angel', 'hand', 'p2')] } as never);
      else if (d.kind === 'priority' && s.zones.stack.length > 0) s = passBoth(s);
      else break;
    }
    expect(s.zones.library.p2!.slice(0, 2).map((id) => s.defs[s.objects[id]!.defId]!.name).sort()).toEqual(['Serra Angel', 'Shivan Dragon']);
    expect(texts(s, 'p1')).toContain("Shivan Dragon is put into its owner's library instead (Nephalia Academy).");
    expect(texts(s, null)).toContain('Bob discards Shivan Dragon, Serra Angel.');
  });


  it("Eureka: a card that can't be put onto the battlefield and stays in the hand is named only to its owner (CR 400.2, 303.4f)", () => {
    let s = scenario(['Forest', 'Pacifism', 'Shivan Dragon'], {
      defs: [def('Eureka')],
      p1: { hand: ['Eureka'], battlefield: ['Forest', 'Forest', 'Forest', 'Forest'] }, p2: { hand: ['Pacifism', 'Shivan Dragon'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Eureka', 'hand', 'p1') });
    let picked = false;
    for (let i = 0; i < 20; i++) {
      const d = s.pending!;
      if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
      else if (d.kind === 'chooseObjects' && d.player === 'p2' && !picked) { picked = true; s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Pacifism', 'hand', 'p2')] } as never); }
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [] } as never);
      else if (d.kind === 'priority' && s.zones.stack.length > 0) s = passBoth(s);
      else break;
    }
    expect(picked).toBe(true);
    for (const v of ['p1', null] as const) expect(texts(s, v).filter((l) => l.includes('Pacifism'))).toEqual([]);
    expect(texts(s, 'p1')).toContain("A card can't be put onto the battlefield; it stays in Bob's hand (Eureka).");
    expect(texts(s, 'p2')).toContain("Pacifism can't be put onto the battlefield; it stays in Bob's hand (Eureka).");
  });
});

describe('the hidden-source refusal', () => {
  it('uses the same words as the activate action', async () => {
    const { HIDDEN_ACTIVATE } = await import('../../src/actions/activate');
    const { HIDDEN_MANA_SOURCE } = await import('../../src/rules/pay');
    expect(HIDDEN_MANA_SOURCE).toBe(HIDDEN_ACTIVATE);
  });
});
