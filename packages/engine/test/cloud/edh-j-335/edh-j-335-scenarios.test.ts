/**
 * Round edh-j-335: the readings it added, played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Alice (p1) is the active player. The CR cites are from memory: unverified.
 *
 *   CR 701.3a-b, 303.4f, 608.2d  "attach to it any number of Auras on the battlefield" and "you may put onto the battlefield attached to it any number of Aura cards that could
 *                                enchant it from your graveyard and/or hand" (Bruna, Light of Alabaster): two independent choices of any number
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, pass, put, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');

const WARDEN = card('Test Aura Warden', 'Creature — Human Cleric', 'When this creature enters, you may attach to it any number of Auras on the battlefield and you may put onto the battlefield attached to it any number of Aura cards that could enchant it from your graveyard and/or hand.', ['2', '2']);
const OTHER = card('Test Bystander', 'Creature — Bear', '', ['1', '1']);
const AURA = card('Test Blessing', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.');
const LAND_AURA = card('Test Land Aura', 'Enchantment — Aura', 'Enchant land\nEnchanted land has "{T}: Add {G}."');
const DEFS = [WARDEN, OTHER, AURA, LAND_AURA];

/** Cast the Warden; answer each "you may" with `mays`, each object choice with the next list of `picks`. */
function play(s0: GameState, mays: boolean[], picks: (ObjectId[] | 'all')[]): { s: GameState; asked: number[] } {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Aura Warden', 'hand') });
  const asked: number[] = [];
  for (let guard = 0; guard < 40; guard++) {
    if (s.pending && s.pending.kind !== 'priority') {
      const p = s.pending;
      if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: mays.shift() ?? false });
      else if (p.kind === 'chooseObjects') {
        const options = (p as unknown as { options: ObjectId[] }).options;
        asked.push(options.length);
        const pk = picks.shift() ?? [];
        s = answer(s, { kind: 'chooseObjects', ids: pk === 'all' ? options : pk });
      } else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
      else break;
    } else if (s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return { s, asked };
}
const attachedTo = (s: GameState, id: ObjectId): string | null => (s.objects[id]?.attachedTo as string | undefined) ?? null;
const onBattlefield = (s: GameState, defId: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId);
const wardenOf = (s: GameState): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Aura Warden')!;

function game(setup: (s: GameState) => void): GameState {
  const s = scenario(['Forest'], { defs: DEFS, p1: { hand: ['Test Aura Warden'], battlefield: ['Forest'] } });
  setup(s);
  return s;
}
/** An Aura on the battlefield attached to the Bystander (unattached Auras are put into the graveyard, CR 704.5m). */
function withAura(s: GameState, name: string, host: ObjectId): ObjectId {
  const a = put(s, 'p1', 'battlefield', name);
  s.objects[a]!.attachedTo = host;
  return a;
}

describe('Bruna: "attach to it any number of Auras on the battlefield and you may put onto the battlefield attached to it any number of Aura cards that could enchant it from your graveyard and/or hand"', () => {
  it('the card is fully automated', () => {
    expect(full(WARDEN), JSON.stringify(WARDEN.automation)).toBe(true);
  });
  it('moves an Aura on the battlefield onto it and puts Aura cards from the graveyard and the hand onto it', () => {
    let aura = '';
    let gy = '';
    let hand = '';
    const s0 = game((s) => {
      const b = put(s, 'p1', 'battlefield', 'Test Bystander');
      aura = withAura(s, 'Test Blessing', b);
      gy = put(s, 'p1', 'graveyard', 'Test Blessing');
      hand = put(s, 'p1', 'hand', 'Test Blessing');
    });
    const { s } = play(s0, [true, true], ['all', 'all']);
    const w = wardenOf(s);
    expect(attachedTo(s, aura)).toBe(w);
    const blessings = onBattlefield(s, 'Test Blessing');
    expect(blessings).toHaveLength(3); // the one that was in play, the graveyard's and the hand's (new objects, CR 400.7)
    for (const b of blessings) expect(attachedTo(s, b)).toBe(w);
    expect(s.objects[gy]?.zone === 'battlefield').toBe(false);
    expect(s.objects[hand]?.zone === 'battlefield').toBe(false);
  });
  it('negative: an Aura card that cannot enchant a creature is not offered and stays where it is', () => {
    let land = '';
    const s0 = game((s) => {
      land = put(s, 'p1', 'graveyard', 'Test Land Aura');
      put(s, 'p1', 'graveyard', 'Test Blessing');
    });
    const { s } = play(s0, [true], ['all']); // (with no Aura in play the first "you may" is not asked)
    expect(onBattlefield(s, 'Test Blessing')).toHaveLength(1);
    expect(onBattlefield(s, 'Test Land Aura')).toHaveLength(0);
    expect(s.objects[land]!.zone).toBe('graveyard');
  });
  it('negative: declining the first "you may" leaves the Aura where it was, and the second choice is still its own', () => {
    let aura = '';
    let b = '';
    let gy = '';
    const s0 = game((s) => {
      b = put(s, 'p1', 'battlefield', 'Test Bystander');
      aura = withAura(s, 'Test Blessing', b);
      gy = put(s, 'p1', 'graveyard', 'Test Blessing');
    });
    const { s } = play(s0, [false, true], ['all']);
    expect(attachedTo(s, aura)).toBe(b);
    const mine = onBattlefield(s, 'Test Blessing').filter((id) => id !== aura);
    expect(mine).toHaveLength(1);
    expect(attachedTo(s, mine[0]!)).toBe(wardenOf(s));
    expect(s.objects[gy]?.zone === 'battlefield').toBe(false);
  });
  it('negative: choosing none of the Auras moves nothing', () => {
    let aura = '';
    let b = '';
    const s0 = game((s) => {
      b = put(s, 'p1', 'battlefield', 'Test Bystander');
      aura = withAura(s, 'Test Blessing', b);
      put(s, 'p1', 'hand', 'Test Blessing');
    });
    const { s } = play(s0, [true, true], [[], []]);
    expect(attachedTo(s, aura)).toBe(b);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Blessing')).toHaveLength(1);
  });
  it('an Aura card in the opponent\'s graveyard is not offered', () => {
    const s0 = game((s) => { put(s, 'p2', 'graveyard', 'Test Blessing'); });
    const { s } = play(s0, [true], ['all']);
    expect(onBattlefield(s, 'Test Blessing')).toHaveLength(0);
  });
});
