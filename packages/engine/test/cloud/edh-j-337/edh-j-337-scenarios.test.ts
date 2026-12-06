/**
 * Commander round edh-j-337: scenarios played through the engine. CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, createGame, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { answer } from '../../helpers';
import { charsOfObject } from '../../../src/rules/characteristics';

function mk(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [] } as OracleCard);
}

const POWDER = mk('Test Powder', 'Artifact', 'Any time you could mulligan and this card is in your hand, you may exile all the cards from your hand, then draw that many cards.');
const PLAINS = mk('Test Plains', 'Basic Land — Plains', '({T}: Add {W}.)');

function game(aliceDeck: string[]): GameState {
  return createGame({
    seed: 'edhj337-powder',
    players: [
      { name: 'Alice', deck: aliceDeck, stops: { fullControl: true } },
      { name: 'Bob', deck: Array(40).fill('Test Plains') as string[], stops: { fullControl: true } },
    ],
    defs: [POWDER, PLAINS],
    options: { startingPlayer: 'p1' },
  });
}
const inZone = (s: GameState, zone: string, p: 'p1' | 'p2'): number => Object.values(s.objects).filter((o) => o.zone === zone && o.owner === p).length;

describe('CR 103.5: "Any time you could mulligan and this card is in your hand, you may exile all the cards from your hand, then draw that many cards." (Serum Powder)', () => {
  it('the card is automated in full', () => {
    expect(POWDER.automation.level).toBe('full');
  });

  it('is offered before the keep-or-mulligan question; yes exiles the whole hand (the card too) and draws as many; it is not a mulligan', () => {
    let s = game(Array(40).fill('Test Powder') as string[]);
    expect(s.pending).toMatchObject({ kind: 'yesNo', player: 'p1' });
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(inZone(s, 'exile', 'p1')).toBe(7);
    expect(inZone(s, 'hand', 'p1')).toBe(7);
    expect(s.players[0]!.mulligans).toBe(0);
    expect(s.pending).toMatchObject({ kind: 'yesNo', player: 'p1' }); // the new hand holds another one: asked again
  });

  it('declining leads to the ordinary keep-or-mulligan question; taking a mulligan then counts as one mulligan', () => {
    let s = game(Array(40).fill('Test Powder') as string[]);
    s = answer(s, { kind: 'yesNo', yes: false });
    expect(s.pending).toMatchObject({ kind: 'mulligan', player: 'p1' });
    expect(inZone(s, 'exile', 'p1')).toBe(0);
    s = answer(s, { kind: 'mulligan', keep: false });
    expect(s.pending).toMatchObject({ kind: 'mulligan', player: 'p2' }); // all mulligans are taken at the same time (CR 103.5)
    s = answer(s, { kind: 'mulligan', keep: true });
    expect(s.players[0]!.mulligans).toBe(1);
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1' }); // the card put on the bottom (CR 103.5)
    s = answer(s, { kind: 'chooseObjects', ids: [s.pending!.kind === 'chooseObjects' ? s.pending.options[0]! : ''] });
    expect(s.pending).toMatchObject({ kind: 'yesNo', player: 'p1' }); // could mulligan again with the new hand
  });

  it('a player with no such card in hand, and the opponent whose deck has none, are never asked', () => {
    const s = game(Array(40).fill('Test Plains') as string[]);
    expect(s.pending).toMatchObject({ kind: 'mulligan', player: 'p1' });
    const s2 = answer(s, { kind: 'mulligan', keep: true });
    expect(s2.pending).toMatchObject({ kind: 'mulligan', player: 'p2' });
  });

  it('only the owner of the card in hand is offered it: Bob keeps without being asked while Alice holds one', () => {
    let s = game(Array(40).fill('Test Powder') as string[]);
    s = answer(s, { kind: 'yesNo', yes: false });
    s = answer(s, { kind: 'mulligan', keep: true });
    expect(s.pending).toMatchObject({ kind: 'mulligan', player: 'p2' });
  });
});

// ---- Creepy Puppeteer -----------------------------------------------------------------------------------------------------------------------------------------
import { find, pass, scenario } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
import { answer as answerS } from '../../m3/scenario';

const PUPPET = mk('Test Puppeteer', 'Creature — Human Rogue', 'Haste\nWhenever this creature attacks, if you attacked with exactly one other creature this combat, you may have that creature\'s base power and toughness become 4/3 until end of turn.');
const withPT = (d: CardDef, p: string, t: string): CardDef => ({ ...d, faces: d.faces.map((f, i) => (i === 0 ? { ...f, power: p, toughness: t } : f)) } as CardDef);
const PUP = withPT(PUPPET, '2', '2');
const BEAR = withPT(mk('Test Bear', 'Creature — Bear', ''), '2', '2');
const OX = withPT(mk('Test Ox', 'Creature — Ox', ''), '5', '5');
const power = (s: GameState, name: string): number => Number(charsOfObject(s, s.objects[find(s, name, 'battlefield')]!).power);

describe('CR 508.1, 603.4, 613.4b: Whenever this creature attacks, if you attacked with exactly one other creature this combat, you may have that creature\'s base power and toughness become 4/3 until end of turn', () => {
  it('is automated in full', () => expect(PUP.automation.level).toBe('full'));

  function run(attack: string[], yes = true): { s: GameState; asked: number } {
    let s = scenario([], { defs: [PUP, BEAR, OX], p1: { battlefield: ['Test Puppeteer', 'Test Bear', 'Test Ox'] } });
    s = toDeclareAttackers(s);
    s = declareAttackers(s, attack.map((n) => [find(s, n, 'battlefield')] as [string]));
    let asked = 0;
    for (let i = 0; i < 12 && s.turn.step === 'declareAttackers'; i++) {
      if (s.pending?.kind === 'yesNo') { asked++; s = answerS(s, { kind: 'yesNo', yes }); }
      else s = pass(s);
    }
    return { s, asked };
  }

  it('exactly one other attacker: asked once; yes makes that creature (not the Puppeteer) 4/3', () => {
    const { s, asked } = run(['Test Puppeteer', 'Test Ox']);
    expect(asked).toBe(1);
    expect(power(s, 'Test Ox')).toBe(4);
    expect(power(s, 'Test Puppeteer')).toBe(2);
  });
  it('no (negative): the other creature keeps its base power', () => {
    const { s, asked } = run(['Test Puppeteer', 'Test Ox'], false);
    expect(asked).toBe(1);
    expect(power(s, 'Test Ox')).toBe(5);
  });
  it('attacking alone (negative): the trigger does not happen', () => {
    const { asked } = run(['Test Puppeteer']);
    expect(asked).toBe(0);
  });
  it('two other attackers (negative): "exactly one" is not met, nothing happens', () => {
    const { s, asked } = run(['Test Puppeteer', 'Test Ox', 'Test Bear']);
    expect(asked).toBe(0);
    expect(power(s, 'Test Ox')).toBe(5);
    expect(power(s, 'Test Bear')).toBe(2);
  });
  it('the other creature attacking without the Puppeteer (negative): nothing happens', () => {
    const { asked } = run(['Test Ox', 'Test Bear']);
    expect(asked).toBe(0);
  });
});

// ---- Adarkar Unicorn ------------------------------------------------------------------------------------------------------------------------------------------
import { act, advanceTo, castAuto } from '../../m3/scenario';
import { legalActions } from '../../../src/index';

const UNI = mk('Test Unicorn', 'Creature — Unicorn', '{T}: Add {U} or {C}{U}. Spend this mana only to pay cumulative upkeep costs.');
const UPK = mk('Test Upkeeper', 'Creature — Wall', 'Cumulative upkeep {U}');
const ISLAND = mk('Test Island', 'Basic Land — Island', '({T}: Add {U}.)');
const SPELL = compileCard({ name: 'Test Blue Spell', layout: 'normal', mana_cost: '{U}', type_line: 'Instant', oracle_text: 'You gain 1 life.', colors: ['U'] } as OracleCard);

describe('CR 106.6, 702.24a: "{T}: Add {U} or {C}{U}. Spend this mana only to pay cumulative upkeep costs." (Adarkar Unicorn)', () => {
  it('is automated in full', () => expect(UNI.automation.level).toBe('full'));

  function upkeep(): GameState {
    const s = scenario([], { defs: [UNI, UPK], p1: { battlefield: ['Test Unicorn', 'Test Upkeeper'] } });
    let t = advanceTo(s, 3, 'upkeep');
    for (let i = 0; i < 4 && t.pending?.kind === 'priority'; i++) t = pass(t);
    return t;
  }

  it('pays the cumulative upkeep: the Unicorn alone pays {U} and the permanent stays', () => {
    let s = upkeep();
    expect(s.pending).toMatchObject({ kind: 'yesNo', player: 'p1' });
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(s.pending).toMatchObject({ kind: 'payCost' });
    s = answer(s, { kind: 'payCost', auto: true });
    expect(() => find(s, 'Test Upkeeper', 'battlefield')).not.toThrow();
    expect(s.objects[find(s, 'Test Unicorn', 'battlefield')]!.tapped).toBe(true);
  });

  it('not paying (negative): the permanent is sacrificed', () => {
    let s = upkeep();
    s = answer(s, { kind: 'yesNo', yes: false });
    expect(() => find(s, 'Test Upkeeper', 'battlefield')).toThrow();
  });

  it('the restriction (negative): its mana cannot cast a spell, so a {U} spell is not castable with the Unicorn as its only source', () => {
    const s0 = scenario([], { defs: [UNI, SPELL], p1: { hand: ['Test Blue Spell'], battlefield: ['Test Unicorn'] } });
    const s = advanceTo(s0, 1, 'main1');
    expect(() => castAuto(s, 'Test Blue Spell')).toThrow();
    // control: an Island pays for the same spell
    const c0 = advanceTo(scenario([], { defs: [SPELL, ISLAND], p1: { hand: ['Test Blue Spell'], battlefield: ['Test Island'] } }), 1, 'main1');
    expect(() => castAuto(c0, 'Test Blue Spell')).not.toThrow();
  });
});

describe('CR 106.1, 106.4, 605.3b: activating the Unicorn by hand asks which production, and the mana it makes keeps its restriction', () => {
  it('choosing {C}{U} puts two restricted mana in the pool', () => {
    const s0 = scenario([], { defs: [UNI, UPK], p1: { battlefield: ['Test Unicorn', 'Test Upkeeper'] } });
    let s = advanceTo(s0, 3, 'upkeep');
    const uni = find(s, 'Test Unicorn', 'battlefield');
    const la = legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === uni);
    expect(la).toBeDefined();
    s = act(s, la!.action);
    expect(s.pending).toMatchObject({ kind: 'chooseOption', player: 'p1' });
    const opts = (s.pending as { options: { id: string; label: string }[] }).options;
    expect(opts.map((o) => o.label)).toEqual(['{U}', '{C}{U}']);
    s = answer(s, { kind: 'chooseOption', ids: ['1'] });
    const pool = s.players[0]!.manaPool;
    expect(pool.map((u) => u.type).sort()).toEqual(['C', 'U']);
    expect(pool.every((u) => u.restriction?.cumulativeUpkeep === true)).toBe(true);
  });
});
