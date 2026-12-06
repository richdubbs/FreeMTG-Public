/** Engine effects fixes: defending player of another attacker, draw counts, token copies, replacement labels, damage source choices, last known information. */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '../../../src/index';
import { answer, find, legal, pass, scenario } from '../../m3/scenario';
import { act, concede, lifeOf, mpScenario, passUntil, resolveStack } from '../../m12/rules/helpers';
import { activate, cast, drive, resolveAll, target } from '../cr-examples/helpers';

const card = (name: string, type: string, text: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [] } as OracleCard);
const logSince = (s: GameState, n: number): string[] => s.log.slice(n).map((e) => e.text);

const settle = (s0: GameState): GameState => {
  let s = s0;
  for (let i = 0; i < 200 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority') && !s.result; i++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
  }
  return s;
};

describe('"defending player" of a trigger on another creature\'s attack (CR 506.2, 508.5)', () => {
  it('Brutal Hordechief attacks Bob, Grizzly Bears attacks Carol: each loses 1', () => {
    const s0 = mpScenario({ cards: ['Brutal Hordechief', 'Grizzly Bears'], zones: { p1: { battlefield: ['Brutal Hordechief', 'Grizzly Bears'] } } });
    const h = find(s0, 'Brutal Hordechief', 'battlefield', 'p1'), b = find(s0, 'Grizzly Bears', 'battlefield', 'p1');
    let s = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers', 'declare attackers');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: h, defender: 'p2' }, { attacker: b, defender: 'p3' }] });
    s = settle(s);
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2'), lifeOf(s, 'p3'), lifeOf(s, 'p4')]).toEqual([22, 19, 19, 20]);
  });
  it('Squall, Gunblade Duelist: one trigger per attacked opponent, each at the player that group attacks', () => {
    let s = mpScenario({ cards: ['Squall, Gunblade Duelist', 'Grizzly Bears', 'Mountain', 'Swamp'], zones: { p1: { hand: ['Squall, Gunblade Duelist'], battlefield: ['Grizzly Bears', 'Mountain', 'Plains', 'Swamp'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Squall, Gunblade Duelist', 'hand', 'p1') } as never);
    for (let i = 0; i < 30 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 2 });
      else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    const squall = find(s, 'Squall, Gunblade Duelist', 'battlefield', 'p1'), b = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s = passUntil(s, (x) => x.turn.number === 5 && x.pending?.kind === 'declareAttackers', 'declare attackers on turn 5', 400);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: squall, defender: 'p2' }, { attacker: b, defender: 'p3' }] });
    s = settle(s);
    expect([lifeOf(s, 'p2'), lifeOf(s, 'p3')]).toEqual([17, 17]);
  });
});

describe('"each player draws N" determines N once (CR 608.2h)', () => {
  it('"Each player draws cards equal to the number of cards in your hand": both players draw 2', () => {
    const even = card('Even Draw', 'Sorcery', 'Each player draws cards equal to the number of cards in your hand.');
    let s = scenario(['Grizzly Bears'], { defs: [even], p1: { hand: ['Even Draw', 'Grizzly Bears', 'Grizzly Bears'] } });
    const hand2 = s.zones.hand.p2!.length;
    s = resolveAll(cast(s, 'Even Draw'));
    expect([s.zones.hand.p1!.length, s.zones.hand.p2!.length - hand2]).toEqual([4, 2]);
  });
});

describe('a token copy that was not created is not logged as created', () => {
  it('"that player creates a token that\'s a copy": the player conceded first', () => {
    const mirror = card('Mirror', 'Artifact', "Whenever a player casts a spell, that player creates a token that's a copy of this artifact.");
    const zap = card('Zap', 'Instant', 'You gain 1 life.');
    let s = mpScenario({ players: 3, defs: [mirror, zap], zones: { p1: { battlefield: ['Mirror'] }, p2: { hand: ['Zap'] } } });
    s = act(s, { type: 'pass', player: 'p1' });
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Zap', 'hand') });
    for (let i = 0; i < 10 && s.pending?.kind !== 'priority'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    const n = s.log.length;
    s = resolveStack(concede(s, 'p2').state);
    expect(logSince(s, n).filter((l) => /creates .*cop/.test(l))).toEqual([]);
  });
});

describe('a quantity that cannot be determined is logged in words', () => {
  it('Hama, the Bloodbender exiles nothing: no internal quantity in the log', () => {
    let s = scenario(['Hama, the Bloodbender', 'Island', 'Swamp', 'Forest'], { p1: { hand: ['Hama, the Bloodbender'], battlefield: ['Island', 'Island', 'Swamp', 'Swamp', 'Forest', 'Forest'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Hama, the Bloodbender', 'hand', 'p1') });
    for (let i = 0; i < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseTargets') s = answer(s, target('p2'));
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    expect(s.zones.battlefield.some((id) => getChars(s, id).name === 'Hama, the Bloodbender')).toBe(true);
    expect(s.log.filter((e) => e.text.includes('{"'))).toEqual([]);
    expect(s.log.some((e) => /does nothing: The mana value it needs can't be determined/.test(e.text))).toBe(true);
  });
});

describe('the CR 616.1 order question: labels in the card\'s words, and not asked when the order cannot matter', () => {
  for (const [others, tapped] of [[3, true], [2, false]] as const) {
    it(`Thran Portal with ${others} other lands: only the basic land type is asked; ${tapped ? 'tapped' : 'untapped'}`, () => {
      let s = scenario(['Thran Portal', 'Island'], { p1: { hand: ['Thran Portal'], battlefield: Array(others).fill('Island') as string[] } });
      s = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Thran Portal', 'hand', 'p1') });
      const asked: string[] = [];
      for (let i = 0; i < 5 && s.pending?.kind !== 'priority'; i++) {
        const d = s.pending!;
        asked.push(d.kind);
        if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: 'Swamp' });
        else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
      }
      expect(asked).toEqual(['chooseName']);
      expect(s.objects[find(s, 'Thran Portal', 'battlefield', 'p1')]!.tapped).toBe(tapped);
      expect(getChars(s, find(s, 'Thran Portal', 'battlefield', 'p1')).subtypes).toContain('Swamp');
    });
  }
});

describe('"a red source of your choice" leaves out sources a rule made colorless for damage (CR 609.7a)', () => {
  it('Circle of Protection: Red under Ghostly Flame offers neither Ghostly Flame nor Lightning Bolt', () => {
    let s = scenario(['Circle of Protection: Red', 'Ghostly Flame', 'Lightning Bolt', 'Plains', 'Mountain'], {
      p1: { battlefield: ['Circle of Protection: Red', 'Plains', 'Plains', 'Plains'] },
      p2: { hand: ['Lightning Bolt'], battlefield: ['Ghostly Flame', 'Mountain', 'Mountain'] } });
    s = pass(s);
    s = cast(s, 'Lightning Bolt', [target('p1')], 'p2'); s = pass(s);
    s = activate(s, find(s, 'Circle of Protection: Red', 'battlefield', 'p1'), []);
    s = pass(s); s = pass(s);
    const offered = s.pending?.kind === 'chooseObjects' ? s.pending.options : [];
    expect(offered).toEqual([]);
  });
});

describe('last known information of a creature a replacement put into a library (CR 608.2h)', () => {
  it('Devour Flesh: Darksteel Colossus is shuffled into the library; Bob still gains 11 life', () => {
    const s0 = scenario(['Devour Flesh', 'Darksteel Colossus', 'Swamp'], { p1: { hand: ['Devour Flesh'], battlefield: ['Swamp', 'Swamp'] }, p2: { battlefield: ['Darksteel Colossus'] } });
    const s = resolveAll(cast(s0, 'Devour Flesh', [target('p2')]));
    expect(s.zones.battlefield.some((id) => getChars(s, id).name === 'Darksteel Colossus')).toBe(false);
    expect(lifeOf(s, 'p2')).toBe(31);
  });
});

describe('a token copy of a mutated creature has the abilities of every card in it (CR 702.140e, 731.2a)', () => {
  it('Mythos of Illuna on Serra Angel with Gemrazer mutated under it', () => {
    let s = scenario(['Gemrazer', 'Serra Angel', 'Mythos of Illuna', 'Mimic Vat', 'Forest', 'Island'], {
      p1: { hand: ['Gemrazer', 'Mythos of Illuna'], battlefield: ['Serra Angel', 'Forest', 'Forest', 'Forest', 'Island', 'Island', 'Island', 'Island'] }, p2: { battlefield: ['Mimic Vat'] } });
    const angel = find(s, 'Serra Angel', 'battlefield');
    const la = legal(s, 'p1').find((a) => /Gemrazer \(mutate\)/.test(a.label));
    expect(la).toBeDefined();
    s = drive(act(s, la!.action), [target(angel)]);
    s = resolveAll(s, [{ kind: 'chooseOption', ids: ['under'] }, target(find(s, 'Mimic Vat', 'battlefield'))]);
    expect(s.objects[angel] ?? s.zones.battlefield.map((id) => s.objects[id]!).find((o) => o.components !== undefined)).toBeDefined();
    s = resolveAll(cast(s, 'Mythos of Illuna', [target(angel)]));
    const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
    expect(token).toBeDefined();
    expect(getChars(s, token).keywords.map((k) => k.keyword).sort()).toEqual(['flying', 'mutate', 'reach', 'trample', 'vigilance']);
  });
});

describe('a prevention effect keeps its follow-up after its controller left the game (CR 800.4a)', () => {
  const run = (leaves: boolean): number => {
    let s = mpScenario({ players: 3, cards: ['Test of Faith', 'Shock', 'Mountain', 'Grizzly Bears'], zones: { p1: { battlefield: ['Plains', 'Plains'], hand: ['Test of Faith'] }, p2: { battlefield: ['Mountain'], hand: ['Shock'] }, p3: { battlefield: ['Grizzly Bears'] } } });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s = resolveStack(cast(s, 'Test of Faith', [target(bears)]));
    s = leaves ? concede(s, 'p1').state : act(s, { type: 'pass', player: 'p1' });
    s = resolveStack(cast(s, 'Shock', [target(bears)], 'p2'));
    return s.objects[bears]?.zone === 'battlefield' ? (s.objects[bears]!.counters['+1/+1'] ?? 0) : -1;
  };
  it('Test of Faith on Carol\'s Grizzly Bears, Alice concedes, Bob Shocks the Bears: 2 counters', () => {
    expect([run(false), run(true)]).toEqual([2, 2]);
  });
});

describe('Academy Manufactor with another token replacement (CR 614.5, 616.1, 616.1e)', () => {
  const resolvePicking = (s0: GameState, first?: RegExp): GameState => {
    let t = s0;
    for (let i = 0; i < 60 && (t.zones.stack.length > 0 || t.pending?.kind !== 'priority'); i++) {
      const d = t.pending!;
      if (d.kind === 'priority') t = pass(t);
      else if (d.kind === 'chooseReplacement') t = answer(t, { kind: 'chooseReplacement', id: (d.options.find((o) => first?.test(o.label)) ?? d.options[0]!).id });
      else if (d.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    return t;
  };
  const treasure = (others: string[], first?: RegExp): string[] => {
    const s0 = scenario(['Academy Manufactor', 'Black Market Tycoon', ...others], { p1: { battlefield: ['Academy Manufactor', 'Black Market Tycoon', ...others] } });
    const s = resolvePicking(activate(s0, find(s0, 'Black Market Tycoon', 'battlefield')), first);
    return s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token').map((id) => getChars(s, id).name).sort();
  };
  const each = (n: number): string[] => ['Clue Token', 'Food Token', 'Treasure Token'].flatMap((x) => Array(n).fill(x) as string[]).sort();
  it('Xorn first: 2 of each', () => expect(treasure(['Xorn'], /^Xorn/)).toEqual(each(2)));
  it('Peregrin Took first: 2 of each', () => expect(treasure(['Peregrin Took'], /^Peregrin/)).toEqual(each(2)));
  it('Academy Manufactor first, then Xorn: 1 of each and a Treasure', () => expect(treasure(['Xorn'], /^Academy/)).toEqual([...each(1), 'Treasure Token'].sort()));
  it('two Academy Manufactors: 3 of each', () => expect(treasure(['Academy Manufactor'])).toEqual(each(3)));
  it('Academy Manufactor first, then Chatterfang: 3 tokens and 3 Squirrels', () => {
    const names = treasure(['Chatterfang, Squirrel General'], /^Academy/);
    expect(names.filter((n) => /Squirrel/.test(n)).length).toBe(3);
    expect(names.filter((n) => !/Squirrel/.test(n))).toEqual(each(1));
  });
  it('Xorn, Academy Manufactor, then Chatterfang: 2 of each and 6 Squirrels', () => {
    const s0 = scenario(['Academy Manufactor', 'Black Market Tycoon', 'Xorn', 'Chatterfang, Squirrel General'], { p1: { battlefield: ['Academy Manufactor', 'Black Market Tycoon', 'Xorn', 'Chatterfang, Squirrel General'] } });
    const order = [/^Xorn/, /^Academy/];
    let s = activate(s0, find(s0, 'Black Market Tycoon', 'battlefield'));
    for (let i = 0; i < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseReplacement') { const re = order.find((r) => d.options.some((o) => r.test(o.label))); s = answer(s, { kind: 'chooseReplacement', id: (d.options.find((o) => re?.test(o.label)) ?? d.options[0]!).id }); }
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    const names = s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token').map((id) => getChars(s, id).name);
    expect(names.filter((n) => /Squirrel/.test(n)).length).toBe(6);
    expect(names.filter((n) => !/Squirrel/.test(n)).sort()).toEqual(each(2));
  });
  it('the order question names each effect by its text', () => {
    const s0 = scenario(['Academy Manufactor', 'Black Market Tycoon', 'Xorn'], { p1: { battlefield: ['Academy Manufactor', 'Black Market Tycoon', 'Xorn'] } });
    let s = activate(s0, find(s0, 'Black Market Tycoon', 'battlefield'));
    for (let i = 0; i < 10 && s.pending?.kind !== 'chooseReplacement'; i++) s = pass(s);
    expect((s.pending as { options: { label: string }[] }).options.map((o) => o.label).sort()).toEqual([
      'Academy Manufactor: If you would create a Clue, Food, or Treasure token, instead create one of each.',
      'Xorn: If you would create one or more Treasure tokens, instead create those tokens plus an additional Treasure token.',
    ]);
  });
});

describe('an Aura put onto the battlefield without being cast chooses a player or a graveyard card to enchant (CR 303.4f)', () => {
  const reclaim = (aura: string, extra: { p1Graveyard?: string[]; p2Graveyard?: string[] } = {}, answers: (s: GameState, d: NonNullable<GameState['pending']>) => DecisionAnswer | undefined = () => undefined): GameState => {
    let s = scenario(["Sevinne's Reclamation", aura, 'Serra Angel', 'Plains', 'Swamp'], { p1: { hand: ["Sevinne's Reclamation"], graveyard: [aura, ...(extra.p1Graveyard ?? [])], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { graveyard: extra.p2Graveyard ?? [] } });
    s = cast(s, "Sevinne's Reclamation", [target(find(s, aura, 'graveyard', 'p1'))]);
    for (let i = 0; i < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') { s = pass(s); continue; }
      if (d.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
      const a = answers(s, d);
      if (!a) throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
      s = answer(s, a);
    }
    return s;
  };
  it("Curse of the Pierced Heart: Alice chooses Bob, it enchants him", () => {
    const asked: string[] = [];
    const s = reclaim('Curse of the Pierced Heart', {}, (_s, d) => { asked.push(d.kind); return d.kind === 'chooseOption' ? { kind: 'chooseOption', ids: ['p2'] } : undefined; });
    expect(asked).toEqual(['chooseOption']);
    const curse = find(s, 'Curse of the Pierced Heart', 'battlefield', 'p1');
    expect(s.objects[curse]!.attachedTo).toBe('p2');
  });
  it('Overencumbered (enchant opponent): Bob is the only player it can enchant (no question); Bob creates a Clue, a Food and a Junk', () => {
    let offered: string[] = [];
    const s = reclaim('Overencumbered', {}, (_s, d) => {
      if (d.kind !== 'chooseOption') return undefined;
      offered = d.options.map((o) => o.id);
      return { kind: 'chooseOption', ids: ['p2'] };
    });
    expect(offered).toEqual([]);
    expect(s.objects[find(s, 'Overencumbered', 'battlefield', 'p1')]!.attachedTo).toBe('p2');
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p2').length).toBe(3);
  });
  it("Animate Dead: Alice chooses Bob's Serra Angel in his graveyard; it returns under her control enchanted", () => {
    const s = reclaim('Animate Dead', { p2Graveyard: ['Serra Angel'] }, (st, d) => (d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: [find(st, 'Serra Angel', 'graveyard', 'p2')] } : undefined));
    const angel = find(s, 'Serra Angel', 'battlefield');
    expect(s.objects[angel]!.controller).toBe('p1');
    expect(s.objects[find(s, 'Animate Dead', 'battlefield', 'p1')]!.attachedTo).toBe(angel);
    expect(String(getChars(s, angel).power)).toBe('3');
  });
  it('Animate Dead with no creature card in a graveyard stays in the graveyard', () => {
    const s = reclaim('Animate Dead');
    expect(s.zones.graveyard.p1!.some((id) => getChars(s, id).name === 'Animate Dead')).toBe(true);
  });
});

describe('the total toughness of creatures sacrificed this way counts one a replacement put into a library (CR 608.2h)', () => {
  it('Bears (2) and Darksteel Colossus (11): 13 life', () => {
    const feast = card('Shared Feast', 'Sorcery', 'Each player sacrifices a creature. You gain life equal to the total toughness of the creatures sacrificed this way.');
    let s = scenario(['Grizzly Bears', 'Darksteel Colossus'], { defs: [feast], p1: { hand: ['Shared Feast'], battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Darksteel Colossus'] } });
    s = resolveAll(cast(s, 'Shared Feast'));
    expect(lifeOf(s, 'p1')).toBe(33);
  });
});
