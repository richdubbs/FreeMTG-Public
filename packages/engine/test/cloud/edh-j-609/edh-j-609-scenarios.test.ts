/**
 * edh-j-609: "Whenever ~ deals combat damage to a player, you may have that player return target permanent card from their graveyard to their hand. If you do, that player chooses a
 * permanent card in your graveyard, then you put it onto the battlefield under your control." (Neyam Shai Murad; CR 608.2d, 400.3, 404.1, 115.1, 110.2a, cites unverified). Synthetic cards
 * compiled by the default compiler (invented names), each test named after the rule it checks, with its negative case.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { answer, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const TEXT = 'Whenever ~ deals combat damage to a player, you may have that player return target permanent card from their graveyard to their hand. If you do, that player chooses a permanent card in your graveyard, then you put it onto the battlefield under your control.';
const RAIDER = card('Test Raider', 'Creature — Rogue', TEXT, ['2', '2']);
const RELIC = card('Test Relic', 'Artifact', '');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['3', '3']);
const SPELL = card('Test Charm', 'Sorcery', '');
const names = (s: GameState, zone: 'hand' | 'graveyard' | 'battlefield', p: PlayerId): string[] => (zone === 'battlefield' ? s.zones.battlefield.filter((id) => s.objects[id]!.controller === p) : s.zones[zone][p]!).map((id) => s.defs[s.objects[id]!.defId]!.name);
const where = (s: GameState, name: string, zone: 'hand' | 'graveyard' | 'battlefield', p: PlayerId): ObjectId => findAll(s, name, zone, p)[0]!;

/** p1 attacks p2 with the Raider; `take` answers whether p1 takes the option; the chosen graveyard cards are the first offered. */
const asked: { kind: string; player: string }[] = [];
function play(opts: { take: boolean; p1grave: string[]; p2grave: string[]; targetName?: string; pickLast?: boolean; spoil?: boolean }): GameState {
  asked.length = 0;
  let s = mpScenario({ players: 3, defs: [RAIDER, RELIC, OGRE, SPELL], zones: { p1: { battlefield: ['Test Raider'], graveyard: opts.p1grave }, p2: { graveyard: opts.p2grave } } });
  for (let i = 0; i < 80; i++) {
    const d = s.pending;
    if (!d) break;
    if (d.kind !== 'priority' && d.kind !== 'declareAttackers' && d.kind !== 'declareBlockers') asked.push({ kind: d.kind, player: (d as { player: string }).player });
    if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: where(s, 'Test Raider', 'battlefield', 'p1'), defender: 'p2' }] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: where(s, opts.targetName ?? 'Test Ogre', 'graveyard', 'p2') }] } as DecisionAnswer);
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: opts.pickLast ? (d as { options?: ObjectId[] }).options!.slice(-1) : (d as { options?: ObjectId[] }).options!.slice(0, 1) } as DecisionAnswer);
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: opts.take } as never);
    else if (d.kind === 'priority') { if (s.turn.step === 'end' || s.turn.step === 'cleanup' || s.turn.step === 'main2' && s.zones.stack.length === 0) break; s = pass(s); }
    else throw new Error(`unexpected decision: ${JSON.stringify(d).slice(0, 400)}`);
  }
  return s;
}

describe('the template reads Neyam Shai Murad in full', () => {
  it('compiles to full automation', () => {
    expect(RAIDER.automation.level).toBe('full');
  });
});

describe('CR 608.2d, 400.3, 404.1: you may have the damaged player return a target permanent card from their own graveyard', () => {
  it('taking the option: the target goes to its owner\'s hand, then that player chooses a permanent card of your graveyard and you put it onto the battlefield under your control', () => {
    const s = play({ take: true, p1grave: ['Test Relic'], p2grave: ['Test Ogre'] });
    expect(names(s, 'hand', 'p2')).toContain('Test Ogre');
    expect(names(s, 'graveyard', 'p2')).not.toContain('Test Ogre');
    expect(names(s, 'battlefield', 'p1')).toContain('Test Relic');
    expect(names(s, 'graveyard', 'p1')).not.toContain('Test Relic');
  });
  it('declining the option: nothing returns and nothing of yours is put onto the battlefield', () => {
    const s = play({ take: false, p1grave: ['Test Relic'], p2grave: ['Test Ogre'] });
    expect(names(s, 'graveyard', 'p2')).toContain('Test Ogre');
    expect(names(s, 'battlefield', 'p1')).not.toContain('Test Relic');
    expect(names(s, 'graveyard', 'p1')).toContain('Test Relic');
  });
  it('only permanent cards are offered: a sorcery in the graveyard is neither returned nor chosen', () => {
    const s = play({ take: true, p1grave: ['Test Charm', 'Test Relic'], p2grave: ['Test Charm', 'Test Ogre'] });
    expect(names(s, 'battlefield', 'p1')).toEqual(expect.arrayContaining(['Test Relic']));
    expect(names(s, 'battlefield', 'p1')).not.toContain('Test Charm');
    expect(names(s, 'hand', 'p2')).not.toContain('Test Charm');
  });
  it('a third player\'s graveyard is not touched: the target is a card in the damaged player\'s graveyard only', () => {
    const s = play({ take: true, p1grave: ['Test Relic'], p2grave: ['Test Ogre'] });
    expect(names(s, 'hand', 'p3')).toEqual([]);
  });
  it('no permanent card in the damaged player\'s graveyard: the ability has no legal target (CR 603.3d), so nothing of yours is put onto the battlefield', () => {
    const s = play({ take: true, p1grave: ['Test Relic'], p2grave: ['Test Charm'] });
    expect(names(s, 'battlefield', 'p1')).not.toContain('Test Relic');
    expect(names(s, 'graveyard', 'p2')).toContain('Test Charm');
  });
  it('CR 608.2d: the damaged player (not you) chooses the card of your graveyard, and the choice is theirs to make', () => {
    const s = play({ take: true, p1grave: ['Test Relic', 'Test Ogre'], p2grave: ['Test Ogre'], pickLast: true });
    expect(asked.find((a) => a.kind === 'chooseObjects')?.player).toBe('p2');
    expect(asked.find((a) => a.kind === 'yesNo')?.player).toBe('p1');
    expect(asked.find((a) => a.kind === 'chooseTargets')?.player).toBe('p1');
    expect(names(s, 'battlefield', 'p1').filter((n) => n !== 'Test Raider')).toHaveLength(1);
  });
});
