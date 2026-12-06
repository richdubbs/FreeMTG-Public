/**
 * edh-j-672: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). Each test is named after the
 * rule it checks, with its negative case. CR cites are from memory: unverified.
 *
 *   CR 118.12, 608.2d, 508.1d, 603.7  "{3}, {T}: Choose target non-Wall creature the active player has controlled continuously since the beginning of the turn. That player may pay {X}, where
 *                                       X is that creature's mana value. If they don't pay, the creature attacks this turn if able, and at the beginning of the next end step, destroy it
 *                                       if it didn't attack this turn. Activate only before attackers are declared." (an artifact that makes the active player pay or attack)
 *   CR 118.12, 608.2d                  "Target opponent may pay {2}. If they don't pay, you draw a card." ("If they don't pay" says "If they don't")
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { answer, find, pass, scenario } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
import { activate, drive, nameOf, target } from '../../m5/cr-examples/helpers';

function mk(name: string, type: string, text: string, p?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const WHISTLE_TEXT = '{3}, {T}: Choose target non-Wall creature the active player has controlled continuously since the beginning of the turn. That player may pay {X}, where X is that creature\'s mana value. If they don\'t pay, the creature attacks this turn if able, and at the beginning of the next end step, destroy it if it didn\'t attack this turn. Activate only before attackers are declared.';

describe('CR 118.12, 608.2d, 508.1d, 603.7: the active player pays the creature\'s mana value or it must attack', () => {
  const WHISTLE = mk('Test Whistle', 'Artifact', WHISTLE_TEXT, undefined, '{0}');
  const BEAR = mk('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
  const SLOTH = mk('Test Sloth', 'Creature — Sloth', 'Defender', ['0', '4'], '{1}{G}');
  const WALL = mk('Test Wall', 'Creature — Wall', '', ['0', '4'], '{1}{G}');
  const FOE = mk('Test Foe', 'Creature — Orc', '', ['2', '2'], '{1}{G}');
  const FOREST = mk('Forest', 'Basic Land — Forest', '{T}: Add {G}.');
  const DEFS = [WHISTLE, BEAR, SLOTH, WALL, FOE, FOREST];
  it('is automated', () => expect(full(WHISTLE)).toBe(true));

  const start = (): GameState => scenario([], { defs: DEFS, p1: { battlefield: ['Test Whistle', 'Test Bear', 'Test Sloth', 'Test Wall', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'] }, p2: { battlefield: ['Test Foe'] } });
  const alive = (s: GameState, n: string): boolean => s.zones.battlefield.some((x) => nameOf(s, x) === n);

  it('only a non-Wall creature the active player controls can be chosen', () => {
    const s = start();
    const bearId = find(s, 'Test Bear', 'battlefield');
    const wallId = find(s, 'Test Wall', 'battlefield');
    const foeId = find(s, 'Test Foe', 'battlefield');
    const t = activate(s, find(s, 'Test Whistle', 'battlefield'));
    expect(t.pending?.kind).toBe('chooseTargets');
    const legal = JSON.stringify(t.pending);
    expect(legal).toContain(bearId);
    expect(legal).not.toContain(wallId);
    expect(legal).not.toContain(foeId);
  });

  function run(opts: { pay: boolean; attack: boolean; who?: string }): GameState {
    let s = start();
    const bearId = find(s, opts.who ?? 'Test Bear', 'battlefield');
    s = activate(s, find(s, 'Test Whistle', 'battlefield'), [target(bearId)]);
    for (let i = 0; i < 30 && s.zones.stack.length > 0; i++) {
      s = pass(s);
      while (s.pending && s.pending.kind !== 'priority') {
        if (s.pending.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: opts.pay });
        else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
        else s = drive(s);
      }
    }
    s = toDeclareAttackers(s);
    s = declareAttackers(s, opts.attack ? [[bearId]] : []);
    for (let i = 0; i < 80 && s.turn.step !== 'cleanup' && s.turn.number === 1; i++) {
      if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (s.pending?.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
      else s = pass(s);
    }
    return s;
  }
  it('paid: the creature is not forced to attack and survives the end step', () => {
    const s = run({ pay: true, attack: false, who: 'Test Sloth' });
    expect(alive(s, 'Test Sloth')).toBe(true);
  });
  it('not paid, and it could not attack (negative case): it is destroyed at the beginning of the next end step', () => {
    const s = run({ pay: false, attack: false, who: 'Test Sloth' });
    expect(alive(s, 'Test Sloth')).toBe(false);
  });
  it('not paid, and it attacked: it survives', () => {
    const s = run({ pay: false, attack: true });
    expect(alive(s, 'Test Bear')).toBe(true);
  });
});

describe('CR 118.12, 608.2d: "If they don\'t pay" after "[Player] may pay"', () => {
  const SPELL = mk('Test Toll', 'Instant', 'Target opponent may pay {2}. If they don\'t pay, you draw a card.');
  it('is automated', () => expect(full(SPELL)).toBe(true));
  it('the same JSON as "If they don\'t"', () => {
    const other = mk('Test Toll Two', 'Instant', 'Target opponent may pay {2}. If they don\'t, you draw a card.');
    expect(JSON.stringify(SPELL.faces).replace(/Test Toll/g, 'X')).toBe(JSON.stringify(other.faces).replace(/Test Toll Two/g, 'X').replace(/If they don't,/g, "If they don't pay,"));
  });
  it('is refused after another instruction (negative case)', () => {
    expect(full(mk('Test Toll Three', 'Instant', 'Target opponent may discard a card. If they don\'t pay, you draw a card.'))).toBe(false);
  });
});
