/**
 * edh-e-60 (Commander group E, rest 2/3): the template data of parser/templates/zz-cloud/edh-e-60.json and the parser, lowering, renderer and engine changes of the
 * round. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses
 * to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2); G3: a critical word a
 * pattern spells out is consumed. Examples are synthetic wordings (design 6.10), checked against the local index when it is present, where each template is also read
 * on the real cards that print its sentence. The behavior is in edh-e-60-scenarios.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhe60 from '../../../src/parser/templates/zz-cloud/edh-e-60.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const EE60 = edhe60 as Template[];
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card in which an example is an ability of the right kind: a spell on a sorcery (with {X} in its cost when it reads X), anything else on a creature. */
function exampleCard(t: Template, text: string): OracleCard {
  const xCost = /\bX\b/.test(text.replace(/, where X is [^.]*/g, '')) && !text.includes('{X}') ? { mana_cost: '{X}' } : {};
  // a ~ that "is still a land" is a land (the rider's type word is the object's own)
  if (/\bstill a land\b/.test(text) && text.includes('~')) return card('Example Nexus', 'Land', text);
  if (t.kind !== 'static' && !text.includes(':') && !/^(When|Whenever|At)\b/.test(text)) return card('Example Volley', 'Sorcery', text, xCost);
  return card('Example Brute', 'Creature — Elf Warrior', text, { power: '3', toughness: '3' });
}
const parsedWith = (t: Template, text: string) => parseCard(exampleCard(t, text), OPTS).faces[0]!;

describe('edh-e-60 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-60.json, path order: after edh-e-29, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-60.json');
    expect(files.indexOf('zz-cloud/edh-e-60.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-d-99.json'));
    expect(files.indexOf('zz-cloud/edh-e-60.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 8; ids are <kind>.edhe60.*', () => {
    for (const t of EE60) {
      expect(t.id, t.id).toMatch(/^(eff|sta|trg|rep)\.edhe60\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(8);
    }
  });
  it('guard G3: a critical word a pattern spells out is listed in `consumes`', () => {
    for (const t of EE60) {
      const words = t.pattern.toLowerCase().replace(/\{[^}]*:[^}]*\}/g, ' ').split(/[^a-z']+/).filter(Boolean);
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'chosen', 'additional', 'except', "can't", 'would', 'next', 'twice', 'double', 'prevent']) {
        if (words.includes(w)) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
      }
    }
  });
});

describe('edh-e-60 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of EE60) {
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

/** Near-miss mutations of one example sentence (design 6.8 G9): each must not parse, or parse to different JSON. */
function nearMisses(text: string): string[] {
  const body = text.replace(/\.$/, '');
  const out = [`${body} unless it is blue.`, `${body} at random.`, `${body} if able.`];
  const swaps: [RegExp, string][] = [
    [/\binstead\b/, 'also'], [/\btwice\b/, 'three times'], [/\bdouble\b/, 'triple'], [/\bplus\b/, 'minus'], [/\byou control\b/, 'an opponent controls'],
    [/\bexile it\b/, 'destroy it'], [/\byour graveyard\b/, 'your hand'], [/\bwould\b/, 'could'], [/\bone or more\b/, 'exactly one'], [/\bcreature spell\b/, 'artifact spell'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-60 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of EE60) {
    it(`${t.id}: an appended "unless/at random/if able" or a swapped key word never gives the example's JSON`, () => {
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

describe('edh-e-60 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of EE60) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (w === '~' || w === '~.' || w === '~,' || w === "~'s" || /^"?\{/.test(w) || w.includes('\n')) return;
          // a counter's kind is an open class (design 6.11: the word before "counter(s)" is any word, weak when it is not in the lexicon): not a G2 word here
          if (/^counters?[.,]?$/.test(words[i + 1] ?? '')) return;
          const end = w.match(/[.,"]+$/)?.[0] ?? '';
          const start = w.startsWith('"') ? '"' : '';
          const mutated = [...words.slice(0, i), `${start}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    });
  }
});

const index = localIndex();


/** The real cards that print each template's sentence (design 6.10: the examples above are synthetic; these are the cards the sentences were taken from). */
const REAL: Readonly<Record<string, readonly string[]>> = {
  'eff.edhe60.chosentype.pumpGain': ['Tribal Forcemage'],
  'sta.edhe60.ptEach.yourTurn': ['Angry Mob'],
  'sta.edhe60.ptEach.otherTurns': ['Angry Mob'],
  'eff.edhe60.lose.each.ifCond': ['Invert the Skies'],
  'eff.edhe60.damage.unlessPays.thenLess': ['Rhystic Lightning'],
  'eff.edhe60.pump.group.thenOtherCreatures': ["In Oketra's Name"],
  'eff.edhe60.choose4.selfGain.thatAbility': ['Gabriel Angelfire'],
  'eff.edhe60.pump.target.ifControllerNoOtherCreatures': ['Skulking Killer'],
  'sta.edhe60.self.perCondition.five': ['Tek'],
};
const ids = (n: string): string[] => parseCard((index ?? []).find((c) => c.name === n)!, OPTS).faces.flatMap((f) => f.templatesUsed);

describe.skipIf(index === null)('edh-e-60 design 6.10 (local index): synthetic examples, real cards', () => {
  it('no example or counter-example line is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
    const lines = new Set<string>();
    for (const c of index ?? []) {
      for (const text of [c.oracle_text, ...(c.card_faces ?? []).map((x) => x.oracle_text)]) {
        if (typeof text !== 'string') continue;
        for (const l of text.split('\n')) {
          lines.add(l.trim());
          lines.add(l.replaceAll(c.name, '~').replace(/\bthis (creature|land|artifact|enchantment|Aura|spell|card|Vehicle|Saga)\b/gi, '~').trim());
        }
      }
    }
    // a pattern with no hole is the rule's own words: its sentence alone is the one line an example can't avoid ("As ~ enters, discard your hand.")
    const norm = (x: string): string => x.toLowerCase().replace(/\s+/g, ' ').replace(/ ([',.])/g, '$1').replace(/\.$/, '').trim();
    const own = (t: Template, l: string): boolean => !t.pattern.includes('{') && norm(l) === norm(t.pattern);
    const verbatim = EE60.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()) && !own(t, l))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);
  for (const [id, names] of Object.entries(REAL)) {
    it(`${id}: ${names.join(', ')} read the line with it and are fully automated`, () => {
      for (const n of names) {
        const oracle = (index ?? []).find((c) => c.name === n);
        expect(oracle, n).toBeDefined();
        expect(ids(n), n).toContain(id);
        expect(compileCard(oracle!).automation.level, n).toBe('full');
      }
    }, 60_000);
  }
  it('every template of the file has its real cards listed', () => {
    for (const t of EE60) expect(REAL[t.id] !== undefined, t.id).toBe(true);
  });
});

// ---- the parser, renderer and engine changes of the round (each with its negative cases) -------------------------------------------------------------------------------

const spell = (text: string): OracleCard => card('Example Volley', 'Instant', text);
const full = (c: OracleCard): boolean => compileCard(c).automation.level === 'full';

describe('edh-e-60: a guarded instruction followed by another, "X if C, and Y if D" (render/steps.ts, Clause.guardedAnd; CR 608.2c)', () => {
  it('two guarded grants are one sentence with ", and" (the colors spent to cast the spell)', () => {
    expect(full(spell('Creatures your opponents control lose flying until end of turn if {G} was spent to cast this spell, and creatures you control gain flying until end of turn if {U} was spent to cast this spell.'))).toBe(true);
    expect(full(spell('Creatures you control gain flying until end of turn if {U} was spent to cast this spell, and creatures you control gain haste until end of turn if {R} was spent to cast this spell.'))).toBe(true);
  });
  it('a different condition word, an unguarded second instruction or a different duration is another text (fail closed)', () => {
    expect(full(spell('Creatures your opponents control lose flying until end of turn if {G} was spent to cast this spell, and creatures you control gain flying until end of turn.'))).toBe(false);
    expect(full(spell('Creatures your opponents control lose flying until end of turn if {G} was spent to cast this spell, and creatures you control gain flying if {U} was spent to cast this spell.'))).toBe(false);
    expect(full(spell('Creatures your opponents control lose flying until end of turn if {G} was spent to cast this spell, or creatures you control gain flying until end of turn if {U} was spent to cast this spell.'))).toBe(false);
  });
});

describe('edh-e-60: "During your turn, ~\'s power and toughness are each equal to X" (render/mods.ts#staticPtEachSentence; CR 611.3a, 613.4b)', () => {
  const creature = (text: string): OracleCard => card('Example Brute', 'Creature — Human', text, { power: '2', toughness: '2' });
  it('is read for a turn condition and one value for both', () => {
    expect(full(creature("During your turn, ~'s power and toughness are each equal to the number of creatures you control."))).toBe(true);
    expect(full(creature("During turns other than yours, ~'s power and toughness are each 3."))).toBe(true);
  });
  it('a different value for power and toughness, another condition, or no condition is another text (fail closed)', () => {
    expect(full(creature("During your turn, ~'s power is equal to the number of creatures you control and its toughness is 2."))).toBe(false);
    expect(full(creature("During combat, ~'s power and toughness are each 3."))).toBe(false);
    expect(full(creature("During your turn, ~'s power and toughness are each equal to the number of creatures you control until end of turn."))).toBe(false);
  });
});

describe('edh-e-60: "choose A, B, C, or D. ~ gains that ability <duration>" (parser/lower/join-edhe60.ts, render/fold.ts; CR 608.2d, 611.2c)', () => {
  const trig = (text: string): OracleCard => card('Example Brute', 'Creature — Angel', `At the beginning of your upkeep, ${text}`, { power: '4', toughness: '4' });
  it('is read for four keywords, one object and a duration', () => {
    expect(full(trig('choose flying, first strike, trample, or haste. ~ gains that ability until end of turn.'))).toBe(true);
    expect(full(trig('choose flying, first strike, trample, or haste. ~ gains that ability until your next upkeep.'))).toBe(true);
  });
  it('three keywords for one object (Oracle says "your choice of"), a group, or another sentence in between is another text (fail closed)', () => {
    expect(full(trig('choose flying, first strike, or trample. ~ gains that ability until your next upkeep.'))).toBe(false);
    expect(full(trig('choose flying, first strike, trample, or haste. Creatures you control gain that ability until your next upkeep.'))).toBe(false);
    expect(full(trig('choose flying, first strike, trample, or haste. Draw a card. ~ gains that ability until your next upkeep.'))).toBe(false);
  });
});

describe('edh-e-60: "<group> get ... Other creatures you control get ..." (parser/lower/join-edhe60.ts, render/fold-edhe60.ts; CR 611.2c, 613.4c, 109.2)', () => {
  it('is read for a group of yours and the other creatures you control', () => {
    expect(full(spell('Zombies you control get +2/+1 until end of turn. Other creatures you control get +1/+1 until end of turn.'))).toBe(true);
  });
  it('another group (not "you control"), "all other" or a lasting second effect is another text (fail closed)', () => {
    expect(full(spell('Zombies get +2/+1 until end of turn. Other creatures you control get +1/+1 until end of turn.'))).toBe(false);
    expect(full(spell('Zombies you control get +2/+1 until end of turn. Other creatures you control get +1/+1.'))).toBe(false);
    expect(full(spell('Zombies you control get +2/+1 until end of turn. Other creatures get +1/+1 until end of turn.'))).toBe(false);
  });
});

describe('edh-e-60: "unless ... pays {2}. If they do, ~ deals N damage to the permanent or player" (parser/lower/join-edhe60.ts, render/fold-edhe60.ts; CR 118.12, 120.3)', () => {
  it('is read for any target and a fixed payment', () => {
    expect(full(spell("~ deals 4 damage to any target unless that permanent's controller or that player pays {2}. If they do, ~ deals 2 damage to the permanent or player."))).toBe(true);
  });
  it('"if they don\'t", a creature target or a variable amount is another text (fail closed)', () => {
    expect(full(spell("~ deals 4 damage to any target unless that permanent's controller or that player pays {2}. If they don't, ~ deals 2 damage to the permanent or player."))).toBe(false);
    expect(full(spell("~ deals 4 damage to target creature unless that permanent's controller pays {2}. If they do, ~ deals 2 damage to the permanent or player."))).toBe(false);
  });
});

describe('edh-e-60: "if that opponent controls no other creatures" and Tek\'s five conditional clauses (render/fold-edhe60.ts, render/abil.ts#perConditionSelfEffects; CR 611.3a, 608.2c)', () => {
  it('a target\'s controller having no other creatures reads as a guard on the pump', () => {
    expect(full(spell('Target creature an opponent controls gets -2/-2 until end of turn if that opponent controls no other creatures.'))).toBe(true);
    expect(full(spell('Target creature an opponent controls gets -2/-2 until end of turn if that opponent controls no creatures.'))).toBe(false);
    expect(full(spell('Target creature an opponent controls gets -2/-2 until end of turn if you control no other creatures.'))).toBe(false);
  });
  it('five conditional clauses of one creature are one static ability; a sixth clause or a missing condition is another text (fail closed)', () => {
    const t = (rest: string): OracleCard => card('Example Brute', 'Creature — Elf', `~ gets +0/+2 as long as you control a Plains, has flying as long as you control an Island, gets +2/+0 as long as you control a Swamp, ${rest}`, { power: '0', toughness: '2' });
    expect(full(t('has first strike as long as you control a Mountain, and has trample as long as you control a Forest.'))).toBe(true);
    expect(full(t('has first strike as long as you control a Mountain, and has trample.'))).toBe(false);
    expect(full(t('has first strike as long as you control a Mountain, has trample as long as you control a Forest, and has haste as long as you control an Island.'))).toBe(false);
  });
});
