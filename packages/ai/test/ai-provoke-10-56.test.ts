/**
 * Provoke (CR 702.39a): "you may have target creature defending player controls untap and block this creature if able". The computer uses it when the
 * forced block is good for its attacker (the blocker dies and the attacker lives: first strike, more power), and aims it at such a creature; it
 * declines when the forced block would only cost it the attacker or soak up its damage (a wall).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

/** The bot (p1) plays its turn 1 with these creatures; the other side (p2) blocks as the computer would. Returns the provoke log lines and the bot's attackers. */
function provokeTurn(mine: string[], theirs: string[]): { lines: string[]; attackers: string[] } {
  const names = [...new Set([...mine, ...theirs, 'Plains'])];
  let s: GameState = scenario(names.filter((n) => FIXTURE.has(n)), { defs: names.filter((n) => !FIXTURE.has(n)).map(indexCard), stops: AI_STOPS, p1: { battlefield: mine }, p2: { battlefield: theirs } });
  const nm = (id: string): string => s.defs[s.objects[id]!.defId]!.name;
  const attackers: string[] = [];
  for (let i = 0; i < 200 && !s.result && s.turn.number <= 1; i++) {
    const d = s.pending!;
    if (d.player === 'p1') {
      const v = viewFor(s, 'p1');
      const a = chooseAction(v, v.pending!, 'provoke');
      if (a.type === 'answer' && a.answer.kind === 'declareAttackers') attackers.push(...a.answer.attacks.map((x) => nm(x.attacker)));
      s = act(s, a);
    } else if (d.kind === 'declareBlockers') {
      // the human blocks as the computer would, which obeys the provoke requirement (CR 509.1c)
      const v = viewFor(s, 'p2');
      s = act(s, chooseAction(v, v.pending!, 'human'));
    } else s = act(s, { type: 'pass', player: 'p2' });
  }
  return { lines: s.log.map((e) => e.text).filter((t) => /Lowland Tracker|Deftblade Elite|provoke|chooses/.test(t)), attackers };
}

describe('the computer uses provoke when the forced block is good for it', () => {
  it('Lowland Tracker (2/2 first strike) provokes a Grizzly Bears: the Bears must block and die first', () => {
    const r = provokeTurn(['Lowland Tracker'], ['Grizzly Bears']);
    expect(r.attackers).toContain('Lowland Tracker');
    expect(r.lines.join(' | ')).toMatch(/chooses to: have target creature/);
  });
  it('Lowland Tracker against a Grizzly Bears and a Wall of Roots: it provokes the Bears, not the Wall', () => {
    const r = provokeTurn(['Lowland Tracker'], ['Wall of Roots', 'Grizzly Bears']);
    expect(r.lines.join(' | ')).toMatch(/targeting Grizzly Bears/);
    expect(r.lines.join(' | ')).toMatch(/chooses to: have target creature/);
  });
  it('Deftblade Elite (1/1) next to a bigger attacker does not provoke a Hill Giant that would kill it', () => {
    const r = provokeTurn(['Deftblade Elite', 'Craw Wurm'], ['Hill Giant']);
    if (r.attackers.includes('Deftblade Elite')) expect(r.lines.join(' | ')).not.toMatch(/chooses to: have target creature/);
  });
});

describe('the computer does not buy combat-damage prevention it cannot use', () => {
  it("Deftblade Elite's {1}{W} prevention is not activated at the opponent's end step after a turn with no attack", () => {
    const names = ['Deftblade Elite', 'Plains', 'Forest', 'Grizzly Bears'];
    let s: GameState = scenario(names.filter((n) => FIXTURE.has(n)), { defs: names.filter((n) => !FIXTURE.has(n)).map(indexCard), p1: { battlefield: ['Forest', 'Grizzly Bears'] }, p2: { battlefield: ['Deftblade Elite', ...Array(8).fill('Plains')] } });
    s.players[1]!.stops = { ...AI_STOPS };
    for (let i = 0; i < 200 && s.turn.number <= 1; i++) {
      const d = s.pending!;
      if (d.player === 'p2') { const v = viewFor(s, 'p2'); s = act(s, chooseAction(v, v.pending!, 'deft')); }
      else if (d.kind === 'declareAttackers') s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } } as never);
      else s = act(s, { type: 'pass', player: 'p1' });
    }
    expect(s.log.filter((e) => /activates Deftblade Elite/.test(e.text)).length).toBe(0);
  });
});
