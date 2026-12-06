/**
 * Round edh-j-402: "return any number of Aura cards that were attached to it from your graveyard to the battlefield attached to target creature, then attach any
 * number of Equipment that were attached to it to that creature" (Cass, Hand of Vengeance), played through the engine with synthetic cards (invented names,
 * design 6.10), compiled by the game's default compiler. Alice (p1) is the active player. CR cites from memory: unverified.
 *
 *   CR 400.7, 603.10a, 303.4f, 301.5  the Aura cards that went to the graveyard with the creature are the cards the creature had attached as it died
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, pass, put, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');

const AVENGER = card('Test Avenger', 'Creature — Human', 'When this creature dies, return any number of Aura cards that were attached to it from your graveyard to the battlefield attached to target creature, then attach any number of Equipment that were attached to it to that creature.', ['2', '2']);
const BYSTANDER = card('Test Bystander', 'Creature — Bear', '', ['1', '1']);
const AURA = card('Test Blessing', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.');
const AURA2 = card('Test Curse', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets -1/-0.');
const SWORD = card('Test Sword', 'Artifact — Equipment', 'Equipped creature gets +1/+1.\nEquip {1}');
const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
const DEFS = [AVENGER, BYSTANDER, AURA, AURA2, SWORD, SMITE];

const attachedTo = (s: GameState, id: ObjectId): string | null => (s.objects[id]?.attachedTo as string | undefined) ?? null;
const onBattlefield = (s: GameState, defId: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId);
const inGraveyard = (s: GameState, defId: string): ObjectId[] => (s.zones.graveyard as unknown as Record<string, ObjectId[]>).p1!.filter((id) => s.objects[id]!.defId === defId);

/** The Avenger carries `attached`; it is destroyed; each choice is answered from `picks`. */
function play(attached: string[], picks: (ObjectId[] | 'all')[], extraGraveyard: string[] = []): { s: GameState; bystander: ObjectId } {
  const s0 = scenario(['Forest'], { defs: DEFS, p1: { hand: ['Test Smite'], battlefield: ['Forest'] } });
  const avenger = put(s0, 'p1', 'battlefield', 'Test Avenger');
  const bystander = put(s0, 'p1', 'battlefield', 'Test Bystander');
  for (const n of attached) {
    const a = put(s0, 'p1', 'battlefield', n);
    s0.objects[a]!.attachedTo = avenger;
  }
  for (const n of extraGraveyard) put(s0, 'p1', 'graveyard', n);
  let asked = 0;
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Smite', 'hand') });
  for (let guard = 0; guard < 40; guard++) {
    if (s.pending && s.pending.kind !== 'priority') {
      const p = s.pending;
      if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseTargets') {
        s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object' as const, id: asked++ === 0 ? avenger : bystander }] });
      } else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (p.kind === 'chooseObjects') {
        const options = (p as unknown as { options: ObjectId[] }).options;
        const pk = picks.shift() ?? [];
        s = answer(s, { kind: 'chooseObjects', ids: pk === 'all' ? options : pk });
      } else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
      else break;
    } else if (s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return { s, bystander };
}

describe('Cass-style return: Aura cards that were attached to the creature as it died', () => {
  it('compiles to a fully automated card', () => {
    expect(full(AVENGER)).toBe(true);
  });
  it('the Aura that was attached comes back attached to the target; the Equipment is attached to it too', () => {
    const { s, bystander } = play(['Test Blessing', 'Test Sword'], ['all', 'all']);
    const auras = onBattlefield(s, 'Test Blessing');
    expect(auras).toHaveLength(1);
    expect(attachedTo(s, auras[0]!)).toBe(bystander);
    const swords = onBattlefield(s, 'Test Sword');
    expect(swords).toHaveLength(1);
    expect(attachedTo(s, swords[0]!)).toBe(bystander);
    expect(inGraveyard(s, 'Test Blessing')).toHaveLength(0);
  });
  it('any number: choosing none leaves the Aura card in the graveyard', () => {
    const { s } = play(['Test Blessing'], [[], []]);
    expect(onBattlefield(s, 'Test Blessing')).toHaveLength(0);
    expect(inGraveyard(s, 'Test Blessing')).toHaveLength(1);
  });
  it('negative: an Aura card that was already in the graveyard, never attached to it, is not offered', () => {
    const { s } = play(['Test Blessing'], ['all', 'all'], ['Test Curse']);
    expect(onBattlefield(s, 'Test Curse')).toHaveLength(0);
    expect(inGraveyard(s, 'Test Curse')).toHaveLength(1);
    expect(onBattlefield(s, 'Test Blessing')).toHaveLength(1);
  });
});
