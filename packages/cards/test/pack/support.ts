/** Test support for the rules-pack tests (WP27): fixture cards, a parser that knows no template, and hand-written entries made from compiled cards. */
import {
  ABILITY_MODEL_VERSION, ENGINE_CAPABILITIES, compileCardDetailed, defaultCompileSources, defaultParseOptions, type CompileSources, type CompiledCardEntry, type OracleCard,
} from '@openmtg/engine';
import { fixtureCards } from '../../src/coverage/corpus';
import { storedForm } from '../../src/pack/card-text';

let bare: CompileSources | undefined;
/** A parser that knows no template: every line that is not a keyword or a milestone 3/4 recognizer line stays manual. */
export const bareSources = (): CompileSources => (bare ??= defaultCompileSources({ parse: defaultParseOptions({ templates: [], capabilities: ENGINE_CAPABILITIES }) }));

let fixtures: OracleCard[] | undefined;
/**
 * An invented card (design 6.10) whose trigger clause no template reads, so the parser keeps a manual node for its only line. M6-4: the card-text tests used
 * Huntmaster of the Fells for this, whose werewolf lines parse now.
 */
export const manualTriggerCard = (): OracleCard =>
  ({ name: 'Test Grumbler', layout: 'normal', type_line: 'Creature — Ogre', mana_cost: '{2}{R}', oracle_text: 'Whenever Test Grumbler snorkels a quux, you gain 1 life.', power: '3', toughness: '3', colors: ['R'], oracle_id: 'test-grumbler' }) as unknown as OracleCard;

export function fixture(name: string): OracleCard {
  fixtures ??= fixtureCards();
  const c = fixtures.find((x) => x.name === name);
  if (!c) throw new Error(`no fixture card ${name}`);
  return c;
}

/** A hand-written entry for a card: the stored form of its abilities as the game path compiles them (a whole pack face per face). */
export function entryFor(name: string | OracleCard, review: CompiledCardEntry['review'] = 'reviewed'): CompiledCardEntry {
  const card = typeof name === 'string' ? fixture(name) : name;
  const { def, report } = compileCardDetailed(card, defaultCompileSources());
  const faces = def.faces.map((f) => ({ abilities: f.abilities.map(storedForm) })) as CompiledCardEntry['faces'];
  return { oracleId: card.oracle_id!, textHash: report.textHash, modelVersion: ABILITY_MODEL_VERSION, faces, review, source: 'hand', flags: [] };
}
