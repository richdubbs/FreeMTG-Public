/**
 * The payment planner counts every mana ability the player could activate while paying (CR 601.2g, 605.3a), whatever its cost, and the mana of the
 * triggered mana abilities that activating a source triggers (CR 605.1b, 605.4a, 106.12); the automatic payment uses the same plan.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, findAll, isTapped, labels, legal, life, pass, passBoth, pool, scenario } from '../m3/scenario';

const L = (n: number, name: string): string[] => Array(n).fill(name);
const target = (...ids: string[]) => ({ kind: 'chooseTargets' as const, targets: ids.map((id) => (id === 'p1' || id === 'p2' ? { kind: 'player' as const, id } : { kind: 'object' as const, id })) });
const auto = { kind: 'payCost' as const, auto: true as const };
const log = (s: GameState, from = 0): string[] => s.log.slice(from).map((e) => e.text);

/** Cast `name` from p1's hand, answering targets with `tgt` and every payment automatically. */
function castPaying(s0: GameState, name: string, tgt?: string): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand') });
  for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
    if (s.pending.kind === 'payCost') s = answer(s, auto);
    else if (s.pending.kind === 'chooseTargets' && tgt) s = answer(s, target(tgt));
    else break;
  }
  return s;
}

/** Pass and answer until the stack is empty: "pay?" is answered yes, every payment automatically. */
function settle(s0: GameState): GameState {
  let s = s0;
  for (let i = 0; i < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
    const d = s.pending;
    if (!d) break;
    if (d.kind === 'priority') s = passBoth(s);
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'payCost') s = answer(s, auto);
    else break;
  }
  return s;
}

/** p1 casts `spell`, p2 answers with Mana Leak, p1 pays {3} when it can. */
function leak(s0: GameState, spell: string, tgt?: string): GameState {
  let s = castPaying(s0, spell, tgt);
  s = pass(s);
  s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Mana Leak', 'hand') });
  s = answer(s, target(find(s, spell, 'stack')));
  s = answer(s, auto);
  return settle(s);
}

describe('triggered mana abilities are counted (CR 605.1b, 605.4a)', () => {
  it('Zendikar Resurgent + 1 Forest casts Grizzly Bears, paid automatically', () => {
    const a = scenario(['Zendikar Resurgent', 'Forest', 'Grizzly Bears'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Zendikar Resurgent', 'Forest'] } });
    expect(labels(a, 'p1')).toContain('Cast Grizzly Bears');
    const s = castPaying(a, 'Grizzly Bears');
    expect(s.pending?.kind).toBe('priority');
    expect(find(s, 'Grizzly Bears', 'stack')).toBeTruthy();
    expect(pool(s, 'p1')).toBe('');
  });

  it('Vorinclex, Voice of Hunger + 1 Forest casts Grizzly Bears', () => {
    const a = scenario(['Vorinclex, Voice of Hunger', 'Forest', 'Grizzly Bears'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Vorinclex, Voice of Hunger', 'Forest'] } });
    expect(labels(a, 'p1')).toContain('Cast Grizzly Bears');
    expect(castPaying(a, 'Grizzly Bears').pending?.kind).toBe('priority');
  });

  it('Nissa, Who Shakes the World + 3 Forests casts Craw Wurm', () => {
    const a = scenario(['Nissa, Who Shakes the World', 'Forest', 'Craw Wurm'], { p1: { hand: ['Craw Wurm'], battlefield: [{ name: 'Nissa, Who Shakes the World', counters: { loyalty: 5 } }, ...L(3, 'Forest')] } });
    expect(labels(a, 'p1')).toContain('Cast Craw Wurm');
    expect(castPaying(a, 'Craw Wurm').pending?.kind).toBe('priority');
  });

  it('Kinnan, Bonder Prodigy + Llanowar Elves casts Grizzly Bears', () => {
    const a = scenario(['Kinnan, Bonder Prodigy', 'Llanowar Elves', 'Grizzly Bears'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Kinnan, Bonder Prodigy', 'Llanowar Elves'] } });
    expect(labels(a, 'p1')).toContain('Cast Grizzly Bears');
    expect(castPaying(a, 'Grizzly Bears').pending?.kind).toBe('priority');
  });

  it('Propaganda is paid with one Forest under Zendikar Resurgent', () => {
    let b = scenario(['Zendikar Resurgent', 'Forest', 'Grizzly Bears', 'Propaganda'], { p1: { battlefield: ['Grizzly Bears', 'Zendikar Resurgent', 'Forest'] }, p2: { battlefield: ['Propaganda'] } });
    while (b.pending?.kind !== 'declareAttackers') b = pass(b);
    b = answer(b, { kind: 'declareAttackers', attacks: [{ attacker: find(b, 'Grizzly Bears', 'battlefield'), defender: 'p2' }] });
    expect(b.pending?.kind).toBe('yesNo');
    b = answer(b, { kind: 'yesNo', yes: true });
    while (b.pending?.kind === 'payCost') b = answer(b, auto);
    expect(isTapped(b, find(b, 'Forest', 'battlefield'))).toBe(true);
    expect(isTapped(b, find(b, 'Grizzly Bears', 'battlefield'))).toBe(true);
  });

  it('Mana Leak is paid with 2 Forests under Zendikar Resurgent, and only as many Forests as needed are tapped (A-41 case 5)', () => {
    let s = scenario(['Zendikar Resurgent', 'Forest', 'Mana Leak', 'Island', 'Llanowar Elves'], {
      p1: { hand: ['Llanowar Elves'], battlefield: ['Zendikar Resurgent', ...L(3, 'Forest')] }, p2: { hand: ['Mana Leak'], battlefield: ['Island', 'Island'] },
    });
    const n = s.log.length;
    s = leak(s, 'Llanowar Elves');
    expect(log(s, n).some((t) => /can't pay \{3\}/.test(t))).toBe(false);
    expect(find(s, 'Llanowar Elves', 'battlefield')).toBeTruthy();
    // the Elves' Forest made {G}{G} ({G} floats), Mana Leak's {3} takes that {G} and one more Forest
    expect(findAll(s, 'Forest', 'battlefield').filter((id) => isTapped(s, id)).length).toBe(2);
  });

  it('under Zendikar Resurgent Craw Wurm taps three Forests, not four', () => {
    const s1 = scenario(['Zendikar Resurgent', 'Forest', 'Craw Wurm'], { p1: { hand: ['Craw Wurm'], battlefield: ['Zendikar Resurgent', ...L(4, 'Forest')] } });
    const s = castPaying(s1, 'Craw Wurm'); // {4}{G}{G}: six mana, three Forests under the Resurgent
    expect(s.pending?.kind).toBe('priority');
    expect(findAll(s, 'Forest', 'battlefield').filter((id) => isTapped(s, id)).length).toBe(3);
  });
});

describe('mana abilities with other costs are counted (CR 601.2g, 605.3a)', () => {
  it('Simian Spirit Guide in hand casts Lightning Bolt, paid automatically', () => {
    const a = scenario(['Simian Spirit Guide', 'Lightning Bolt'], { p1: { hand: ['Simian Spirit Guide', 'Lightning Bolt'] } });
    expect(labels(a, 'p1')).toContain('Cast Lightning Bolt');
    const s = castPaying(a, 'Lightning Bolt', 'p2');
    expect(s.pending?.kind).toBe('priority');
    expect(find(s, 'Simian Spirit Guide', 'exile')).toBeTruthy();
  });

  it('Elvish Spirit Guide in hand casts Llanowar Elves', () => {
    const a = scenario(['Elvish Spirit Guide', 'Llanowar Elves'], { p1: { hand: ['Elvish Spirit Guide', 'Llanowar Elves'] } });
    expect(labels(a, 'p1')).toContain('Cast Llanowar Elves');
    expect(castPaying(a, 'Llanowar Elves').pending?.kind).toBe('priority');
  });

  it('a Spirit Guide does not pay for itself', () => {
    const a = scenario(['Elvish Spirit Guide'], { p1: { hand: ['Elvish Spirit Guide'] } });
    expect(labels(a, 'p1')).not.toContain('Cast Elvish Spirit Guide');
  });

  it('Wall of Roots casts Llanowar Elves', () => {
    const a = scenario(['Wall of Roots', 'Llanowar Elves'], { p1: { hand: ['Llanowar Elves'], battlefield: ['Wall of Roots'] } });
    expect(labels(a, 'p1')).toContain('Cast Llanowar Elves');
    const s = castPaying(a, 'Llanowar Elves');
    expect(s.pending?.kind).toBe('priority');
    expect(s.objects[find(s, 'Wall of Roots', 'battlefield')]!.counters['-0/-1']).toBe(1);
  });

  it('two Spirit Guides cast a two-mana spell; no question when the choice does not matter', () => {
    const a = scenario(['Elvish Spirit Guide', 'Grizzly Bears'], { p1: { hand: ['Elvish Spirit Guide', 'Elvish Spirit Guide', 'Grizzly Bears'] } });
    expect(labels(a, 'p1')).toContain('Cast Grizzly Bears');
    const s = castPaying(a, 'Grizzly Bears');
    expect(s.pending?.kind).toBe('priority');
    expect(findAll(s, 'Elvish Spirit Guide', 'exile').length).toBe(2);
  });

  it.each([
    ['Grove of the Burnwillows', 'Shock'],
    ['The Great Henge', 'Llanowar Elves'],
    ['Pinecrest Ridge', 'Shock'],
  ])('%s alone casts %s', (land, spell) => {
    const a = scenario([land, spell], { p1: { hand: [spell], battlefield: [land] } });
    expect(labels(a, 'p1')).toContain(`Cast ${spell}`);
  });

  it('Simian Spirit Guides pay a Mana Leak during the resolution', () => {
    let s = scenario(['Simian Spirit Guide', 'Mana Leak', 'Island', 'Mountain', 'Shock'], {
      p1: { hand: ['Shock', ...L(3, 'Simian Spirit Guide')], battlefield: ['Mountain'] }, p2: { hand: ['Mana Leak'], battlefield: ['Island', 'Island'] },
    });
    const n = s.log.length;
    s = leak(s, 'Shock', 'p2');
    expect(log(s, n).some((x) => /can't pay \{3\}/.test(x))).toBe(false);
    expect(findAll(s, 'Simian Spirit Guide', 'exile').length).toBe(3);
    expect(life(s, 'p2')).toBe(18);
  });
});

function card(name: string, type: string, text: string, cost = '{0}', pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const ALTAR = card('Test Altar', 'Artifact', 'Sacrifice a creature: Add {C}{C}.', '{3}');
const CARNAGE = card('Test Carnage', 'Artifact', '{3}, Sacrifice a creature: Draw a card.', '{2}');
const FLING = card('Test Fling', 'Instant', 'As an additional cost to cast this spell, sacrifice a creature.\nDraw a card.', '{2}');
const DRUM = card('Test Drum', 'Artifact', '{T}, Tap an untapped creature you control: Add one mana of any color.', '{1}');
const GARDENS = card('Test Gardens', 'Enchantment', '{2}, Tap an untapped creature you control: You gain 2 life.', '{1}');
const PINGER = card('Test Pinger', 'Creature — Human', '{1}, {T}: You gain 1 life.', '{1}', ['1', '1']);
const TOWN = card('Test Town', 'Land — Town', '{T}, Pay 1 life: Add one mana of any color.');
const TOLL = card('Test Toll', 'Sorcery', 'As an additional cost to cast this spell, pay 1 life.\nDraw a card.', '{U}');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}{G}', ['2', '2']);
const DEFS = [ALTAR, CARNAGE, FLING, DRUM, GARDENS, PINGER, TOWN, TOLL, BEAR];
const activatable = (s: GameState, name: string): boolean => legal(s, 'p1', 'activate').some((a) => s.objects[a.object!]?.defId === s.objects[find(s, name, 'battlefield')]!.defId);
const castable = (s: GameState, name: string): boolean => legal(s, 'p1', 'cast').some((a) => a.object === find(s, name, 'hand'));

describe('a mana ability activated first uses up nothing another part of the cost needs (CR 118.3, 119.4)', () => {
  it('a creature sacrificed for mana is not also sacrificed for the cost', () => {
    const a = scenario(['Wastes'], { p1: { battlefield: ['Test Altar', 'Test Carnage', 'Test Bear', 'Wastes'] }, defs: DEFS });
    expect(activatable(a, 'Test Carnage')).toBe(false);
    const b = scenario(['Wastes'], { p1: { hand: ['Test Fling'], battlefield: ['Test Altar', 'Test Bear'] }, defs: DEFS });
    expect(castable(b, 'Test Fling')).toBe(false);
    // with a second creature it works, and the automatic payment sacrifices the other one
    const c = scenario(['Wastes'], { p1: { hand: ['Test Fling'], battlefield: ['Test Altar', 'Test Bear', 'Test Bear'] }, defs: DEFS });
    expect(castable(c, 'Test Fling')).toBe(true);
  });

  it('a creature tapped for mana is not also tapped for the cost, nor is the source of the ability', () => {
    const a = scenario(['Wastes'], { p1: { battlefield: ['Test Drum', 'Test Gardens', 'Test Bear', 'Wastes'] }, defs: DEFS });
    expect(activatable(a, 'Test Gardens')).toBe(false);
    const b = scenario(['Wastes'], { p1: { battlefield: ['Test Drum', 'Test Pinger'] }, defs: DEFS });
    expect(activatable(b, 'Test Pinger')).toBe(false);
    const c = scenario(['Wastes'], { p1: { battlefield: ['Test Drum', 'Test Pinger', 'Test Bear'] }, defs: DEFS });
    expect(activatable(c, 'Test Pinger')).toBe(true);
    let t = act(c, { type: 'activate', player: 'p1', source: find(c, 'Test Pinger', 'battlefield'), ability: legal(c, 'p1', 'activate').find((x) => x.object === find(c, 'Test Pinger', 'battlefield'))!.action.type === 'activate' ? (legal(c, 'p1', 'activate').find((x) => x.object === find(c, 'Test Pinger', 'battlefield'))!.action as { ability: string }).ability : '' });
    while (t.pending?.kind === 'payCost') t = answer(t, auto);
    expect(t.pending?.kind).toBe('priority');
    expect(isTapped(t, find(t, 'Test Bear', 'battlefield'))).toBe(true);
  });

  it('life paid for mana leaves the life another part pays', () => {
    const a = scenario([], { life: 1, p1: { hand: ['Test Toll'], battlefield: ['Test Town'] }, defs: DEFS });
    expect(castable(a, 'Test Toll')).toBe(false);
    const b = scenario([], { life: 3, p1: { hand: ['Test Toll'], battlefield: ['Test Town'] }, defs: DEFS });
    expect(castable(b, 'Test Toll')).toBe(true);
  });

  it('the automatic payment asks no question the check already answered (two identical creatures)', () => {
    const a = scenario(['Wastes'], { p1: { hand: ['Test Fling'], battlefield: ['Test Altar', 'Test Bear', 'Test Bear', 'Test Bear'] }, defs: DEFS });
    let t = act(a, { type: 'cast', player: 'p1', card: find(a, 'Test Fling', 'hand') });
    expect(t.pending?.kind).toBe('payCost');
    t = answer(t, auto);
    // the Altar's sacrifice is not asked; the spell's own one still is (two creatures left to choose from)
    expect(t.pending?.kind === 'chooseObjects' && /Test Fling/.test(t.pending.prompt)).toBe(true);
    if (t.pending?.kind === 'chooseObjects') t = answer(t, { kind: 'chooseObjects', ids: [t.pending.options[0]!] });
    expect(t.pending?.kind).toBe('priority');
    expect(findAll(t, 'Test Bear', 'battlefield').length).toBe(1);
  });
});

describe('a cost due during a resolution is paid with such abilities too (A-40, same root)', () => {
  it('The Great Henge pays Mana Leak', () => {
    let s = scenario(['The Great Henge', 'Mana Leak', 'Island', 'Ornithopter', 'Forest'], {
      p1: { hand: ['Ornithopter'], battlefield: ['The Great Henge', 'Forest'] }, p2: { hand: ['Mana Leak'], battlefield: ['Island', 'Island'] },
    });
    s = leak(s, 'Ornithopter');
    expect(find(s, 'Ornithopter', 'battlefield')).toBeTruthy();
  });

  it("Urza, Lord High Artificer's artifacts pay Mana Leak", () => {
    let s = scenario(['Urza, Lord High Artificer', 'Ornithopter', 'Mana Leak', 'Island'], {
      p1: { hand: ['Ornithopter'], battlefield: ['Urza, Lord High Artificer', ...L(3, 'Ornithopter')] }, p2: { hand: ['Mana Leak'], battlefield: ['Island', 'Island'] },
    });
    s = leak(s, 'Ornithopter');
    expect(findAll(s, 'Ornithopter', 'battlefield').length).toBe(4);
  });
});

describe('performance', () => {
  it('a large board with a triggered mana ability and Spirit Guides plans quickly', () => {
    const s = scenario(['Zendikar Resurgent', 'Forest', 'Llanowar Elves', 'Craw Wurm', 'Grizzly Bears', 'Simian Spirit Guide', 'Wall of Roots', 'Lightning Bolt', 'Fireball', 'Shock'], {
      p1: { hand: ['Craw Wurm', 'Grizzly Bears', 'Lightning Bolt', 'Fireball', 'Shock', ...L(3, 'Simian Spirit Guide')], battlefield: ['Zendikar Resurgent', 'Wall of Roots', ...L(30, 'Forest'), ...L(15, 'Llanowar Elves')] },
    });
    const t0 = Date.now();
    for (let i = 0; i < 3; i++) {
      const ls = labels(s, 'p1');
      expect(ls).toEqual(expect.arrayContaining(['Cast Craw Wurm', 'Cast Lightning Bolt', 'Cast Fireball', 'Cast Shock']));
    }
    const ms = Date.now() - t0;
    expect(ms).toBeLessThan(20000);
  });
});
