/**
 * A token copy that leaves the battlefield ceases to exist (CR 111.7, 704.5d). Its log line says "(token copy)", so it is not read as the card it copied
 * leaving: after the legend rule keeps the card Krenko, "Krenko, Mob Boss ceases to exist" would name the one still on the battlefield.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, findAll, legal, pass, scenario } from '../m3/scenario';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const ANGEL = card('Serra Angel', 'Creature — Angel', 'Flying\nVigilance', '{3}{W}{W}', ['4', '4']);
const COUNTERPART = card('Cackling Counterpart', 'Instant', "Create a token that's a copy of target creature you control.", '{1}{U}{U}');
const BLADE = card('Doom Blade', 'Instant', 'Destroy target nonblack creature.', '{1}{B}');
const lines = (s: GameState): string[] => s.log.map((l) => l.text);

function cast(s: GameState, spell: string, target: string): GameState {
  s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } as DecisionAnswer);
    else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else break;
  }
  for (let i = 0; i < 12 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('a token copy that ceases to exist is named as a token copy', () => {
  it('CR 704.5d: "Serra Angel (token copy) ceases to exist", while the card Serra Angel stays', () => {
    let s = scenario(['Island', 'Swamp'], { p1: { battlefield: ['Serra Angel', ...Array(3).fill('Island'), ...Array(2).fill('Swamp')], hand: ['Cackling Counterpart', 'Doom Blade'] }, defs: [ANGEL, COUNTERPART, BLADE] });
    s = cast(s, 'Cackling Counterpart', find(s, 'Serra Angel', 'battlefield', 'p1'));
    const token = findAll(s, 'Serra Angel', 'battlefield', 'p1').find((id) => s.objects[id]!.kind === 'token')!;
    const n = s.log.length;
    s = cast(s, 'Doom Blade', token);
    const after = lines(s).slice(n);
    expect(after).toContain("Serra Angel (token copy) ceases to exist (a token can't stay outside the battlefield).");
    expect(after.some((l) => /^Serra Angel ceases to exist/.test(l))).toBe(false);
    expect(findAll(s, 'Serra Angel', 'battlefield', 'p1')).toHaveLength(1);
  });

  it('CR 704.5d: a Kiki-Jiki token sacrificed at the end step: "Grizzly Bears (token copy) ceases to exist"', () => {
    let s = scenario(['Mountain', 'Grizzly Bears'], { defs: [indexCard('Kiki-Jiki, Mirror Breaker')], p1: { battlefield: ['Mountain', 'Grizzly Bears', 'Kiki-Jiki, Mirror Breaker'] } });
    const kiki = find(s, 'Kiki-Jiki, Mirror Breaker', 'battlefield', 'p1');
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s = act(s, legal(s, 'p1', 'activate').find((a) => a.object === kiki && !a.isMana)!.action);
    const n = s.log.length;
    for (let i = 0; i < 300 && s.turn.number === 1; i++) {
      const d = s.pending as { kind: string; player: string } | undefined;
      if (!d) break;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] } as DecisionAnswer);
      else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer);
      else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player } as never);
      else s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    }
    const after = lines(s).slice(n);
    expect(after).toContain("Grizzly Bears (token copy) ceases to exist (a token can't stay outside the battlefield).");
  });
});
