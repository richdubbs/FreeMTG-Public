/**
 * All-in attacks (CR 508.1): the bot attacks with everything when holding back gains nothing (the crack-back kills it whatever stays home), when a pump,
 * team pump or burn it holds makes the whole attack lethal through the best blocks, and when its attackers outnumber the chump blockers; not when it is
 * safe at home.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const card = (name: string, p: number, t: number, text = '') => compileCard({ layout: 'normal', colors: ['G'], name, mana_cost: '{3}{G}', type_line: 'Creature — Beast', power: String(p), toughness: String(t), oracle_text: text } as OracleCard);
const spell = (name: string, cost: string, type: string, text: string) => compileCard({ layout: 'normal', colors: ['G'], name, mana_cost: cost, type_line: type, oracle_text: text } as OracleCard);
const DEFS = [
  card('Ground Two', 2, 2), card('Ground Three', 3, 3), card('Ground One', 1, 1), card('Flier Three', 3, 3, 'Flying'), card('Ground Four', 4, 4),
  spell('Big Growth', '{G}', 'Instant', 'Target creature gets +3/+3 until end of turn.'),
  spell('Mass Charge', '{1}{G}', 'Instant', 'Creatures you control get +2/+2 until end of turn.'),
  spell('Mass Run', '{2}{G}{G}', 'Sorcery', 'Creatures you control get +3/+3 and gain trample until end of turn.'),
  spell('Zap', '{R}', 'Instant', 'Zap deals 3 damage to any target.'),
];
interface Side { battlefield: string[]; hand?: string[]; life: number }
/** The bot (p1) declares attackers: the names of its attackers. */
function attacks(p1: Side, p2: Side): string[] {
  let s: GameState = scenario(['Forest', 'Mountain'], { defs: DEFS, stops: AI_STOPS, p1: { battlefield: p1.battlefield, hand: p1.hand ?? [] }, p2: { battlefield: p2.battlefield, hand: p2.hand ?? [] } });
  s.players.find((p) => p.id === 'p1')!.life = p1.life;
  s.players.find((p) => p.id === 'p2')!.life = p2.life;
  for (let i = 0; i < 40 && s.pending?.kind !== 'declareAttackers'; i++) {
    const v = viewFor(s, s.pending!.player);
    s = act(s, s.pending!.player === 'p1' ? chooseAction(v, v.pending!, 'x') : { type: 'pass', player: s.pending!.player });
  }
  const v = viewFor(s, 'p1');
  const a = chooseAction(v, v.pending!, 'alpha');
  if (a.type !== 'answer' || a.answer.kind !== 'declareAttackers') throw new Error('no attack answer');
  return a.answer.attacks.map((x) => s.defs[s.objects[x.attacker]!.defId]!.name).sort();
}

/** Plays the bot's (p1) whole turn; the human (p2) blocks with each named blocker the first unblocked attacker named with it. The human's life after it. */
function playOut(p1: Side, p2: Side, blocks: [string, string][]): { life: number; casts: string[] } {
  let s: GameState = scenario(['Forest', 'Mountain'], { defs: DEFS, stops: AI_STOPS, p1: { battlefield: p1.battlefield, hand: p1.hand ?? [] }, p2: { battlefield: p2.battlefield, hand: p2.hand ?? [] } });
  s.players.find((p) => p.id === 'p1')!.life = p1.life;
  s.players.find((p) => p.id === 'p2')!.life = p2.life;
  const nm = (id: string): string => s.defs[s.objects[id]!.defId]!.name;
  const casts: string[] = [];
  for (let i = 0; i < 300 && !s.result && s.turn.number <= 1; i++) {
    const d = s.pending!;
    if (d.player === 'p1') {
      const v = viewFor(s, 'p1');
      const a = chooseAction(v, v.pending!, 'alpha');
      if (a.type === 'cast') casts.push(nm(a.card));
      s = act(s, a);
    } else if (d.kind === 'declareBlockers') {
      const used = new Set<string>();
      const plan = blocks.map(([b, a]) => {
        const blocker = s.zones.battlefield.find((id) => s.objects[id]!.controller === 'p2' && nm(id) === b && !used.has(id));
        const attacker = (s.combat?.attackers ?? []).map((x) => x.id).find((id) => nm(id) === a && !used.has(id));
        if (blocker) used.add(blocker);
        if (attacker) used.add(attacker);
        return blocker && attacker ? { blocker, attacker } : undefined;
      }).filter((x) => x !== undefined);
      s = act(s, { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareBlockers', blocks: plan } } as never);
    } else if (d.kind === 'declareAttackers') s = act(s, { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } } as never);
    else s = act(s, { type: 'pass', player: 'p2' });
  }
  return { life: s.players.find((p) => p.id === 'p2')!.life, casts };
}

describe('all-in attacks: the whole turn', () => {
  it('the pump goes on the unblocked attacker and wins', () => {
    const r = playOut({ battlefield: ['Forest', 'Ground Two', 'Ground Two'], hand: ['Big Growth'], life: 20 }, { battlefield: ['Ground Three'], life: 5 }, [['Ground Three', 'Ground Two']]);
    expect(r.casts).toEqual(['Big Growth']);
    expect(r.life).toBeLessThanOrEqual(0);
  });
  it('the team pump after blocks wins', () => {
    const r = playOut({ battlefield: ['Forest', 'Forest', 'Ground Two', 'Ground Two', 'Ground Two'], hand: ['Mass Charge'], life: 20 }, { battlefield: ['Ground Three', 'Ground Three'], life: 4 },
      [['Ground Three', 'Ground Two'], ['Ground Three', 'Ground Two']]);
    expect(r.casts).toEqual(['Mass Charge']);
    expect(r.life).toBeLessThanOrEqual(0);
  });
  it('the burn after blocks wins', () => {
    const r = playOut({ battlefield: ['Mountain', 'Ground Two', 'Ground Two'], hand: ['Zap'], life: 20 }, { battlefield: ['Ground Three'], life: 5 }, [['Ground Three', 'Ground Two']]);
    expect(r.life).toBeLessThanOrEqual(0);
  });
});

describe('all-in attacks', () => {
  it('dead next turn to fliers it cannot block: every creature attacks (holding back gains nothing)', () => {
    expect(attacks({ battlefield: ['Ground Two', 'Ground Two', 'Ground Two'], life: 5 }, { battlefield: ['Flier Three', 'Flier Three', 'Ground Three'], life: 4 }))
      .toEqual(['Ground Two', 'Ground Two', 'Ground Two']);
  });
  it('a held pump makes the whole attack lethal through the best blocks: all attack', () => {
    expect(attacks({ battlefield: ['Forest', 'Ground Two', 'Ground Two'], hand: ['Big Growth'], life: 20 }, { battlefield: ['Ground Three'], life: 5 }))
      .toEqual(['Ground Two', 'Ground Two']);
  });
  it('a held team pump (instant) makes it lethal: all attack', () => {
    expect(attacks({ battlefield: ['Forest', 'Forest', 'Ground Two', 'Ground Two', 'Ground Two'], hand: ['Mass Charge'], life: 20 }, { battlefield: ['Ground Three', 'Ground Three'], life: 4 }))
      .toEqual(['Ground Two', 'Ground Two', 'Ground Two']);
  });
  it('held burn to the face finishes what gets through: all attack', () => {
    expect(attacks({ battlefield: ['Mountain', 'Ground Two', 'Ground Two'], hand: ['Zap'], life: 20 }, { battlefield: ['Ground Three'], life: 5 }))
      .toEqual(['Ground Two', 'Ground Two']);
  });
  it('a team pump sorcery: cast before combat, then all attack', () => {
    expect(attacks({ battlefield: ['Forest', 'Forest', 'Forest', 'Forest', 'Ground Two', 'Ground Two'], hand: ['Mass Run'], life: 20 }, { battlefield: ['Ground Four'], life: 6 }))
      .toEqual(['Ground Two', 'Ground Two']);
  });
  it('more attackers than chump blockers: lethal, all attack', () => {
    expect(attacks({ battlefield: ['Ground Two', 'Ground Two', 'Ground Two', 'Ground Two'], life: 20 }, { battlefield: ['Ground Four', 'Ground Four'], life: 4 }))
      .toEqual(['Ground Two', 'Ground Two', 'Ground Two', 'Ground Two']);
  });
  it('not lethal and safe at home: the weak creatures stay home', () => {
    expect(attacks({ battlefield: ['Ground Two', 'Ground Two'], life: 20 }, { battlefield: ['Ground Three', 'Ground Three'], life: 20 })).toEqual([]);
  });
  it('not lethal, and the crack-back is lethal only if both attack: one attacks, one stays home', () => {
    expect(attacks({ battlefield: ['Ground Three', 'Ground Three'], life: 6 }, { battlefield: ['Ground Three', 'Ground Three'], life: 20 })).toEqual(['Ground Three']);
  });
  it('dead anyway but holding a removal spell that could change the crack-back: no blind all-in', () => {
    expect(attacks({ battlefield: ['Mountain', 'Ground Two', 'Ground Two'], hand: ['Zap'], life: 6 }, { battlefield: ['Flier Three', 'Flier Three', 'Ground Three'], life: 20 }))
      .toEqual([]);
  });
  it('not dead next turn: weak creatures do not throw themselves at bigger blockers', () => {
    expect(attacks({ battlefield: ['Ground Two', 'Ground Two', 'Ground Two'], life: 7 }, { battlefield: ['Flier Three', 'Flier Three', 'Ground Three'], life: 20 }))
      .toEqual([]);
  });
  it('a held pump not enough for lethal: no all-in', () => {
    expect(attacks({ battlefield: ['Forest', 'Ground Two', 'Ground Two'], hand: ['Big Growth'], life: 20 }, { battlefield: ['Ground Three'], life: 6 }))
      .toEqual(['Ground Two']);
  });
  it('a held pump but the blockers can block every attacker: no all-in', () => {
    expect(attacks({ battlefield: ['Forest', 'Ground Two', 'Ground Two'], hand: ['Big Growth'], life: 20 }, { battlefield: ['Ground Three', 'Ground Three'], life: 2 }))
      .toEqual(['Ground Two']);
  });
});
