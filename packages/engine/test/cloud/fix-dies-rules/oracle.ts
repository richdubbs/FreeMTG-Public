/**
 * Oracle fields of the real cards the dies-rules tests use that the shared fixture does not hold, copied from the local Scryfall index
 * (`.cache/scryfall/cards.jsonl`) and compiled by the default pipeline, so the tests run offline.
 */
import { compileCard, type CardDef, type OracleCard } from '../../../src/index';
import { compiledDef } from '../../fixtures';

const ORACLE: Record<string, Partial<OracleCard>> = Object.fromEntries(([
  { name: 'Basilisk Collar', layout: 'normal', mana_cost: '{1}', type_line: 'Artifact — Equipment', oracle_text: 'Equipped creature has deathtouch and lifelink. (Any amount of damage it deals to a creature is enough to destroy it. Damage dealt by this creature also causes you to gain that much life.)\nEquip {2} ({2}: Attach to target creature you control. Equip only as a sorcery.)', colors: [], keywords: ['Equip'] },
  { name: 'Blight Sickle', layout: 'normal', mana_cost: '{2}', type_line: 'Artifact — Equipment', oracle_text: 'Equipped creature gets +1/+0 and has wither. (It deals damage to creatures in the form of -1/-1 counters.)\nEquip {2}', colors: [], keywords: ['Equip'] },
  { name: 'Cackling Counterpart', layout: 'normal', mana_cost: '{1}{U}{U}', type_line: 'Instant', oracle_text: 'Create a token that\'s a copy of target creature you control.\nFlashback {5}{U}{U} (You may cast this card from your graveyard for its flashback cost. Then exile it.)', colors: ['U'], keywords: ['Flashback'] },
  { name: 'Goblin Arsonist', layout: 'normal', mana_cost: '{R}', type_line: 'Creature — Goblin Shaman', oracle_text: 'When this creature dies, you may have it deal 1 damage to any target.', power: '1', toughness: '1', colors: ['R'], keywords: [] },
  { name: 'Juri, Master of the Revue', layout: 'normal', mana_cost: '{B}{R}', type_line: 'Legendary Creature — Human Shaman', oracle_text: 'Whenever you sacrifice a permanent, put a +1/+1 counter on Juri.\nWhen Juri dies, it deals damage equal to its power to any target.', power: '1', toughness: '1', colors: ['B', 'R'], keywords: [] },
  { name: 'Protection of the Hekma', layout: 'normal', mana_cost: '{4}{W}', type_line: 'Enchantment', oracle_text: 'If a source an opponent controls would deal damage to you, prevent 1 of that damage.', colors: ['W'], keywords: [] },
  { name: 'Spitebellows', layout: 'normal', mana_cost: '{5}{R}', type_line: 'Creature — Elemental', oracle_text: 'When this creature leaves the battlefield, it deals 6 damage to target creature.\nEvoke {1}{R}{R} (You may cast this spell for its evoke cost. If you do, it\'s sacrificed when it enters.)', power: '6', toughness: '1', colors: ['R'], keywords: ['Evoke'] },
  { name: 'Torbran, Thane of Red Fell', layout: 'normal', mana_cost: '{1}{R}{R}{R}', type_line: 'Legendary Creature — Dwarf Noble', oracle_text: 'If a red source you control would deal damage to an opponent or a permanent an opponent controls, it deals that much damage plus 2 instead.', power: '2', toughness: '4', colors: ['R'], keywords: [] },
  { name: 'Dance with Devils', layout: 'normal', mana_cost: '{3}{R}', type_line: 'Instant', oracle_text: 'Create two 1/1 red Devil creature tokens. They have "When this token dies, it deals 1 damage to any target."', colors: ['R'], keywords: [] },
  { name: 'Phyrexian Obliterator', layout: 'normal', mana_cost: '{B}{B}{B}{B}', type_line: 'Creature — Phyrexian Horror', oracle_text: 'Trample\nWhenever a source deals damage to this creature, that source\'s controller sacrifices that many permanents of their choice.', power: '5', toughness: '5', colors: ['B'], keywords: ['Trample'] },
  { name: 'Piru, the Volatile', layout: 'normal', mana_cost: '{2}{R}{R}{W}{W}{B}{B}', type_line: 'Legendary Creature — Elder Dragon', oracle_text: 'Flying, lifelink\nAt the beginning of your upkeep, sacrifice Piru unless you pay {R}{W}{B}.\nWhen Piru dies, it deals 7 damage to each nonlegendary creature.', power: '7', toughness: '7', colors: ['B', 'R', 'W'], keywords: ['Flying', 'Lifelink'] },
  { name: 'Questing Beast', layout: 'normal', mana_cost: '{2}{G}{G}', type_line: 'Legendary Creature — Beast', oracle_text: 'Vigilance, deathtouch, haste\nQuesting Beast can\'t be blocked by creatures with power 2 or less.\nCombat damage that would be dealt by creatures you control can\'t be prevented.\nWhenever Questing Beast deals combat damage to an opponent, it deals that much damage to target planeswalker that player controls.', power: '4', toughness: '4', colors: ['G'], keywords: ['Vigilance', 'Haste', 'Deathtouch'] },
  { name: 'Leyline of Punishment', layout: 'normal', mana_cost: '{2}{R}{R}', type_line: 'Enchantment', oracle_text: 'If this card is in your opening hand, you may begin the game with it on the battlefield.\nPlayers can\'t gain life.\nDamage can\'t be prevented.', colors: ['R'], keywords: [] },
  { name: 'Karoo Meerkat', layout: 'normal', mana_cost: '{1}{G}', type_line: 'Creature — Mongoose', oracle_text: 'Protection from blue', power: '2', toughness: '1', colors: ['G'], keywords: ['Protection'] },
  { name: 'Jidoor, Aristocratic Capital // Overture', layout: 'adventure', mana_cost: '{4}{U}{U}', type_line: 'Land — Town // Sorcery — Adventure', colors: [], keywords: ['Mill'], card_faces: [{ name: 'Jidoor, Aristocratic Capital', mana_cost: '', type_line: 'Land — Town', oracle_text: 'This land enters tapped.\n{T}: Add {U}.' }, { name: 'Overture', mana_cost: '{4}{U}{U}', type_line: 'Sorcery — Adventure', oracle_text: 'Target opponent mills half their library, rounded down. (Then exile this card. You may play the land later from exile.)' }] },
  { name: 'Serrated Scorpion', layout: 'normal', mana_cost: '{B}', type_line: 'Creature — Scorpion', oracle_text: 'When this creature dies, it deals 2 damage to each opponent and you gain 2 life.', power: '1', toughness: '2', colors: ['B'], keywords: [] },
  { name: 'Absolute Virtue', layout: 'normal', mana_cost: '{6}{W}{U}', type_line: 'Legendary Creature — Avatar Warrior', oracle_text: 'This spell can\'t be countered.\nFlying\nYou have protection from each of your opponents. (You can\'t be dealt damage, enchanted, or targeted by anything controlled by your opponents.)', power: '8', toughness: '8', colors: ['U', 'W'], keywords: ['Flying'] },
  { name: 'Gala Greeters', layout: 'normal', mana_cost: '{1}{G}', type_line: 'Creature — Elf Druid', oracle_text: 'Alliance — Whenever another creature you control enters, choose one that hasn\'t been chosen this turn —\n• Put a +1/+1 counter on this creature.\n• Create a tapped Treasure token.\n• You gain 2 life.', power: '1', toughness: '1', colors: ['G'], keywords: ['Alliance', 'Treasure'] },
] as Partial<OracleCard>[]).map((c) => [c.name!, c]));

const CACHE = new Map<string, CardDef>();
/** The compiled definition of a card: from the list above, else from the shared fixture. */
export function def(name: string): CardDef {
  let d = CACHE.get(name);
  if (!d) CACHE.set(name, (d = ORACLE[name] ? compileCard(ORACLE[name] as OracleCard) : compiledDef(name)));
  return d;
}
export const defs = (...names: string[]): CardDef[] => names.map(def);
export const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
