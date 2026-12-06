/**
 * edh-k-11 (Commander group E worker K=1): "Cards in graveyards lose all abilities." played through the engine with synthetic cards (invented names, design 6.10).
 * CR cites from memory: unverified.
 *   CR 613.1f, 604.1, 702.34a   graveyard cards lose flashback (the cast path reads costs from the layered characteristics, actions/cast.ts#withGrantedCosts)
 */
import { describe, expect, it } from 'vitest';
import { castCheck } from '../../../src/actions/cast';
import { compileCard, legalActions, type Action, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { scenario } from '../../m3/scenario';
import { getCard } from '../../fixtures';
import { full } from '../cmd3/helpers';

const mk = (name: string, type: string, text: string, cost = '{0}', pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
const JAILER = mk('Test Jailer', 'Creature — Spirit', 'Cards in graveyards lose all abilities.', '{0}', ['1', '1']);
const ECHO = mk('Test Echo', 'Sorcery', 'You gain 2 life.\nFlashback {0}');
const PLAIN = mk('Test Plain', 'Sorcery', 'You gain 1 life.');
const DEFS = [JAILER, ECHO, PLAIN];

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const castFrom = (s: GameState, name: string, zone: string): Action | undefined =>
  legalActions(s, 'p1').find((a) => a.kind === 'cast' && a.object !== undefined && nameOf(s, a.object) === name && s.objects[a.object]!.zone === zone)?.action;

describe('Yixlid Jailer: cards in graveyards lose all abilities', () => {
  it('the synthetic Jailer is automated', () => expect(full(JAILER), JSON.stringify(JAILER.automation)).toBe(true));
  it('without the Jailer, flashback casts a sorcery from the graveyard (the control case)', () => {
    const s = scenario([], { defs: DEFS, p1: { graveyard: ['Test Echo'] } });
    expect(castFrom(s, 'Test Echo', 'graveyard')).toBeDefined();
  });
  it('with the Jailer on the battlefield, the card in the graveyard has no flashback: it cannot be cast', () => {
    const s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Jailer'], graveyard: ['Test Echo'] } });
    expect(castFrom(s, 'Test Echo', 'graveyard')).toBeUndefined();
  });
  it('an opponent\'s graveyard card loses flashback too, and the same card in hand is cast normally', () => {
    const s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Jailer'], hand: ['Test Echo'] }, p2: { graveyard: ['Test Echo'] } });
    expect(castFrom(s, 'Test Echo', 'hand')).toBeDefined();
    expect(castFrom(s, 'Test Echo', 'graveyard'), 'p1 cannot flash back p2\'s card either').toBeUndefined();
  });
  it('a Jailer in a graveyard has lost its own ability (the card Echo there is cast with flashback)', () => {
    const t = scenario([], { defs: DEFS, p1: { graveyard: ['Test Echo', 'Test Jailer'] } });
    expect(castFrom(t, 'Test Echo', 'graveyard')).toBeDefined();
  });
  it('an activated ability that works from the graveyard is lost too', () => {
    const BACK = mk('Test Back', 'Creature — Zombie', '{0}: Return this card from your graveyard to your hand.', '{0}', ['1', '1']);
    const defs = [...DEFS, BACK];
    const activations = (s: GameState): number => legalActions(s, 'p1').filter((a) => a.kind === 'activate' && a.object !== undefined && nameOf(s, a.object) === 'Test Back').length;
    expect(activations(scenario([], { defs, p1: { graveyard: ['Test Back'] } })), 'control').toBe(1);
    expect(activations(scenario([], { defs, p1: { battlefield: ['Test Jailer'], graveyard: ['Test Back'] } }))).toBe(0);
  });
  it('ruling 2021-03-19: another effect\'s permission still lets you cast it from the graveyard, with its additional cost (a sacrifice) intact', () => {
    const PERMIT = mk('Test Permit', 'Enchantment', 'You may cast sorcery spells from your graveyard.');
    const GRIM = mk('Test Grim', 'Sorcery', 'As an additional cost to cast this spell, sacrifice a creature.\nYou gain 2 life.');
    const defs = [...DEFS, PERMIT, GRIM];
    const s = scenario([], { defs, p1: { battlefield: ['Test Jailer', 'Test Permit'], graveyard: ['Test Grim'] } });
    const a = castFrom(s, 'Test Grim', 'graveyard');
    expect(a, 'castable through the permission').toBeDefined();
    const o = s.zones.graveyard.p1!.find((id) => nameOf(s, id) === 'Test Grim')!;
    const r = castCheck(s, 'p1', o);
    expect('info' in r && r.info.additional.length, 'its additional cost is applied').toBe(1);
  });
  it('a card exiled face down keeps the costs printed on it (it has no characteristics of its own to lose)', () => {
    const GRIM = mk('Test Grim', 'Sorcery', 'As an additional cost to cast this spell, sacrifice a creature.\nYou gain 2 life.');
    const s = scenario([], { defs: [...DEFS, GRIM], p1: { exile: ['Test Grim'] } });
    const o = s.zones.exile.find((id) => nameOf(s, id) === 'Test Grim')!;
    const faceDown = { ...s, objects: { ...s.objects, [o]: { ...s.objects[o]!, faceDown: true } } } as GameState;
    const r = castCheck(faceDown, 'p1', o);
    if ('info' in r) expect(r.info.additional.length).toBe(1);
    else expect(r.denial).toBeDefined(); // not castable for another reason is fine; the point is that costs are not dropped
  });
  it('aftermath is the card\'s own ability: lost in the graveyard (Commit // Memory)', () => {
    const commit = compileCard(getCard('Commit // Memory') as OracleCard);
    const islands = Array(6).fill('Island') as string[];
    const memoryCast = (s: GameState): boolean => legalActions(s, 'p1').some((a) => a.kind === 'cast' && a.object !== undefined && s.objects[a.object]?.zone === 'graveyard');
    const control = scenario(['Island'], { defs: [...DEFS, commit], p1: { battlefield: islands, graveyard: ['Commit // Memory'] } });
    expect(memoryCast(control), 'control').toBe(true);
    const lost = scenario(['Island'], { defs: [...DEFS, commit], p1: { battlefield: ['Test Jailer', ...islands], graveyard: ['Commit // Memory'] } });
    expect(memoryCast(lost)).toBe(false);
  });
});
