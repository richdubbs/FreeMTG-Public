/**
 * Commander group B, part 2, round edh-b-26 (the hard remainder of the EDHREC top 30,000): the template data of parser/templates/zz-cloud/edh-b-26.json (see the file) and the round's parser, lowering,
 * engine and renderer changes, tested at the end of this file and in edh-b-26-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhB26 from '../../../src/parser/templates/zz-cloud/edh-b-26.json';
import review from '../../m5/golden/cards/edh-b-26-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhB26 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the card of the EDHREC top 30,000 that prints the wording and is full
  'eff.edhb26.cast.obj.fromYourGraveyard.thisTurn': ['Skyclave Shade'],
  'eff.edhb26.linked.returnOthers.battlefield': ['Mysterious Limousine'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-26 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-26.json, path order: after edh-b-2, before edh-b-3) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-26.json');
    expect(files.indexOf('zz-cloud/edh-b-26.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-2.json'));
    expect(files.indexOf('zz-cloud/edh-b-26.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-3.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb26.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhb26\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(9);
    }
  });
  it('design 6.9: a stable template has its evidence: three or more hand-verified golden cards, or (a recorded deviation) the one card that prints the wording', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH.filter((x) => x.status === 'stable')) {
      const cards = golden.filter((g) => g.verified.includes(`(${t.id}`) || g.verified.includes(` ${t.id}`) || g.verified.includes(`${t.id},`)).map((g) => g.card);
      if (NARROW[t.id] !== undefined) for (const n of NARROW[t.id]!) expect(cards, t.id).toContain(n);
      else expect(cards.length, t.id).toBeGreaterThanOrEqual(3);
    }
    for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full');
  });
  it('guard G3: a critical word a pattern spells out is listed in `consumes`', () => {
    for (const t of MECH) {
      const words = t.pattern.toLowerCase().replace(/\{[^}]*:[^}]*\}/g, ' ').split(/[^a-z']+/).filter(Boolean);
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'chosen', 'additional', 'except', "can't", 'would', 'next', 'then', 'during']) {
        if (words.includes(w)) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
      }
    }
  });
});

describe('edh-b-26 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id} (${t.cr.join(', ')}): every example parses with it, is automated and passes the render gate; counter-examples do not give the same JSON`, () => {
      const first = parsedWith(t, t.examples[0]!.text);
      for (const e of t.examples) {
        const f = parsedWith(t, e.text);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities), `${e.text}: ${JSON.stringify(f.abilities)} ${JSON.stringify(f.diagnostics)}`).toBe(true);
        expect(f.gate.every((g) => g.ok), `${e.text}: ${JSON.stringify(f.gate)}`).toBe(true);
        expect(f.diagnostics.filter((d) => d.level === 'manual'), e.text).toEqual([]);
        if (e.expect !== undefined) expect(bare(f.abilities), e.text).toEqual(e.expect);
      }
      for (const c of t.counterExamples) {
        const f = parsedWith(t, c);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});

/** Near-miss mutations of one example (design 6.8 G9): each must not parse, or parse to different JSON. */
function nearMisses(text: string): string[] {
  const body = text.replace(/\.$/, '');
  const out = [`${body} unless it is blue.`, `${body} instead.`, `${body} at random.`, `${body} twice.`, `${body} if able.`, `${body} until end of turn.`];
  const swaps: [RegExp, string][] = [
    [/\bmore\b/, 'fewer'], [/\badditional\b/, 'other'], [/\bshares\b/, 'lacks'], [/\bor less\b/, 'or greater'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-b-26 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of MECH) {
    it(`${t.id}: an appended "unless/instead/at random/twice/if able/until end of turn" or a swapped key word never gives the example's JSON`, () => {
      for (const e of t.examples) {
        const orig = parsedWith(t, e.text);
        for (const m of nearMisses(e.text)) {
          if (m === e.text) continue;
          const f = parsedWith(t, m);
          expect(automated(f.abilities) && f.gate.every((g) => g.ok) && jsonKey(f.abilities) === jsonKey(orig.abilities), m).toBe(false);
        }
      }
    });
  }
});

describe('edh-b-26 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?\b/.test(words[i + 1] ?? '')) return; // a counter's kind is any word (CR 122.1): "a blorfty counter" is a counter kind, not nonsense
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000);
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-b-26 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-26 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
    const lines = new Set<string>();
    for (const c of index ?? []) {
      for (const text of [c.oracle_text, ...(c.card_faces ?? []).map((x) => x.oracle_text)]) {
        if (typeof text !== 'string') continue;
        for (const l of text.split('\n')) {
          lines.add(l.trim());
          lines.add(l.replaceAll(c.name, '~').replace(/\bthis (creature|land|artifact|enchantment|Aura|spell|card|Equipment)\b/gi, '~').trim());
        }
      }
    }
    const verbatim = MECH.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);
});




// ---- the round's parser, lowering and renderer changes -----------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string, extra: Record<string, string> = {}) => parseCard(card('Test Card', type, text, { ...(/Creature/.test(type) ? { power: '2', toughness: '2' } : {}), ...extra }), OPTS).faces[0]!;

describe('edh-b-26 parser and renderer: "creatures with morph abilities" (parser/holes/filter.ts, render/np.ts; CR 702.37a, 702.37e)', () => {
  it('a creature that has morph or megamorph; "other than ~" follows the description', () => {
    const f = face('Creature — Illusion', 'When ~ enters, turn any number of target creatures with morph abilities other than ~ face down.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"keyword":["morph","megamorph"]');
    expect(JSON.stringify(f.abilities)).toContain('"other":true');
  });
  it('another kind of ability named that way is not read (the negative case)', () => {
    expect(fullyAutomated(face('Creature — Illusion', 'When ~ enters, turn any number of target creatures with disguise abilities other than ~ face down.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Illusion', 'When ~ enters, turn any number of target creatures with morph ability other than ~ face down.'))).toBe(false);
  });
});

describe('edh-b-26 lowering: "it" in a trigger that works from your graveyard is the card itself (parser/lower/ability.ts#exiledSelfItApplies; CR 113.6m, 603.4)', () => {
  it('"if ~ is in your graveyard ..., you may cast it from your graveyard this turn" permits casting that card until end of turn', () => {
    const f = face('Creature — Shade', 'Whenever a land you control enters, if ~ is in your graveyard and it\'s your turn, you may cast it from your graveyard this turn.');
    expect(fullyAutomated(f)).toBe(true);
    expect(f.templatesUsed).toContain('eff.edhb26.cast.obj.fromYourGraveyard.thisTurn');
    expect(JSON.stringify(f.abilities)).toContain('"s":"permit","who":{"ref":"you"},"action":"cast","of":{"is":{"ref":"self"}}');
  });
  it('a card other than the one the ability is on, or another zone, is not read so (the negative cases)', () => {
    expect(face('Creature — Shade', 'Whenever a land you control enters, you may cast target creature card from your graveyard this turn.').templatesUsed).not.toContain('eff.edhb26.cast.obj.fromYourGraveyard.thisTurn'); // (the older reading of a target card, see the review fixes below)
    expect(fullyAutomated(face('Creature — Shade', 'Whenever a land you control enters, if ~ is in your graveyard, you may cast it from your library this turn.'))).toBe(false);
  });
});

describe('edh-b-26 parser and lowering: "until the end of that turn" (parser/holes/dur.ts, parser/lower/that-turn-edhb26.ts; CR 603.7a, 611.2a)', () => {
  it('inside a delayed trigger timed by a step it is until end of turn', () => {
    const f = face('Creature — Slug', '{5}: At the beginning of your next upkeep, ~ gains flying until the end of that turn.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"duration":{"d":"endOfTurn"}');
    expect(JSON.stringify(f.abilities)).not.toContain('$thatTurn');
  });
  it('outside a delayed trigger there is no "that turn": not read (the negative case)', () => {
    expect(fullyAutomated(face('Creature — Slug', '{5}: ~ gains flying until the end of that turn.'))).toBe(false);
    expect(fullyAutomated(face('Sorcery', 'Target creature gains flying until the end of that turn.'))).toBe(false);
  });
  it('the chosen basic land type is stored where "landwalk of the chosen type" reads it (lowerChosenLandwalk; CR 702.14a)', () => {
    const f = face('Creature — Slug', '{5}: At the beginning of your next upkeep, choose a basic land type. ~ gains landwalk of the chosen type until the end of that turn.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('landType');
    expect(s).not.toContain('chosenCreatureType');
  });
});

describe('edh-b-26 parser and renderer: "if those creatures have total power N or greater" (parser/holes/cond.ts, render/cond.ts; CR 608.2c, 608.2h)', () => {
  it('the sum of the power of the creatures the sentence before affected', () => {
    const f = face('Creature — Robot', 'Whenever ~ attacks, attacking creatures you control gain indestructible until end of turn. If those creatures have total power 8 or greater, convert ~.');
    expect(JSON.stringify(f.abilities)).toContain('"q":"stat","stat":"power","of":{"ref":"bound"');
    expect(JSON.stringify(f.abilities)).toContain('"sum":true');
    expect(f.gate.every((g) => g.ok)).toBe(true);
  });
  it('with no creatures named before, "those creatures" is nothing: not read (the negative case)', () => {
    expect(fullyAutomated(face('Creature — Robot', 'Whenever ~ attacks, if those creatures have total power 8 or greater, draw a card.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Robot', 'Whenever ~ attacks, attacking creatures you control gain indestructible until end of turn. If those creatures have total toughness 8 or greater, draw a card.'))).toBe(false);
  });
});

describe('edh-b-26 parser and renderer: "becomes the target of an ability of a <permanent>" (parser/holes/event.ts#stackSources, render/np.ts; CR 113.7a, 603.2)', () => {
  it('an ability whose source matches the description', () => {
    const f = face('Creature — Minotaur', 'Whenever another creature becomes the target of an ability of a land you control named Labyrinth of Skophos, you may have ~ fight that creature.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"stackKind":"ability","abilitySource":{');
  });
  it('a spell of a permanent, or an ability of a player, is not read (the negative cases)', () => {
    expect(fullyAutomated(face('Creature — Minotaur', 'Whenever another creature becomes the target of a spell of a land you control, you may have ~ fight that creature.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Minotaur', 'Whenever another creature becomes the target of an ability of an opponent, you may have ~ fight that creature.'))).toBe(false);
  });
});

describe('edh-b-26 lowering: an exile "until ~ leaves the battlefield" read by "this way" and by "each other card exiled with ~" (parser/lower/conditions.ts#movedFits, parser/parse.ts#selfLinkable, parser/lower/that-turn-edhb26.ts#lowerOthersThanJustExiled; CR 610.3, 607.2a, 400.7)', () => {
  const TEXT = 'Whenever ~ attacks, exile up to one other target creature until ~ leaves the battlefield. If a creature is put into exile this way, return each other card exiled with ~ to the battlefield under its owner\'s control.';
  it('the exile is linked and named, and "other" is every linked card but the ones that exile just exiled (as they are in exile)', () => {
    const f = face('Artifact Creature — Construct', TEXT);
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"as":"did","link":"exiled"');
    expect(s).toContain('"filter":{"is":{"ref":"linked","link":"exiled"},"zone":"exile","not":{"is":{"ref":"bound","name":"did"}}}');
    expect(s).toContain('"to":{"zone":"battlefield","controller":"owner"}');
  });
  it('"if a creature card was exiled this way" after an exile until ~ leaves reads that exile', () => {
    const f = face('Artifact Creature — Construct', 'Whenever ~ attacks, exile up to one other target creature until ~ leaves the battlefield. If a creature card was exiled this way, draw a card.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"cond":"did"');
  });
  it('an exile that lasts until something else, or a return with no exile before it, is not read (the negative cases)', () => {
    expect(fullyAutomated(face('Artifact Creature — Construct', 'Whenever ~ attacks, exile up to one other target creature until your next turn. If a creature is put into exile this way, return each other card exiled with ~ to the battlefield under its owner\'s control.'))).toBe(false);
    expect(fullyAutomated(face('Artifact Creature — Construct', 'Whenever ~ attacks, return each other card exiled with ~ to the battlefield under its owner\'s control.'))).toBe(false);
  });
});

describe('edh-b-26 parser and lowering: "if that card is returned to its owner\'s hand this way" and the "if you do" after an option an "if you do" wraps (parser/holes/cond.ts, parser/lower/conditions.ts#previousInstruction; CR 608.2c, 118.12)', () => {
  const LEAD = 'Enchant creature\nWhen enchanted creature dies, return that card to its owner\'s hand. ';
  const second = (text: string) => parseCard(card('Test Card', 'Enchantment — Aura', text), OPTS).faces[0]!;
  it('the condition is the result of the move right before; the payment is offered inside it and the last instruction asks whether it was PAID', () => {
    const f = second(`${LEAD}If that card is returned to its owner's hand this way, you may pay {U}{U}{U}. If you do, return this card to its owner's hand.`);
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities[1]);
    expect(s).toContain('{"op":"move","what":{"ref":"event","role":"subject"},"to":{"zone":"hand"},"as":"did"}');
    expect(s).toContain('"as":"paid"},{"op":"if","cond":{"cond":"did","step":"paid"},"then":[{"op":"move","what":{"ref":"self","moved":true},"to":{"zone":"hand"}}]}');
    expect(s).not.toContain('$returnedOne');
  });
  it('"X. If you do, you may pay C. If you do, Z." and "... you may Y. If you do, Z.": Z waits for the option, inside the first "if" (it happened whether the option was taken or not before this round)', () => {
    const pay = JSON.stringify(face('Creature — Wizard', 'When ~ enters, you may sacrifice a creature. If you do, you may pay {2}. If you do, draw two cards.').abilities);
    expect(pay).toContain('"as":"paid"},{"op":"if","cond":{"cond":"did","step":"paid"},"then":[{"op":"draw"');
    const may = JSON.stringify(face('Creature — Wizard', 'When ~ enters, you may sacrifice a creature. If you do, you may discard a card. If you do, draw two cards.').abilities);
    expect(may).toContain('"as":"did2"},{"op":"if","cond":{"cond":"did","step":"did2"},"then":[{"op":"draw"');
  });
  it('"If you do, Y. If you don\'t, Z." keeps naming the same option (the older reading, unchanged), and a plain "If you do, X. If you do, Y." too', () => {
    const both = JSON.stringify(face('Creature — Wizard', 'When ~ enters, you may sacrifice a creature. If you do, draw two cards. If you don\'t, you lose 2 life.').abilities);
    expect(both).toContain('"cond":{"cond":"did","step":"did"}');
    expect(both).toContain('"cond":{"cond":"did","step":"did","not":true}');
  });
  it('the words after another instruction (no move of the event\'s card to its owner\'s hand right before) are not read (the negative cases)', () => {
    expect(fullyAutomated(second('Enchant creature\nWhen enchanted creature dies, draw a card. If that card is returned to its owner\'s hand this way, you gain 2 life.'))).toBe(false);
    expect(fullyAutomated(second('Enchant creature\nWhen enchanted creature dies, exile that card. If that card is returned to its owner\'s hand this way, you gain 2 life.'))).toBe(false);
    expect(fullyAutomated(face('Sorcery', 'Return target creature card from your graveyard to its owner\'s hand. If that card is returned to its owner\'s hand this way, you gain 2 life.'))).toBe(false);
  });
});

describe('edh-b-26 review fixes', () => {
  it('"you may cast target <card> from your graveyard this turn" keeps its older reading (the round\'s template is weak: the target is a card in your graveyard)', () => {
    const f = face('Creature — Wizard', 'When ~ enters, you may cast target instant card from your graveyard this turn.');
    expect(fullyAutomated(f)).toBe(true);
    expect(f.templatesUsed).not.toContain('eff.edhb26.cast.obj.fromYourGraveyard.thisTurn');
    expect(JSON.stringify(f.abilities)).toContain('"zone":"graveyard"');
  });
  it('"Return each other card exiled with ~ ..." with no "if ... this way" before it is not automated (the just-exiled card would be named by a target that no longer names it)', () => {
    expect(fullyAutomated(face('Artifact Creature — Construct', 'Whenever ~ attacks, exile up to one other target creature until ~ leaves the battlefield. Return each other card exiled with ~ to the battlefield under its owner\'s control.'))).toBe(false);
  });
});

describe('edh-b-26 golden entries', () => {
  it('every card is pinned full', () => { for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full'); });
});
