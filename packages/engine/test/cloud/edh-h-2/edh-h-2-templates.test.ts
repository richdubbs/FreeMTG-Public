/**
 * Commander group F, round edh-h-2 (list lanes-2026-11-10c/edh-h-2.txt): the template data of parser/templates/zz-cloud/edh-h-2.json (see the file) and the round's parser, engine
 * and renderer changes. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic
 * wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH2 from '../../../src/parser/templates/zz-cloud/edh-h-2.json';
import review from '../../m5/golden/cards/edh-h-2-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH2 as Template[];
const MECH_COUNT = 8;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh2.dig.rest.exile': ['Desperate Research'],
  'eff.edhh2.thatPlayer.puts.obj.theirLibrary.thirdFromTop': ['Lost Hours'],
  'trg.edhh2.nOrMoreCreaturesYourOpponentsControl.attack': ['Flummoxed Cyclops'],
  'eff.edhh2.you.loseAllBut.life': ['Soulgorger Orgg'],
  'eff.edhh2.player.chooses.handCards.putsOnTop.anyOrder': ['Stunted Growth'],
  'sta.edhh2.group.pump.foreachOther.cantBeBlockedBy': ['Nephilim Epochal'],
  'eff.edhh2.damage.eachOpponent.andBattlesTheyProtect': ['Joyful Stormsculptor'],
  'eff.edhh2.selfOwner.shufflesIt.ifDoes.revealsUntilNamed.putsBf.restGraveyard': ['Mirror-Mad Phantasm'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-h-2 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-2.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-2.json');
    expect(files.indexOf('zz-cloud/edh-h-2.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-2.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh2.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhh2\./);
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

describe('edh-h-2 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-2 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-2 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-h-2 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-2 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

// ---- the round's parser, lowering, renderer and model changes, one test each ---------------------------------------------------------------------------
import { compileCard, type CardDef } from '../../../src/index';

const made = (type: string, text: string, pt?: [string, string]): CardDef => compileCard({ name: 'Example Thing', layout: 'normal', mana_cost: '{1}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
const isFull = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const json = (d: CardDef): string => JSON.stringify(d.faces.map((f) => f.abilities));

describe('edh-h-2 renderer: "Exile the rest." after "put all of them with that name into your hand" (render/fold-edhe87.ts)', () => {
  it('the rest of the revealed cards goes into exile or into the graveyard, each with its own last sentence; another place for the rest is not read', () => {
    const lead = 'Choose a creature card name. Reveal the top five cards of your library and put all of them with that name into your hand.';
    const exile = made('Sorcery', `${lead} Exile the rest.`);
    const yard = made('Sorcery', `${lead} Put the rest into your graveyard.`);
    expect(isFull(exile)).toBe(true);
    expect(isFull(yard)).toBe(true);
    expect(json(exile)).toContain('"to":{"zone":"exile"}');
    expect(json(yard)).not.toContain('"zone":"exile"');
    expect(isFull(made('Sorcery', `${lead} Exile the rest face down.`))).toBe(false);
    expect(isFull(made('Sorcery', 'Exile the rest.'))).toBe(false);
  });
});

describe('edh-h-2 renderer: "That player puts that card into their library third from the top." (render/fold-edhh2.ts#ownerPutsChosenThirdFromTop)', () => {
  it('only a card chosen from a target player\'s revealed hand, only third from the top', () => {
    const lead = 'Target player reveals their hand. You choose a creature card from it.';
    expect(isFull(made('Sorcery', `${lead} That player puts that card into their library third from the top.`))).toBe(true);
    expect(isFull(made('Sorcery', `${lead} That player puts that card into their library second from the top.`))).toBe(false);
    expect(isFull(made('Sorcery', `${lead} That player puts that card into your library third from the top.`))).toBe(false);
    // not a card of a hand: the wording with "that player" as its subject is not offered (the gate refuses it)
    expect(isFull(made('Sorcery', 'Destroy target creature. That player puts that card into their library third from the top.'))).toBe(false);
  });
});

describe('edh-h-2 parser: "~ and each other creature with the same name as it" (parser/holes/object.ts#unions)', () => {
  const pump = (subject: string): CardDef => made('Creature — Elf', `{2}: ${subject} get +1/+1 until end of turn.`, ['1', '1']);
  it('the source and every other creature with its name: a union of the source and the others, the name compared with the source', () => {
    const d = pump('This creature and each other creature with the same name as it');
    expect(isFull(d)).toBe(true);
    expect(json(d)).toContain('"affects":{"ref":"union","of":[{"ref":"self"},{"ref":"each","filter":{"other":true,"types":["Creature"],"sharesWith":{"with":{"ref":"self"},"quality":"name"}}}]}');
  });
  it('near misses are not read by it: no "other", another quality, the name of another object', () => {
    for (const subject of ['This creature and each creature with the same name as it', 'This creature and each other creature with the same name as target creature', 'This creature and each other creature with the same mana value as it', 'That creature and each other creature with the same name as it']) {
      const d = pump(subject);
      expect(isFull(d) && json(d).includes('"ref":"union","of":[{"ref":"self"}'), subject).toBe(false);
    }
  });
});

describe('edh-h-2 model: a life loss kept under a link (types/ability.ts loseLife.link, model/cap-walk.ts, parser/parse.ts)', () => {
  const ENTERS = 'When this creature enters, you lose all but 1 life.';
  const LEAVES = 'When this creature leaves the battlefield, you gain life equal to the life you lost when it entered.';
  it('the capability is the engine\'s and the pair of triggers is automated', () => {
    expect(ENGINE_CAPABILITIES.has('op:loseLife.link')).toBe(true);
    expect(ENGINE_CAPABILITIES.has('op:loseLife.link.other')).toBe(false);
    const d = made('Creature — Orgg', `${ENTERS}\n${LEAVES}`, ['6', '6']);
    expect(isFull(d)).toBe(true);
    expect(json(d)).toContain('"link":"lifeLostEntering"');
    expect(json(d)).toContain('"amount":{"q":"chosenNumber","link":"lifeLostEntering","of":{"ref":"you"}}');
  });
  it('fails closed: the leave ability alone, the loss in another trigger or a spell, two such enters abilities, the amount read by the enters ability itself', () => {
    expect(isFull(made('Creature — Orgg', LEAVES, ['6', '6']))).toBe(false);
    expect(isFull(made('Creature — Orgg', `When this creature dies, you lose all but 1 life.\n${LEAVES}`, ['6', '6']))).toBe(false);
    expect(isFull(made('Sorcery', 'You lose all but 1 life.'))).toBe(false);
    expect(isFull(made('Creature — Orgg', `${ENTERS}\n${ENTERS}\n${LEAVES}`, ['6', '6']))).toBe(false);
    expect(isFull(made('Creature — Orgg', `${ENTERS} Then you gain life equal to the life you lost when it entered.`, ['6', '6']))).toBe(false);
    expect(isFull(made('Creature — Orgg', `When this creature enters, each opponent loses all but 1 life.\n${LEAVES}`, ['6', '6']))).toBe(false);
  });
});

describe('edh-h-2 lowering: "instead ~ deals N damage to that creature and M damage to that creature\'s controller" (render/self-replacement.ts)', () => {
  const lead = 'Example Thing deals 3 damage to target creature.';
  it('the same damage with the creature\'s controller as a further recipient replaces the first sentence as a whole (CR 614.15)', () => {
    const d = made('Sorcery', `${lead} If you control an artifact, instead Example Thing deals 3 damage to that creature and 2 damage to that creature's controller.`);
    expect(isFull(d)).toBe(true);
    expect(json(d)).toContain('"also":[{"to":{"ref":"controllerOf","object":{"ref":"target","id":"t0"}},"amount":2}]');
    expect(json(d)).toContain('"else":[{"op":"damage"');
  });
  it('near misses are refused: a further recipient that is not that creature\'s controller, a computed further amount', () => {
    expect(isFull(made('Sorcery', `${lead} If you control an artifact, instead Example Thing deals 3 damage to that creature and 2 damage to you.`))).toBe(false);
    expect(isFull(made('Sorcery', `${lead} If you control an artifact, instead Example Thing deals 3 damage to that creature and 2 damage to each opponent.`))).toBe(false);
    expect(isFull(made('Sorcery', `${lead} If you control an artifact, instead Example Thing deals 3 damage to that creature and X damage to that creature's controller, where X is the number of artifacts you control.`))).toBe(false);
  });
});

describe('edh-h-2 renderer: "each opponent and each battle they protect" (render/steps-life.ts)', () => {
  it('only the battles an opponent protects, with the same amount', () => {
    const d = made('Creature — Elemental', 'When this creature enters, it deals 2 damage to each opponent and each battle they protect.', ['2', '2']);
    expect(isFull(d)).toBe(true);
    expect(json(d)).toContain('"also":[{"to":{"ref":"each","filter":{"types":["Battle"],"protector":"opponent"}},"amount":2}]');
    expect(isFull(made('Creature — Elemental', 'When this creature enters, it deals 2 damage to each opponent and each battle you protect.', ['2', '2']))).toBe(false);
    expect(isFull(made('Creature — Elemental', 'When this creature enters, it deals 2 damage to each opponent and each battle.', ['2', '2'])) && json(made('Creature — Elemental', 'When this creature enters, it deals 2 damage to each opponent and each battle.', ['2', '2'])).includes('"protector"')).toBe(false);
  });
});

describe('edh-h-2 lowering: the three sentences of "~\'s owner shuffles it into their library. If that player does, ..." are one instruction (parser/lower/join-edhh2.ts)', () => {
  const A = "{2}: This creature's owner shuffles it into their library.";
  const B = 'If that player does, they reveal cards from the top of that library until a card named Example Thing is revealed.';
  const C = 'The player puts that card onto the battlefield and all other cards revealed this way into their graveyard.';
  it('read together, the reveal and the moves are inside "if the permanent was shuffled into the library"', () => {
    const d = made('Creature — Spirit', `${A} ${B} ${C}`, ['5', '1']);
    expect(isFull(d)).toBe(true);
    expect(json(d)).toContain('"cond":{"cond":"did","step":"shuffled","which":{}}');
    expect(json(d)).toContain('"filter":{"name":"Example Thing"}');
  });
  it('the first sentence alone keeps its older reading; the pair without the last sentence, or with another last sentence, is not automated', () => {
    const alone = made('Creature — Spirit', A, ['5', '1']);
    expect(isFull(alone)).toBe(true);
    expect(json(alone)).not.toContain('revealUntil');
    expect(isFull(made('Creature — Spirit', `${A} ${B}`, ['5', '1']))).toBe(false);
    expect(isFull(made('Creature — Spirit', `${A} ${B} The player puts that card into their hand and all other cards revealed this way into their graveyard.`, ['5', '1']))).toBe(false);
  });
});
