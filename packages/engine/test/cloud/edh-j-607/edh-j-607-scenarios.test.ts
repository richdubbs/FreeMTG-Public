/**
 * edh-j-607: "Creature spells you cast have sticker kicker {1}." (the Wicker Picker wording) played through the engine with synthetic cards, in a four-player game.
 *
 *   CR 601.2b, 601.2f   the optional additional cost is offered as the spell is cast and paid with the rest of the cost; declining it pays nothing extra
 *   CR 107.17, 123.3    paying it: you get a ticket counter, then you may put a sticker on the spell; the sticker costs tickets
 *   CR 604.1, 613.1f    the grant is a static ability: only creature spells its controller casts, and only while it is on the battlefield
 */
import { describe, expect, it } from 'vitest';
import { getChars, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';
import type { PlayerSticker } from '../../../src/types/state';

const inHand = (s: GameState, name: string, p: PlayerId = 'p1'): ObjectId => (s.zones.hand[p] ?? []).find((id) => s.objects[id]!.defId === name)!;
const onBf = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.defId === name)!;
const tickets = (s: GameState, p = 0): number => s.players[p]!.counters['ticket'] ?? 0;
const pt = (s: GameState, id: ObjectId): string => `${getChars(s, id)!.power}/${getChars(s, id)!.toughness}`;

interface Script { yes?: boolean; extra?: boolean; asked?: string[]; prompts?: string[] }
/** Answers what is asked (yes/no to every question) and passes priority until the stack is empty. */
function run(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  for (let i = 0; i < 400; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    sc.prompts?.push(`${p.kind}: ${p.prompt}`);
    let a: DecisionAnswer | undefined;
    if (p.kind === 'chooseTargets') a = { kind: 'chooseTargets', targets: [] } as DecisionAnswer;
    else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: /sticker kicker|additional/i.test(p.prompt) ? sc.extra ?? true : sc.yes ?? true };
    else if (p.kind === 'chooseOption') {
      const opts = (p as unknown as { options: { id: string }[] }).options;
      sc.asked?.push(...opts.map((o) => o.id));
      a = { kind: 'chooseOption', ids: [opts[0]!.id] };
    } else if (p.kind === 'order') a = { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) };
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
    s = manswer(s, a);
  }
  return s;
}
const cast = (s: GameState, name: string, sc: Script = {}, p: PlayerId = 'p1'): GameState => run(mact(s, { type: 'cast', player: p, card: inHand(s, name, p) }), sc);

const BIG: PlayerSticker = { id: 'big', text: '5/5', kind: 'powerToughness', power: 5, toughness: 5 };
const WICKER = card('Test Wicker Picker', 'Artifact', 'Creature spells you cast have sticker kicker {1}.');
const BEAR = card('Test Kicker Bear', 'Creature — Bear', '', ['2', '2'], '{1}');
const BOLT = card('Test Kicker Charm', 'Sorcery', 'You gain 1 life.', undefined, '{0}');

const game = (stickers: PlayerSticker[] = [BIG], bf: string[] = ['Test Wicker Picker', 'Plains', 'Plains', 'Plains']): GameState => mpScenario({
  defs: [WICKER, BEAR, BOLT],
  zones: { p1: { hand: ['Test Kicker Bear', 'Test Kicker Charm'], battlefield: bf }, p2: { battlefield: ['Plains', 'Plains'] } },
  setup: (x) => { x.players[0]!.stickers = stickers.map((y) => ({ ...y })); },
});

describe('edh-j-607: Creature spells you cast have sticker kicker {1}.', () => {
  it('compiles full, as a granted keyword with its cost', () => {
    expect(full(WICKER)).toBe(true);
    expect(JSON.stringify(WICKER.faces[0]!.abilities)).toContain('"keyword":"sticker kicker"');
  });

  it('CR 601.2b, 107.17, 123.3: paying the extra {1} gives a ticket and a sticker on the creature, which keeps it on the battlefield', () => {
    const s0 = game();
    const prompts: string[] = [];
    const s = cast(s0, 'Test Kicker Bear', { prompts });
    expect(prompts.some((x) => /sticker kicker|additional/i.test(x))).toBe(true);
    const bear = onBf(s, 'Test Kicker Bear');
    expect(bear).toBeDefined();
    expect(tickets(s)).toBe(1);
    expect(pt(s, bear)).toBe('5/5');
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Plains' && s.objects[id]!.tapped).length).toBe(2);
  });

  it('CR 601.2b: declining the additional cost pays only the mana cost and gives nothing', () => {
    const s = cast(game(), 'Test Kicker Bear', { extra: false });
    const bear = onBf(s, 'Test Kicker Bear');
    expect(tickets(s)).toBe(0);
    expect(pt(s, bear)).toBe('2/2');
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Plains' && s.objects[id]!.tapped).length).toBe(1);
  });

  it('CR 123.3: with no sticker to put, the ticket is still gained and the creature stays as it was', () => {
    const s = cast(game([]), 'Test Kicker Bear');
    expect(tickets(s)).toBe(1);
    expect(pt(s, onBf(s, 'Test Kicker Bear'))).toBe('2/2');
  });

  it('CR 604.1: a noncreature spell has no sticker kicker', () => {
    const prompts: string[] = [];
    const s = cast(game(), 'Test Kicker Charm', { prompts });
    expect(tickets(s)).toBe(0);
    expect(prompts.some((x) => /sticker kicker/i.test(x))).toBe(false);
  });

  it('CR 604.1: without the artifact on the battlefield a creature spell has no sticker kicker', () => {
    const s = cast(game([BIG], ['Plains', 'Plains', 'Plains']), 'Test Kicker Bear');
    expect(tickets(s)).toBe(0);
    expect(pt(s, onBf(s, 'Test Kicker Bear'))).toBe('2/2');
  });

  it('CR 604.1: an opponent\'s Wicker Picker does not give it to my creature spells', () => {
    const s0 = mpScenario({
      defs: [WICKER, BEAR],
      zones: { p1: { hand: ['Test Kicker Bear'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Test Wicker Picker'] } },
      setup: (x) => { x.players[0]!.stickers = [{ ...BIG }]; },
    });
    const prompts: string[] = [];
    const s = cast(s0, 'Test Kicker Bear', { prompts });
    expect(tickets(s)).toBe(0);
    expect(pt(s, onBf(s, 'Test Kicker Bear'))).toBe('2/2');
    expect(prompts.some((x) => /sticker kicker|additional/i.test(x))).toBe(false);
  });
});
