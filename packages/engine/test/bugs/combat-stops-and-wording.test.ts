/**
 * Rules and wording checks across combat requirements, before-blockers stops, CR 610.3 returns, evoke/blink logs, clash, hexproof from a quality, and summoning sickness.
 */
import { describe, expect, it } from 'vitest';
import {
  activationDenials,
  compileCard,
  DEFAULT_STOPS,
  legalActions,
  type CardDef,
  type DecisionAnswer,
  type GameState,
  type OracleCard,
} from '../../src/index';
import { act, answer, castAuto, find, pass, scenario } from '../m3/scenario';

const STOPS = { ...DEFAULT_STOPS, fullControl: false };

function card(name: string, cost: string, type: string, text: string, o: { colors?: string[]; keywords?: string[]; pt?: [string, string] } = {}): CardDef {
  return compileCard({
    name,
    layout: 'normal',
    mana_cost: cost,
    type_line: type,
    oracle_text: text,
    colors: o.colors ?? [],
    keywords: o.keywords ?? [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}

const PALACE_GUARD = card('Palace Guard', '{2}{W}', 'Creature — Human Soldier', 'Palace Guard can block any number of creatures.', { colors: ['W'], pt: ['1', '4'] });
const PRIZE_UNICORN = card('Prize Unicorn', '{3}{G}', 'Creature — Unicorn', 'All creatures able to block Prize Unicorn do so.', { colors: ['G'], pt: ['2', '4'] });
const TAUNTING_ELF = card('Taunting Elf', '{G}', 'Creature — Elf', 'All creatures able to block Taunting Elf do so.', { colors: ['G'], pt: ['0', '1'] });
const NOBLE_QUARRY = card('Test Must Be Blocked', '{2}{G}', 'Creature — Elk', 'Test Must Be Blocked must be blocked if able.', { colors: ['G'], pt: ['2', '2'] });
const PANIC = card(
  'Panic',
  '{R}',
  'Instant',
  "Cast this spell only during combat before blockers are declared.\nTarget creature can't block this turn.\nDraw a card at the beginning of the next turn's upkeep.",
  { colors: ['R'] },
);
const BANISHER = card(
  'Banisher Priest',
  '{1}{W}{W}',
  'Creature — Human Cleric',
  'When Banisher Priest enters, exile target creature an opponent controls until Banisher Priest leaves the battlefield.',
  { colors: ['W'], pt: ['2', '2'] },
);
const CLAIM_PRECIOUS = card('Claim the Precious', '{1}{B}{B}', 'Sorcery', 'Destroy target creature. The Ring tempts you.', { colors: ['B'] });
const MULLDRIFTER = card(
  'Mulldrifter',
  '{4}{U}',
  'Creature — Elemental',
  'Flying\nWhen Mulldrifter enters, draw two cards.\nEvoke {2}{U} (You may cast this spell for its evoke cost. If you do, it\'s sacrificed when it enters.)',
  { colors: ['U'], keywords: ['Flying', 'Evoke'], pt: ['2', '2'] },
);
const CLOUDSHIFT = card('Cloudshift', '{W}', 'Instant', "Exile target creature you control, then return that card to the battlefield under your control.", { colors: ['W'] });
const EPHEMERATE = card(
  'Ephemerate',
  '{W}',
  'Instant',
  "Exile target creature you control, then return it to the battlefield under its owner's control.\nRebound",
  { colors: ['W'], keywords: ['Rebound'] },
);
const LASH_OUT = card(
  'Lash Out',
  '{1}{R}',
  'Instant',
  'Lash Out deals 3 damage to target creature. Clash with an opponent. If you win, Lash Out deals 3 damage to that creature\'s controller.',
  { colors: ['R'] },
);
const KNIGHT_OF_MALICE = card(
  'Knight of Malice',
  '{1}{B}',
  'Creature — Human Knight',
  'First strike\nHexproof from white\nKnight of Malice gets +1/+0 as long as any player controls a white permanent.',
  { colors: ['B'], keywords: ['First strike', 'Hexproof from white'], pt: ['2', '2'] },
);
const KNIGHT_OF_GRACE = card(
  'Knight of Grace',
  '{1}{W}',
  'Creature — Human Knight',
  'First strike\nHexproof from black\nKnight of Grace gets +1/+0 as long as any player controls a black permanent.',
  { colors: ['W'], keywords: ['First strike', 'Hexproof from black'], pt: ['2', '2'] },
);
const DOOM_BLADE = card('Doom Blade', '{1}{B}', 'Instant', 'Destroy target nonblack creature.', { colors: ['B'] });
const PRODIGAL = card('Prodigal Pyromancer', '{2}{R}', 'Creature — Human Wizard', '{T}: Prodigal Pyromancer deals 1 damage to any target.', { colors: ['R'], pt: ['1', '1'] });

describe('Palace Guard and "must be blocked if able" (CR 509.1c)', () => {
  it('enforces "must be blocked if able" when the defender controls Palace Guard: empty block declaration is rejected', () => {
    let s: GameState = scenario([], {
      defs: [PALACE_GUARD, NOBLE_QUARRY, PRIZE_UNICORN, TAUNTING_ELF],
      p1: { battlefield: [{ name: 'Test Must Be Blocked', since: -1 }] },
      p2: { battlefield: [{ name: 'Palace Guard', since: -1 }] },
    });
    for (let i = 0; i < 40 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    const quarry = find(s, 'Test Must Be Blocked', 'battlefield', 'p1');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: quarry, defender: 'p2' }] } as DecisionAnswer);
    for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('declareBlockers');
    if (s.pending?.kind === 'declareBlockers') {
      expect(s.pending.mustObey).toBe(1);
    }
    expect(() => answer(s, { kind: 'declareBlockers', blocks: [] } as DecisionAnswer)).toThrow();
    const guard = find(s, 'Palace Guard', 'battlefield', 'p2');
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: guard, attacker: quarry }] } as DecisionAnswer);
    expect(s.combat?.blockers.map((b) => b.id)).toEqual([guard]);
  });

  it('requires Palace Guard to block two attackers when both must be blocked if able', () => {
    let s: GameState = scenario([], {
      defs: [PALACE_GUARD, PRIZE_UNICORN, TAUNTING_ELF],
      p1: { battlefield: [{ name: 'Prize Unicorn', since: -1 }, { name: 'Taunting Elf', since: -1 }] },
      p2: { battlefield: [{ name: 'Palace Guard', since: -1 }] },
    });
    for (let i = 0; i < 40 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    const u = find(s, 'Prize Unicorn', 'battlefield', 'p1');
    const e = find(s, 'Taunting Elf', 'battlefield', 'p1');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: u, defender: 'p2' }, { attacker: e, defender: 'p2' }] } as DecisionAnswer);
    for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = pass(s);
    const guard = find(s, 'Palace Guard', 'battlefield', 'p2');
    expect(() => answer(s, { kind: 'declareBlockers', blocks: [{ blocker: guard, attacker: u }] } as DecisionAnswer)).toThrow();
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: guard, attacker: u }, { blocker: guard, attacker: e }] } as DecisionAnswer);
    expect(s.combat?.blockers.find((b) => b.id === guard)?.blocking).toHaveLength(2);
  });
});

describe('own-turn stop after attackers are declared for before-blockers spells', () => {
  it('stops in declareAttackers when the active player can cast Panic', () => {
    let s: GameState = scenario(['Mountain', 'Grizzly Bears'], {
      stops: STOPS,
      defs: [PANIC],
      p1: { battlefield: ['Mountain', { name: 'Grizzly Bears', since: -1 }], hand: ['Panic'] },
      p2: { battlefield: [{ name: 'Grizzly Bears', since: -1 }] },
    });
    for (let i = 0; i < 40 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Grizzly Bears', 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
    expect(s.turn.step).toBe('declareAttackers');
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    expect(legalActions(s, 'p1').some((a) => a.action.type === 'cast' && /Panic/.test(a.label))).toBe(true);
  });
});

describe('CR 610.3 mid-resolution return before "the Ring tempts you"', () => {
  it('returns a creature exiled by Banisher Priest as soon as Claim the Precious destroys the Priest, so it can be chosen as Ring-bearer', () => {
    let s: GameState = scenario(['Plains', 'Swamp', 'Grizzly Bears'], {
      defs: [BANISHER, CLAIM_PRECIOUS],
      p1: { hand: ['Claim the Precious'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Grizzly Bears'] },
      p2: { hand: ['Banisher Priest'], battlefield: ['Plains', 'Plains', 'Plains'] },
    });
    // Advance to p2's main1 so p2 casts Banisher Priest exiling p1's Grizzly Bears.
    for (let i = 0; i < 40 && !(s.turn.activePlayer === 'p2' && s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.pending.player === 'p2'); i++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer);
      else s = pass(s);
    }
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Banisher Priest', 'hand', 'p2') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    for (let i = 0; i < 10 && s.pending?.kind !== 'chooseTargets'; i++) s = pass(s);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] } as DecisionAnswer);
    for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.zones.exile).toHaveLength(1);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.defs[s.objects[id]!.defId]!.name === 'Grizzly Bears')).toHaveLength(0);

    // Advance to p1's main1 and cast Claim the Precious on Banisher Priest.
    for (let i = 0; i < 40 && !(s.turn.activePlayer === 'p1' && s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer);
      else s = pass(s);
    }
    const priest = find(s, 'Banisher Priest', 'battlefield', 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Claim the Precious', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: priest }] } as DecisionAnswer);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = pass(s);

    const returned = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    expect(returned).toBeTruthy();
    expect(s.designations.ring?.p1?.bearer).toBe(returned);
  });
});

describe('Mulldrifter evoke notice and blink return log', () => {
  it('does not log "ability doesn\'t trigger" for evoke when Mulldrifter is cast normally or blinked, and logs "under its owner\'s control" on Ephemerate', () => {
    let s: GameState = scenario(['Island', 'Plains'], {
      defs: [MULLDRIFTER, EPHEMERATE, CLOUDSHIFT],
      p1: {
        hand: ['Mulldrifter', 'Ephemerate'],
        battlefield: ['Island', 'Island', 'Island', 'Island', 'Island', 'Plains'],
        library: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island'],
      },
    });
    s = castAuto(s, 'Mulldrifter');
    for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = pass(s);
    const mull = find(s, 'Mulldrifter', 'battlefield', 'p1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Ephemerate', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: mull }] } as DecisionAnswer);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    for (let i = 0; i < 15 && s.zones.stack.length > 0; i++) {
      if (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false } as DecisionAnswer);
      else s = pass(s);
    }
    const texts = s.log.map((l) => l.text);
    expect(texts.some((t) => /doesn't trigger.*evoke cost was paid/i.test(t))).toBe(false);
    expect(texts.some((t) => /Mulldrifter is put onto the battlefield under its owner's control\./.test(t))).toBe(true);
  });
});

describe('Clash prompt names both revealed cards and the winner', () => {
  it('Lash Out clash question tells the player what both players revealed and who won', () => {
    let s: GameState = scenario(['Mountain', 'Grizzly Bears'], {
      defs: [LASH_OUT],
      p1: { hand: ['Lash Out'], battlefield: ['Mountain', 'Mountain'], library: ['Grizzly Bears'] },
      p2: { battlefield: ['Grizzly Bears'], library: ['Mountain'] },
    });
    const bear = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lash Out', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] } as DecisionAnswer);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    for (let i = 0; i < 10 && s.pending?.kind !== 'yesNo'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.prompt).toBe(
      'Clash (you reveal Grizzly Bears (mana value 2), Bob reveals Mountain (mana value 0); you win the clash): put Grizzly Bears on the bottom of your library?',
    );
  });
});

describe('hexproof from a quality in targeting denial', () => {
  it('names "hexproof from black" instead of plain "hexproof"', () => {
    let s: GameState = scenario(['Swamp', 'Grizzly Bears'], {
      defs: [KNIGHT_OF_GRACE, KNIGHT_OF_MALICE, DOOM_BLADE],
      p1: { hand: ['Doom Blade'], battlefield: ['Swamp', 'Swamp'] },
      p2: { battlefield: ['Knight of Grace', 'Grizzly Bears'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Doom Blade', 'hand', 'p1') });
    expect(s.pending?.kind).toBe('chooseTargets');
    if (s.pending?.kind === 'chooseTargets') {
      const grace = find(s, 'Knight of Grace', 'battlefield', 'p2');
      const entry = s.pending.untargetable?.find((u) => u.id === grace);
      expect(entry?.why).toContain('it has hexproof from black');
    }
  });
});

describe('summoning-sick reason on opponent turn', () => {
  it('says "came under your control last turn" during the opponent\'s turn when the creature entered on your turn', () => {
    let s: GameState = scenario([], {
      defs: [PRODIGAL],
      p1: { battlefield: [{ name: 'Prodigal Pyromancer', since: 1 }] },
      p2: { battlefield: [] },
    });
    // On turn 1 (own turn), it says "this turn".
    expect(activationDenials(s, 'p1', find(s, 'Prodigal Pyromancer', 'battlefield', 'p1'))[0]?.message).toContain('came under your control this turn');

    // Advance to turn 2 (p2's turn), where Prodigal Pyromancer controlledSinceTurn === 1 < turn.number === 2.
    for (let i = 0; i < 40 && s.turn.number === 1; i++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer);
      else s = pass(s);
    }
    expect(s.turn.number).toBe(2);
    expect(activationDenials(s, 'p1', find(s, 'Prodigal Pyromancer', 'battlefield', 'p1'))[0]?.message).toContain('came under your control last turn');
  });
});
