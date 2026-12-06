/**
 * What the game says about battles, bands, attack requirements, combat damage, the end of the game and votes, and the rule numbers it cites (the
 * Comprehensive Rules of 2026-11-06: 723 Preparation Cards, 724 Controlling Another Player, 725 Ending Turns and Phases, 726 The Monarch, 727 The
 * Initiative, 728 Restarting the Game, 729 Rad Counters, 730 Subgames, 731 Merging with Permanents, 732 Day and Night, 733 Taking Shortcuts, 734 Handling
 * Illegal Actions).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { DRAW_OFFER_RULES } from '../../src/core/draw-offer';
import { act as mpAct, answer as mpAnswer, drive as mpDrive, find as mpFind, logHas as mpLogHas, mpScenario, resolveStack } from '../m12/rules/helpers';
import { find, scenario } from '../m3/scenario';
import { toDeclareAttackers } from '../m4/helpers';
import { act, advanceTo, card, drive, resolveAll } from '../cloud/r3-cost/support';

const logHas = (s: GameState, re: RegExp, rule?: string): boolean => s.log.some((l) => re.test(l.text) && (!rule || (l.rules ?? []).includes(rule)));

describe('CR 310.9a-c, 310.12a: the protector of a Siege is said in the log', () => {
  it('four players: "Alice chooses Carol to protect Invasion of Tarkir"', () => {
    let s = mpScenario({ cards: ['Invasion of Tarkir // Defiant Thundermaw', 'Mountain'], zones: { p1: { hand: ['Invasion of Tarkir // Defiant Thundermaw'], battlefield: ['Mountain', 'Mountain'] } } });
    s = mpDrive(mpAct(s, { type: 'cast', player: 'p1', card: mpFind(s, 'Invasion of Tarkir // Defiant Thundermaw', 'hand', 'p1') }));
    s = resolveStack(s);
    s = mpAnswer(s, { kind: 'chooseOption', ids: ['p3'] });
    expect(mpLogHas(s, /^Alice chooses Carol to protect Invasion of Tarkir\.$/, 'CR 310.9a')).toBe(true);
  });
});

describe('CR 702.22c, 702.22h: an attacking band is announced in the log', () => {
  it('two Benalish Infantry and Grizzly Bears in a band: the log names the band', () => {
    let s = toDeclareAttackers(scenario(['Benalish Infantry', 'Grizzly Bears'], { p1: { battlefield: ['Benalish Infantry', 'Benalish Infantry', 'Grizzly Bears'] } }));
    const ids = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
    s = mpAnswer(s, { kind: 'declareAttackers', attacks: ids.map((id) => ({ attacker: id, defender: 'p2' })), bands: [ids] });
    expect(logHas(s, /^Benalish Infantry, Benalish Infantry and Grizzly Bears attack as a band: a creature that blocks one of them blocks them all\.$/, 'CR 702.22c')).toBe(true);
  });

  it('negative: attackers declared without a band get no band line', () => {
    let s = toDeclareAttackers(scenario(['Benalish Infantry', 'Grizzly Bears'], { p1: { battlefield: ['Benalish Infantry', 'Grizzly Bears'] } }));
    const ids = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
    s = mpAnswer(s, { kind: 'declareAttackers', attacks: ids.map((id) => ({ attacker: id, defender: 'p2' })) });
    expect(logHas(s, /attack as a band/)).toBe(false);
  });
});

describe('CR 508.1d: a requirement to attack a planeswalker names it (Gideon Jura\'s +2)', () => {
  const GIDEON: CardDef = compileCard({ name: 'Test Gideon Jura', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Gideon', loyalty: '6', colors: [], oracle_text: "+2: During target opponent's next turn, creatures that player controls attack Test Gideon Jura if able.\n-2: Destroy target tapped creature.\n0: Until end of turn, Test Gideon Jura becomes a 6/6 Human Soldier creature that's still a planeswalker. Prevent all damage that would be dealt to him this turn." } as OracleCard);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  it('the requirement reads "attacks Test Gideon Jura if able", not "attacks if able"', () => {
    let s = advanceTo(scenario([], { p1: { battlefield: [{ name: 'Test Gideon Jura', counters: { loyalty: 6 } } as never] }, p2: { battlefield: ['Test Bear'] }, defs: [GIDEON, BEAR] }), 3, 'main1');
    const g = find(s, 'Test Gideon Jura', 'battlefield', 'p1');
    s = resolveAll(drive(act(s, { type: 'activate', player: 'p1', source: g, ability: 'p:0:0' } as never), { targets: [[{ kind: 'player', id: 'p2' }]] }));
    const at = toDeclareAttackers(advanceTo(s, 4, 'main1'));
    const d = at.pending;
    if (d?.kind !== 'declareAttackers') throw new Error('no declare attackers question');
    expect(d.requirements?.map((r) => r.text)).toEqual(['Test Bear attacks Test Gideon Jura if able (an effect of Test Gideon Jura).']);
  });
});

describe('CR 702.19c: the damage question of trample over planeswalkers says the planeswalker needs its loyalty first', () => {
  it('Thrasta attacking Jace Beleren: the question names Jace, its loyalty and its controller', () => {
    let s = toDeclareAttackers(scenario(["Thrasta, Tempest's Roar", 'Jace Beleren'], { p1: { battlefield: ["Thrasta, Tempest's Roar"] }, p2: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 3 } }] } }));
    s = mpAnswer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, "Thrasta, Tempest's Roar", 'battlefield'), defender: find(s, 'Jace Beleren', 'battlefield') }] });
    for (let i = 0; i < 40 && s.pending?.kind !== 'assignDamage'; i++) s = s.pending?.kind === 'declareBlockers' ? mpAnswer(s, { kind: 'declareBlockers', blocks: [] }) : mpAct(s, { type: 'pass', player: s.pending!.player });
    expect(s.pending?.kind).toBe('assignDamage');
    expect(s.pending!.prompt).toContain('then 3 to Jace Beleren (its loyalty), before the rest can go to Bob');
    expect(s.pending!.prompt).not.toContain('to what it attacks');
  });
});

describe('CR 104.2b: a win an effect states keeps its reason in the result', () => {
  it("Thassa's Oracle with no library left: \"Alice wins by Thassa's Oracle's effect\", not \"the last player remaining\"", () => {
    let s = scenario(["Thassa's Oracle", 'Island'], { p1: { hand: ["Thassa's Oracle"], battlefield: ['Island', 'Island'] } });
    s.zones.library.p1 = [];
    s = mpDrive(mpAct(s, { type: 'cast', player: 'p1', card: find(s, "Thassa's Oracle", 'hand') }));
    s = resolveStack(s, [{ kind: 'yesNo', yes: true }]);
    for (let i = 0; i < 6 && s.pending && !s.result; i++) s = s.pending.kind === 'priority' ? mpAct(s, { type: 'pass', player: s.pending.player }) : mpDrive(s);
    expect(s.result?.winner).toBe('p1');
    expect(s.result?.reason).toMatch(/wins by Thassa's Oracle's effect$/);
  });
});

describe('CR 608.2n, 104.1: an ability that ended the game is no longer on the stack', () => {
  it("Thassa's Oracle's trigger wins the game: the final stack is empty", () => {
    let s = scenario(["Thassa's Oracle", 'Island'], { p1: { hand: ["Thassa's Oracle"], battlefield: ['Island', 'Island'] } });
    s.zones.library.p1 = [];
    s = mpDrive(mpAct(s, { type: 'cast', player: 'p1', card: find(s, "Thassa's Oracle", 'hand') }));
    s = resolveStack(s, [{ kind: 'yesNo', yes: true }]);
    for (let i = 0; i < 6 && s.pending && !s.result; i++) s = s.pending.kind === 'priority' ? mpAct(s, { type: 'pass', player: s.pending.player }) : mpDrive(s);
    expect(s.result?.winner).toBe('p1');
    expect(s.zones.stack).toEqual([]);
  });
});

describe('CR 701.38a: the vote result names the options that got votes, told apart', () => {
  it("Council's Judgment with two Grizzly Bears of one player, one a token: the result line says which one and leaves out the 0-vote options", () => {
    let s = scenario(["Council's Judgment", 'Grizzly Bears', 'Hill Giant', 'Plains'], {
      p1: { hand: ["Council's Judgment"], battlefield: ['Plains', 'Plains', 'Plains', 'Hill Giant'] },
      p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Hill Giant'] },
    });
    const pair = s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Grizzly Bears');
    s.objects[pair[1]!]!.kind = 'token';
    s = mpDrive(mpAct(s, { type: 'cast', player: 'p1', card: find(s, "Council's Judgment", 'hand') }));
    s = resolveStack(s);
    const opts = (s.pending as { options?: (string | { id: string })[] } | null)?.options ?? [];
    const ids = opts.map((o) => (typeof o === 'string' ? o : o.id));
    const bears = ids.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Grizzly Bears');
    const voted = s.objects[bears[0]!]!.kind === 'token' ? "Grizzly Bears (token, Bob's) 2" : "Grizzly Bears (Bob's) 2";
    for (let i = 0; i < 4 && s.pending && s.pending.kind !== 'priority'; i++) s = mpAnswer(s, s.pending.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: [bears[0]!] } : { kind: 'chooseOption', ids: [bears[0]!] });
    const line = s.log.find((l) => l.text.startsWith('The votes: '))?.text ?? '';
    expect(line).not.toMatch(/ 0[,.]/);
    expect(line).toMatch(/^The votes: Grizzly Bears \((token, )?Bob's\) 2\. Most votes or tied for most \(2\): Grizzly Bears \((token, )?Bob's\)\.$/);
    expect(line).toContain(voted);
  });
});

/** The rule numbers of sections 723-734 in the Comprehensive Rules of 2026-11-06 (numbers only). */
const RULES_723_734 = new Set([
  '723', '723.1', '723.2', '723.2a', '723.2b', '723.2c', '723.3', '723.3a', '723.3b', '723.3c', '723.3d', '723.4', '723.5',
  '724', '724.1', '724.1a', '724.1b', '724.2', '724.3', '724.4', '724.5', '724.5a', '724.5b', '724.6', '724.7', '724.8', '724.9',
  '725', '725.1', '725.1a', '725.1b', '725.1c', '725.1d', '725.1e', '725.1f', '725.2', '725.2a', '725.2b', '725.2c', '725.2d', '725.2e', '725.2f', '725.2g',
  '726', '726.1', '726.2', '726.3', '726.4', '726.5', '727', '727.1', '727.2', '727.3', '727.4', '727.5',
  '728', '728.1', '728.1a', '728.2', '728.3', '728.4', '728.5', '728.5a', '728.6', '728.7', '729', '729.1', '729.1a',
  '730', '730.1', '730.1a', '730.1b', '730.2', '730.2a', '730.2b', '730.2c', '730.3', '730.4', '730.4a', '730.4b', '730.5', '730.5a', '730.5b', '730.5c', '730.6',
  '731', '731.1', '731.2', '731.2a', '731.2b', '731.2c', '731.2d', '731.2e', '731.2f', '731.2g', '731.2h', '731.2i', '731.2j', '731.3', '731.3a', '731.3b', '731.3c', '731.3d', '731.3e',
  '732', '732.1', '732.1a', '732.2', '732.2a', '732.2b', '732.2c', '733', '733.1', '733.1a', '733.1b', '733.1c', '733.2', '733.2a', '733.2b', '733.2c', '733.3', '733.4', '733.5', '733.6',
  '734', '734.1', '734.2',
]);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sources(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}

describe('the rule numbers shown on screen follow the Comprehensive Rules of 2026-11-06', () => {
  it('a draw by loop cites CR 733.4 and 104.4b (733 Taking Shortcuts)', () => {
    expect(DRAW_OFFER_RULES).toEqual(['CR 733.4', 'CR 104.4b']);
  });

  it('every cite of sections 723-734 in the engine and the client is a rule of that edition; shortcuts are never cited at 727 (The Initiative)', () => {
    const root = join(__dirname, '../../..');
    const bad: string[] = [];
    for (const f of [...sources(join(root, 'engine/src')), ...sources(join(root, 'client/src'))]) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/CR (7(?:2[3-9]|3[0-4])(?:\.\d+[a-z]?)?)\b/g)) if (!RULES_723_734.has(m[1]!)) bad.push(`${f}: CR ${m[1]}`);
      for (const line of text.split('\n')) if (/shortcut|Repeat/i.test(line) && /CR 727\b/.test(line)) bad.push(`${f}: ${line.trim().slice(0, 120)}`);
    }
    expect(bad).toEqual([]);
  });
});
