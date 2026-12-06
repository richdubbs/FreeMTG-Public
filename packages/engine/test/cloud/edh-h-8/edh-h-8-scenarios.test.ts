/**
 * edh-h-8 (Commander group F, round edh-h-8): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory:
 * unverified).
 *
 *   CR 701.9a, 118.12a   "Target player discards a card at random. Then that player discards another card at random unless they pay {1}." (Flay)
 *   CR 118.12a, 608.2c   "unless you sacrifice an Island, sacrifice ~ and it deals 6 damage to you" (Elder Spawn)
 *   CR 608.2c, 611.2a    "Reveal the top card of your library. If it's a land card, untap ~ and it gets +1/+1 until end of turn." (Harsh Deceiver)
 *   CR 608.2c, 400.7     "Exile target enchantment. If the exiled card is a God card, search its controller's graveyard, hand, and library for any number of cards with the same
 *                         name as that card and exile them. Then that player shuffles." (Deicide)
 *   CR 701.20a, 201.2    "Reveal the top seven cards of your library, then put those cards on the bottom of your library in any order. If a card named ~ was revealed this way, ~
 *                         deals 7 damage to any target." (Stomping Slabs)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { activatedAbilities, compileCard } from '../../../src/index';
import { act, answer, find, life, pass, scenario } from '../../m3/scenario';
import { card, full, pt } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const zone = (s: GameState, z: 'hand' | 'graveyard' | 'library', p: string): string[] => s.zones[z][p]!.map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort(); // the scenario fills libraries with Plains
const field = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).sort();
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => defOf(s, id)).sort();
const LOG = process.env['EDHH8_LOG'] === '1';
/**
 * Runs the game until the stack is empty and a player has priority. `on` answers a decision or returns undefined for the default: pass priority, pay automatically, keep the order
 * offered, say no, take the fewest objects or options (the first ones offered), the lowest number.
 */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (LOG && p.kind !== 'priority') console.log(p.kind, p.player, (p as { prompt?: string }).prompt, JSON.stringify(p).slice(0, 400));
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const castAt = (s: GameState, name: string, targets: TargetChoice[]): GameState => answer(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), { kind: 'chooseTargets', targets });
const activate = (s: GameState, name: string, n = 0): GameState => { const id = find(s, name, 'battlefield', 'p1'); return act(s, { type: 'activate', player: 'p1', source: id, ability: activatedAbilities(s, s.objects[id]!)[n]!.key }); };
const yes = (p: Pending): DecisionAnswer | undefined => (p.kind === 'yesNo' ? { kind: 'yesNo', yes: true } : undefined);
const allOf = (p: Pending): DecisionAnswer | undefined => (p.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: p.options.slice(0, p.max) } : undefined);

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{3}{R}');
const IMP = card('Test Imp', 'Creature — Imp', '', ['1', '1'], '{B}');

describe('CR 701.9a, 701.9b, 118.12a: "Target player discards a card at random. Then that player discards another card at random unless they pay {1}."', () => {
  const RACK = card('Test Rack', 'Sorcery', 'Target player discards a card at random. Then that player discards another card at random unless they pay {1}.');
  const run = (hand: string[], lands: string[], on?: (p: Pending, s: GameState) => DecisionAnswer | undefined): GameState => drive(castAt(scenario([], { defs: [RACK, BEAR, OGRE, IMP], p1: { hand: ['Test Rack'] }, p2: { hand, battlefield: lands } }), 'Test Rack', [{ kind: 'player', id: 'p2' }]), on);
  it('is full', () => expect(full(RACK)).toBe(true));
  it('the player does not pay: two cards are discarded; the payment is that player\'s choice', () => {
    const asked: string[] = [];
    const s = run(['Test Bear', 'Test Ogre', 'Test Imp'], ['Plains'], (p) => { if (p.kind !== 'priority') asked.push(`${p.kind}:${p.player}`); return undefined; });
    expect(zone(s, 'hand', 'p2').length).toBe(1);
    expect(zone(s, 'graveyard', 'p2').length).toBe(2);
    expect(asked.filter((a) => a.endsWith(':p1'))).toEqual([]); // nothing is asked of the caster
    expect(asked.some((a) => a.endsWith(':p2'))).toBe(true);
  });
  it('the player pays {1}: only the first card is discarded', () => {
    const s = run(['Test Bear', 'Test Ogre', 'Test Imp'], ['Plains'], yes);
    expect(zone(s, 'hand', 'p2').length).toBe(2);
    expect(zone(s, 'graveyard', 'p2').length).toBe(1);
    expect(s.objects[find(s, 'Plains', 'battlefield', 'p2')]!.tapped).toBe(true);
  });
  it('the player cannot pay (no mana): the second card is discarded; with one card in hand only that card is', () => {
    expect(zone(run(['Test Bear', 'Test Ogre', 'Test Imp'], [], yes), 'hand', 'p2').length).toBe(1);
    const one = run(['Test Bear'], []);
    expect(zone(one, 'hand', 'p2')).toEqual([]);
    expect(zone(one, 'graveyard', 'p2')).toEqual(['Test Bear']);
  });
});

describe('CR 118.12, 118.12a, 608.2c: "{0}: Unless you sacrifice a Forest, sacrifice ~ and it deals 4 damage to you."', () => {
  const SPAWN = card('Test Spawn', 'Creature — Spawn', '{0}: Unless you sacrifice a Forest, sacrifice ~ and it deals 4 damage to you.', ['6', '6']);
  const run = (lands: string[], on?: (p: Pending, s: GameState) => DecisionAnswer | undefined): GameState => drive(activate(scenario(['Forest'], { defs: [SPAWN], p1: { battlefield: ['Test Spawn', ...lands] } }), 'Test Spawn'), on);
  it('is full', () => expect(full(SPAWN)).toBe(true));
  it('you sacrifice a Forest: the creature stays and no damage is dealt', () => {
    const s = run(['Forest', 'Plains'], (p) => yes(p) ?? allOf(p));
    expect(field(s, 'p1')).toEqual(['Plains', 'Test Spawn']);
    expect(life(s, 'p1')).toBe(20);
  });
  it('you decline: the creature is sacrificed and deals 4 damage to you (last known information); the Forest stays', () => {
    const s = run(['Forest', 'Plains']);
    expect(field(s, 'p1')).toEqual(['Forest', 'Plains']);
    expect(life(s, 'p1')).toBe(16);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Spawn']);
  });
  it('no Forest to sacrifice (a Plains is not one): both instructions happen', () => {
    const s = run(['Plains'], (p) => yes(p) ?? allOf(p));
    expect(field(s, 'p1')).toEqual(['Plains']);
    expect(life(s, 'p1')).toBe(16);
  });
});

describe('CR 701.20a, 608.2c, 611.2a: "{0}: Reveal the top card of your library. If it\'s a land card, untap ~ and it gets +1/+1 until end of turn."', () => {
  const SEER = card('Test Seer', 'Creature — Spirit', "{0}: Reveal the top card of your library. If it's a land card, untap ~ and it gets +1/+1 until end of turn.", ['1', '4']);
  const run = (library: string[]): GameState => drive(activate(scenario(['Forest'], { defs: [SEER, BEAR], p1: { battlefield: [{ name: 'Test Seer', tapped: true }], library } }), 'Test Seer'));
  it('is full', () => expect(full(SEER)).toBe(true));
  it('a land card on top: the creature itself untaps and is 2/5; the revealed card stays on top of the library', () => {
    const s = run(['Forest']);
    const id = find(s, 'Test Seer', 'battlefield', 'p1');
    expect(s.objects[id]!.tapped).toBe(false);
    expect(pt(s, id)).toBe('2/5');
    expect(defOf(s, s.zones.library['p1']![0]!)).toBe('Forest');
  });
  it('a nonland card on top: nothing happens', () => {
    const s = run(['Test Bear']);
    const id = find(s, 'Test Seer', 'battlefield', 'p1');
    expect(s.objects[id]!.tapped).toBe(true);
    expect(pt(s, id)).toBe('1/4');
  });
});

describe('CR 608.2c, 608.2h, 400.7, 701.23a: "Exile target enchantment. If the exiled card is a God card, search its controller\'s graveyard, hand, and library for any number of cards with the same name as that card and exile them. Then that player shuffles."', () => {
  const SMITE = card('Test Smite', 'Instant', "Exile target enchantment. If the exiled card is a God card, search its controller's graveyard, hand, and library for any number of cards with the same name as that card and exile them. Then that player shuffles.");
  const GOD = card('Test God', 'Legendary Enchantment Creature — God', 'Indestructible', ['5', '5'], '{3}{W}');
  const SHRINE = card('Test Shrine', 'Enchantment', '', undefined, '{2}{W}');
  const run = (target: string, p2: { hand?: string[]; graveyard?: string[]; library?: string[]; battlefield: string[] }, on?: (p: Pending, s: GameState) => DecisionAnswer | undefined): { s: GameState; asked: { player: string; names: string[] }[] } => {
    const s0 = scenario([], { defs: [SMITE, GOD, SHRINE, BEAR], p1: { hand: ['Test Smite'], graveyard: ['Test God'] }, p2 });
    const asked: { player: string; names: string[] }[] = [];
    const s = drive(castAt(s0, 'Test Smite', [{ kind: 'object', id: find(s0, target, 'battlefield', 'p2') }]), (p, g) => {
      if (p.kind === 'chooseObjects') asked.push({ player: p.player, names: p.options.map((id) => defOf(g, id)).sort() });
      return on?.(p, g);
    });
    return { s, asked };
  };
  it('is full', () => expect(full(SMITE)).toBe(true));
  it('a God card: you search that player\'s graveyard, hand and library and may exile every card with its name; your own card with that name is not touched', () => {
    const { s, asked } = run('Test God', { battlefield: ['Test God'], hand: ['Test God', 'Test Bear'], graveyard: ['Test God'], library: ['Test God', 'Test Shrine'] }, allOf);
    expect(asked.every((a) => a.player === 'p1')).toBe(true);
    expect(asked.flatMap((a) => a.names).filter((n) => n === 'Test God').length).toBe(3);
    expect(exiled(s)).toEqual(['Test God', 'Test God', 'Test God', 'Test God']);
    expect(zone(s, 'hand', 'p2')).toEqual(['Test Bear']);
    expect(zone(s, 'graveyard', 'p2')).toEqual([]);
    expect(zone(s, 'library', 'p2')).toEqual(['Test Shrine']);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test God', 'Test Smite']);
  });
  it('"any number": you may leave the other cards where they are', () => {
    const { s } = run('Test God', { battlefield: ['Test God'], hand: ['Test God'], graveyard: ['Test God'] });
    expect(exiled(s)).toEqual(['Test God']);
    expect(zone(s, 'hand', 'p2')).toEqual(['Test God']);
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test God']);
  });
  // review: the question and the name are those of the CARD in exile (CR 400.7, 712.8a), not of the permanent as it last existed
  const dfc = (front: string, frontType: string, back: string, backType: string) => compileCard({ name: `${front} // ${back}`, layout: 'modal_dfc', cmc: 1, type_line: `${frontType} // ${backType}`, colors: [], color_identity: [], keywords: [],
    card_faces: [{ name: front, mana_cost: '{1}', type_line: frontType, oracle_text: '', colors: [], ...(frontType.includes('Creature') ? { power: '3', toughness: '3' } : {}) }, { name: back, mana_cost: '{2}', type_line: backType, oracle_text: '', colors: [], ...(backType.includes('Creature') ? { power: '3', toughness: '3' } : {}) }] } as never);
  const runDfc = (def: ReturnType<typeof dfc>): GameState => {
    const s0 = scenario([], { defs: [SMITE, def], p1: { hand: ['Test Smite'] }, p2: { battlefield: [{ name: def.name, face: 1 }], hand: [def.name], graveyard: [def.name] } });
    return drive(castAt(s0, 'Test Smite', [{ kind: 'object', id: find(s0, def.name, 'battlefield', 'p2') }]), allOf);
  };
  it('a two-faced card with its back face up: the card in exile is its front face. A God only on the back: no search', () => {
    const def = dfc('Test Front', 'Enchantment', 'Test Backgod', 'Enchantment Creature — God');
    const s = runDfc(def);
    expect(exiled(s)).toEqual([def.name]);
    expect(zone(s, 'hand', 'p2')).toEqual([def.name]);
    expect(zone(s, 'graveyard', 'p2')).toEqual([def.name]);
  });
  it('a God on the front, a plain enchantment on the back face up: the card in exile is a God card, and the cards with ITS name are found and exiled', () => {
    const def = dfc('Test Frontgod', 'Legendary Creature — God', 'Test Bridge', 'Legendary Enchantment');
    const s = runDfc(def);
    expect(exiled(s)).toEqual([def.name, def.name, def.name]);
    expect(zone(s, 'hand', 'p2')).toEqual([]);
    expect(zone(s, 'graveyard', 'p2')).toEqual([]);
  });
  it('not a God card: the enchantment is exiled and nothing is searched', () => {
    const { s, asked } = run('Test Shrine', { battlefield: ['Test Shrine'], hand: ['Test Shrine'], graveyard: ['Test Shrine'] }, allOf);
    expect(asked).toEqual([]);
    expect(exiled(s)).toEqual(['Test Shrine']);
    expect(zone(s, 'hand', 'p2')).toEqual(['Test Shrine']);
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test Shrine']);
  });
});

describe('CR 701.20a, 608.2c, 201.2, 401.4: "Reveal the top seven cards of your library, then put those cards on the bottom of your library in any order. If a card named ~ was revealed this way, ~ deals 7 damage to any target."', () => {
  const SLAB = card('Test Slab', 'Sorcery', 'Reveal the top seven cards of your library, then put those cards on the bottom of your library in any order. If a card named Test Slab was revealed this way, Test Slab deals 7 damage to any target.');
  const run = (library: string[]): GameState => drive(castAt(scenario([], { defs: [SLAB, BEAR, OGRE], p1: { hand: ['Test Slab'], library } }), 'Test Slab', [{ kind: 'player', id: 'p2' }]));
  it('is full', () => expect(full(SLAB)).toBe(true));
  it('a card with the spell\'s name among the seven: 7 damage to the target; the seven cards are on the bottom', () => {
    const s = run(['Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Slab', 'Test Ogre']);
    expect(life(s, 'p2')).toBe(13);
    const lib = s.zones.library['p1']!.map((id) => defOf(s, id));
    expect(lib[0]).toBe('Test Ogre');
    expect(lib.slice(-7).sort()).toEqual(['Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Slab']);
  });
  it('the card with that name is the eighth card (not revealed): no damage; the spell itself in its owner\'s graveyard does not count', () => {
    const s = run(['Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Ogre', 'Test Slab']);
    expect(life(s, 'p2')).toBe(20);
    expect(defOf(s, s.zones.library['p1']![0]!)).toBe('Test Slab');
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Slab']);
  });
});
