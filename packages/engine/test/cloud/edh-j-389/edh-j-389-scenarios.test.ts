/**
 * edh-j-389 (Commander replacement worker, round 389; code edhj389): played through the engine with synthetic cards compiled by the game's default compiler (invented names, the
 * cards' wordings, design 6.10). CR cites written from memory: unverified.
 *
 *   CR 201.5c, 201.2           "Counters remain on Me as it moves ..." etc. for a card known by the two-letter short name before its comma (Me, the Immortal): "Me" is the card
 *   CR 601.2a, 603.4, 607.2a   "Whenever a player casts a card, if it has the same name as one of the cards exiled with ~, you may copy the other. If you do, you may cast the copy
 *                              without paying its mana cost." (Spellweaver Helix)
 *   CR 707.12, 707.10a, 608.2g the copy of a card is created in exile and cast as the trigger resolves; one that is not cast ceases to exist
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, o: { cost?: string; pt?: [string, string]; legendary?: boolean } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const inZone = (s: GameState, name: string, zone: 'exile' | 'graveyard' | 'hand' | 'battlefield' | 'stack'): ObjectId[] => findAll(s, name, zone);

describe('Spellweaver Helix: "Whenever a player casts a card, if it has the same name as one of the cards exiled with ~, you may copy the other. If you do, you may cast the copy without paying its mana cost."', () => {
  const HELIX = card('Test Helix', 'Artifact', 'When this artifact enters, you may exile two target sorcery cards from a single graveyard.\nWhenever a player casts a card, if it has the same name as one of the cards exiled with this artifact, you may copy the other. If you do, you may cast the copy without paying its mana cost.');
  const BOON = card('Test Boon', 'Sorcery', 'You gain 3 life.');
  const ZAP = card('Test Zap', 'Sorcery', 'Target player loses 2 life.');
  const FOG = card('Test Fog', 'Sorcery', 'You gain 1 life.');
  const base = (): GameState => mpScenario({
    players: 3, defs: [HELIX, BOON, ZAP, FOG],
    zones: { p1: { hand: ['Test Helix', 'Test Boon', 'Test Fog'], graveyard: ['Test Boon', 'Test Zap'] }, p2: { hand: ['Test Boon'] } },
  });
  /** Drive decisions: `may` answers the yes/no, `loseTarget` is the player Test Zap's copy targets. */
  function drive(s0: GameState, o: { may?: boolean; loseTarget?: PlayerId; stopAtPriority?: boolean } = {}): GameState {
    let s = s0;
    for (let g = 0; g < 60 && !s.result; g++) {
      const d = s.pending as { kind: string; player: PlayerId; prompt?: string; objects?: ObjectId[]; players?: PlayerId[]; options?: { id: string }[]; items?: { id: string }[] } | undefined;
      if (!d) break;
      if (d.kind === 'priority') { if (s.zones.stack.length === 0 || o.stopAtPriority) break; s = pass(s); continue; }
      let a: DecisionAnswer;
      if (d.kind === 'chooseTargets') {
        a = d.objects !== undefined && d.objects.length > 0 && /sorcery cards/.test(d.prompt ?? '')
          ? { kind: 'chooseTargets', targets: d.objects.slice(0, 2).map((id) => ({ kind: 'object', id })) } as DecisionAnswer
          : { kind: 'chooseTargets', targets: [{ kind: 'player', id: o.loseTarget ?? 'p2' }] } as DecisionAnswer;
      } else if (d.kind === 'yesNo') a = { kind: 'yesNo', yes: o.may ?? true };
      else if (d.kind === 'payCost') a = { kind: 'payCost', auto: true };
      else if (d.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: [] } as DecisionAnswer;
      else if (d.kind === 'order') a = { kind: 'order', ids: (d.items ?? []).map((i) => i.id) } as DecisionAnswer;
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
      s = answer(s, a);
    }
    return s;
  }
  const withHelix = (): GameState => {
    let s = base();
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Helix', 'hand', 'p1') });
    s = drive(s);
    return s;
  };

  it('is automated', () => {
    expect(full(HELIX)).toBe(true);
    const json = JSON.stringify(HELIX.faces[0]!.abilities);
    expect(json).toContain('"exceptOne":true');
    expect(json).toContain('"copyIn":"exile"');
  });
  it('its enters trigger exiles the two sorcery cards from the graveyard', () => {
    const s = withHelix();
    expect(inZone(s, 'Test Boon', 'exile')).toHaveLength(1);
    expect(inZone(s, 'Test Zap', 'exile')).toHaveLength(1);
    expect(inZone(s, 'Test Helix', 'battlefield')).toHaveLength(1);
  });
  it('casting a card with the name of one exiled card copies the other and casts the copy free: casting Boon makes the Zap copy lose its target 2 life (CR 707.12)', () => {
    let s = withHelix();
    const before = life(s, 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Boon', 'hand', 'p1') });
    s = drive(s, { loseTarget: 'p2' });
    expect(life(s, 'p2')).toBe(before - 2); // the copy of Test Zap, cast without paying
    expect(life(s, 'p1')).toBe(23); // and the Test Boon itself
    expect(inZone(s, 'Test Zap', 'exile')).toHaveLength(1); // the exiled original stays; only a copy was made
    expect(inZone(s, 'Test Boon', 'exile')).toHaveLength(1);
  });
  it('declining the "may" copies nothing', () => {
    let s = withHelix();
    const before = life(s, 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Boon', 'hand', 'p1') });
    s = drive(s, { may: false });
    expect(life(s, 'p2')).toBe(before);
    expect(life(s, 'p1')).toBe(23);
  });
  it('another player casting a card of that name triggers it for its controller: on their own turn p2 casts Boon, and p1 (Helix\'s controller) copies the Zap and casts the copy (CR 603.2)', () => {
    let s = withHelix();
    s = advanceTo(s, 2, 'main1');
    expect(s.turn.activePlayer).toBe('p2');
    const p1life = life(s, 'p1');
    const p3life = life(s, 'p3');
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Boon', 'hand', 'p2') });
    s = drive(s, { loseTarget: 'p3' });
    expect(life(s, 'p3')).toBe(p3life - 2); // p1 cast the Zap copy and chose p3
    expect(life(s, 'p2')).toBe(23); // p2's own Boon
    expect(life(s, 'p1')).toBe(p1life);
  });
  it('two exiled cards with the same name: casting that name copies the OTHER one (the second Boon), not nothing (CR 201.2, 607.2a)', () => {
    let s = mpScenario({
      players: 3, defs: [HELIX, BOON, ZAP, FOG],
      zones: { p1: { hand: ['Test Helix', 'Test Boon'], graveyard: ['Test Boon', 'Test Boon'] } },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Helix', 'hand', 'p1') });
    s = drive(s);
    expect(inZone(s, 'Test Boon', 'exile')).toHaveLength(2);
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Boon', 'hand', 'p1') });
    s = drive(s);
    expect(life(s, 'p1')).toBe(26); // the cast Boon and the copy of the other exiled Boon
  });
  it('without the exiled-with condition no card has the spell\'s name, so there is no "other" one: nothing is copied (fail closed, CR 607.2a)', () => {
    const LOOSE = card('Test Loose Helix', 'Artifact', 'When this artifact enters, you may exile two target sorcery cards from a single graveyard.\nWhenever a player casts a card, you may copy the other. If you do, you may cast the copy without paying its mana cost.');
    let s = mpScenario({ players: 3, defs: [LOOSE, BOON, ZAP, FOG], zones: { p1: { hand: ['Test Loose Helix', 'Test Fog'], graveyard: ['Test Boon', 'Test Zap'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Loose Helix', 'hand', 'p1') });
    s = drive(s);
    const before = life(s, 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Fog', 'hand', 'p1') });
    s = drive(s);
    expect(life(s, 'p1')).toBe(21);
    expect(life(s, 'p2')).toBe(before);
  });
  it('a card of another name does not trigger it (negative)', () => {
    let s = withHelix();
    const before = life(s, 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Fog', 'hand', 'p1') });
    s = drive(s);
    expect(life(s, 'p1')).toBe(21);
    expect(life(s, 'p2')).toBe(before);
    expect(s.zones.stack).toHaveLength(0);
  });
});

describe('Me, the Immortal: a card known by the two-letter short name before its comma', () => {
  const ME = card('Me, the Immortal', 'Legendary Creature — Avatar', 'At the beginning of combat on your turn, put your choice of a +1/+1, first strike, vigilance, or menace counter on Me.\nCounters remain on Me as it moves to any zone other than a player\'s hand or library.\nYou may cast this card from your graveyard by discarding two cards in addition to paying its other costs.', { cost: '{3}{U}', pt: ['3', '3'] });
  it('is automated, and "Me" is the card itself', () => {
    expect(full(ME)).toBe(true);
    const json = JSON.stringify(ME.faces[0]!.abilities);
    expect(json).toContain('"ref":"self"');
    expect(json).toContain('countersRemain');
  });
});
