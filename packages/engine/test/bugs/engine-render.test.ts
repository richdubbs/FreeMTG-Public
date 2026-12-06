/**
 * The render gate refuses a model whose words would read the same as the printed text while its meaning differs: a field with no wording (design 3.3), a
 * wrapper keyword without the restrictions it gives (CR 602.5b), "those creatures" for a group that leaves a target out and "another target" that differs
 * from only some of the earlier targets (CR 115.3), bare "other" leaving out an object other than the one named last (CR 109.2, 608.2c), "blocks or becomes
 * blocked by X" with a block of any creature (CR 509.3b, 509.3d), enum values falling to another value's words, and kept effects nobody gates (design 6.6).
 */
import { describe, expect, it } from 'vitest';
import { renderGate } from '../../src/index';
import { verifyAbility } from '../../src/parser/lower/verify';
import { compiledDef } from '../fixtures';

function ability(name: string, pred: (a: any) => boolean = () => true): { ab: any; ctx: any; lines: string[] } {
  const d: any = compiledDef(name);
  const f = (d.faces ?? [d])[0];
  const ctx = { selfNames: [f.name ?? name, 'this token'], selfTypes: [...(f.types ?? []), ...(f.subtypes ?? [])] };
  const ab = (f.abilities ?? []).find((a: any) => a.kind !== 'keyword' && typeof a.text === 'string' && pred(a));
  return { ab, ctx, lines: String(ab.text).split('\n') };
}

/** Does the gate accept the card's own model, and the model changed by `mut`? */
function gate(name: string, mut: (a: any) => void, pred?: (a: any) => boolean): { own: boolean; changed: boolean } {
  const { ab, ctx, lines } = ability(name, pred);
  const a = JSON.parse(JSON.stringify(ab));
  mut(a);
  let changed: boolean;
  try { changed = renderGate(a, lines, ctx).ok; } catch { changed = false; }
  return { own: renderGate(ab, lines, ctx).ok, changed };
}

const refused = (name: string, mut: (a: any) => void, pred?: (a: any) => boolean): void => expect(gate(name, mut, pred)).toEqual({ own: true, changed: false });

describe('a field with no wording is refused, never dropped', () => {
  const FILTER: [string, unknown][] = [
    ['hadToAttack', true], ['enteredFrom', 'graveyard'], ['attachedWithName', 'Sword'], ['targetsOnlyPlayer', true], ['protector', 'you'], ['pairedWith', { types: ['Creature'] }],
    ['couldAttackThisTurn', true], ['manaSpentFrom', 'Artifact'], ['firstCastOf', { types: ['Creature'] }], ['firstCastManaFrom', 'Treasure'], ['enteredUnderYourControl', true],
    ['attackingBattle', true], ['auraMovesToSharing', { controller: true }],
  ];
  for (const [k, v] of FILTER) {
    it(`Murder and Wrath of God with the filter field ${k}`, () => {
      refused('Murder', (a) => { a.effect.targets[0].filter[k] = v; });
      refused('Wrath of God', (a) => { a.effect.steps[0].what.filter[k] = v; });
    });
  }
  for (const [k, v] of [['putBy', 'opponent'], ['cause', 'resolve'], ['byOpponent', true], ['notCycled', true]] as [string, unknown][]) {
    it(`Doomed Traveler "When ~ dies" with ${k}`, () => refused('Doomed Traveler', (a) => { a.trigger.on[0][k] = v; }, (a) => a.kind === 'triggered'));
  }
  for (const [k, v] of [['opponentsOnly', true], ['anyGraveyard', true], ['entersTapped', true], ['ownOnly', true], ['ifXAtMost', 3], ['uses', 1]] as [string, unknown][]) {
    it(`Crucible of Worlds with the permission field ${k}`, () => refused('Crucible of Worlds', (a) => { a.effects[0][k] = v; }));
  }
  for (const [k, v] of [['chooserControls', true], ['chooserElse', 'anOpponent'], ['divide', { what: 'damage', total: 3 }]] as [string, unknown][]) {
    it(`Murder's target with ${k}`, () => refused('Murder', (a) => { a.effect.targets[0][k] = v; }));
  }
});

describe('a wrapper keyword gives its restrictions only when they are there (CR 602.5b)', () => {
  it('Arni Brokenbrow: Boast without its limit or its condition', () => {
    refused('Arni Brokenbrow', (a) => { delete a.limit; delete a.onlyIf; });
    refused('Arni Brokenbrow', (a) => { delete a.limit; });
    refused('Arni Brokenbrow', (a) => { delete a.onlyIf; });
  });
});

describe('"those creatures" and "other target" (CR 115.3, 608.2c)', () => {
  it('Arm the Cathars: the vigilance group without the third target', () => refused('Arm the Cathars', (a) => { a.effect.steps[1].effects[0].affects.of.pop(); }));
  it('Arm the Cathars: the third target distinct from the first only', () => refused('Arm the Cathars', (a) => { a.effect.targets[2].distinctFrom = ['t0']; }));
});

describe('bare "other" leaves out the object named last (CR 109.2, 608.2c)', () => {
  it('Abyssal Harvester: "all other Nightmare tokens" leaving out the target or the exiled card', () => {
    refused('Abyssal Harvester', (a) => { a.effect.steps[2].what.filter.not.is = { ref: 'target', id: 't0' }; });
    refused('Abyssal Harvester', (a) => { a.effect.steps[2].what.filter.not.is = { ref: 'bound', name: 'moved' }; });
  });
});

describe('"blocks or becomes blocked by X" (CR 509.3b, 509.3d)', () => {
  it('Amphibious Kavu with a block of any creature', () => refused('Amphibious Kavu', (a) => { delete a.trigger.on[0].attacker; }));
});

describe('each enum value has its own words', () => {
  it('All Good Things...: share all colors', () => refused('All Good Things...', (a) => { a.effect.steps[0].cond.what = 'allColors'; }, (a) => a.chapters?.includes(4)));
  it('Academic Probation: a kind of card name on a choice of a color', () => refused('Academic Probation', (a) => { a.effect.modes.options[0].program.steps[0].what = 'color'; }));
  it("Amzu, Swarm's Hunger: a limit on the trigger is not \"do this only once each turn\"", () => refused("Amzu, Swarm's Hunger", (a) => { delete a.limit.action; }, (a) => a.kind === 'triggered'));
});

describe('the kept effect of a manual ability inside a Class level (design 6.6)', () => {
  it('is not kept, with no text to check it against', () => {
    const effect = { targets: [], steps: [{ op: 'createToken', who: { ref: 'you' }, count: 1, token: { predefined: 'Treasure' } }] };
    const text = 'Whenever you gain life for the first time each turn, create a 3/3 green Raccoon creature token.';
    const def: any = { kind: 'classLevel', text: `{2}{G}: Level 2\n${text}`, level: 2, cost: { mana: [{ kind: 'generic', amount: 2 }, { kind: 'colored', color: 'G' }] },
      abilities: [{ kind: 'manual', text, shape: 'triggered', reason: 'test', effect }] };
    const w = verifyAbility(def, def.text.split('\n'), { selfNames: ["Gourmand's Talent"], selfTypes: ['Enchantment', 'Class'] } as any, { cardHasX: false, layout: 'class' });
    expect((w.def as any).abilities[0].kind).toBe('manual');
    expect((w.def as any).abilities[0].effect).toBeUndefined();
  });
});

describe('review: the remaining shapes', () => {
  const FIELDS: [string, unknown][] = [['emblem', true], ['canTargetOnly', { types: ['Land'] }], ['abilityTapCost', true], ['prepared', true], ['attachedWithLegendary', true],
    ['backupAbility', true], ['loyaltyAbility', true], ['targetsOnlyOpponent', true], ['wasBlockedThisTurn', false], ['foretold', false]];
  for (const [k, v] of FIELDS) it(`Murder with the filter field ${k}`, () => refused('Murder', (a) => { a.effect.targets[0].filter[k] = v; }));
  for (const [k, v] of [['opponentsOnly', true], ['laterTurn', true], ['entersTapped', true], ['ifXAtMost', 3], ['uses', 1]] as [string, unknown][]) {
    it(`Future Sight: the cast permission from the top of the library with ${k}`, () => refused('Future Sight', (a) => { const p = a.effects.find((e: any) => e.s === 'permit' && e.action === 'cast'); p[k] = v; }, (a) => (a.effects ?? []).some((e: any) => e.s === 'permit' && e.action === 'cast')));
  }
  for (const n of ['Emet-Selch of the Third Seat', "G'raha Tia, Scion Reborn", 'Planetarium of Wan Shi Tong']) {
    it(`${n}: a limit on the trigger is not "do this only once each turn"`, () => refused(n, (a) => { delete a.limit.action; }, (a) => a.limit?.action === true));
  }
  it('the cards whose wording is beside the noun phrase stay accepted', () => {
    for (const n of ['Wall of Shadows', 'Yume, Chronicler of Valor', 'Joyful Stormsculptor', 'Brudiclad, Telchor Engineer', 'The Promise of Kahless', 'Arcbond', 'Dark Dabbling']) {
      const d: any = compiledDef(n);
      expect(d.automation?.level, n).toBe('full');
    }
  });
});

describe('"each other" after an object named again is other than that object (CR 109.2, 608.2c)', () => {
  const text = 'Target creature gets +2/+0 until end of turn. Tap target artifact. That creature deals damage equal to its power to each other creature.';
  const t0 = { ref: 'target', id: 't0' };
  const model = (other: unknown) => ({ kind: 'spell', text, effect: {
    targets: [
      { id: 't0', kind: 'object', min: 1, max: 1, text: 'target creature', filter: { types: ['Creature'] } },
      { id: 't1', kind: 'object', min: 1, max: 1, text: 'target artifact', filter: { types: ['Artifact'] } },
    ],
    steps: [
      { op: 'effect', effects: [{ s: 'continuous', affects: t0, mods: [{ layer: '7c', power: 2, toughness: 0 }] }], duration: { d: 'endOfTurn' } },
      { op: 'tap', what: { ref: 'target', id: 't1' } },
      { op: 'damage', source: t0, to: { ref: 'each', filter: { types: ['Creature'], not: { is: other } } }, amount: { q: 'stat', stat: 'power', of: t0 } },
    ],
  } });
  const ok = (m: unknown): boolean => { try { return renderGate(m as never, [text], { selfNames: ['Test Card'], selfTypes: ['Instant'] } as never).ok; } catch { return false; } };
  it('other than the creature named last is accepted; other than the artifact is refused', () => {
    expect([ok(model(t0)), ok(model({ ref: 'target', id: 't1' }))]).toEqual([true, false]);
  });
});
