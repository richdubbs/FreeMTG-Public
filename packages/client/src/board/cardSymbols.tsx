/**
 * On-card symbol badges and hover symbol explanations for keywords and permanent states.
 *
 * Every keyword ability a card currently has after continuous effects (CR 613.1f) and every battlefield status
 * (summoning sickness, combat role, marked damage, regeneration shields, stack targets, layout designations,
 * and granted non-keyword abilities) maps to an original inline vector glyph and a plain-English explanation.
 */
import type { Chars, GameObject, GameView } from '@openmtg/engine';
import { grantedMarkers, layoutMarkers, permanentMarkers, sourceMarkers, type Marker } from './Markers';
import type { PermanentInfo } from './model';
import { hasOtherFace } from '../cards/objectStatus';
import { stripRuleCitations } from '../cards/stripRules';

export type SymbolId =
  | 'sick'
  | 'attacking'
  | 'blocking'
  | 'damage'
  | 'shield'
  | 'target'
  | 'source'
  | 'pending'
  | 'facedown'
  | 'phased'
  | 'granted'
  | 'dfc'
  | 'saga'
  | 'level'
  | 'case'
  | 'room'
  | 'color'
  | 'choice'
  | 'haste'
  | 'flying'
  | 'first-strike'
  | 'double-strike'
  | 'trample'
  | 'vigilance'
  | 'deathtouch'
  | 'lifelink'
  | 'reach'
  | 'menace'
  | 'hexproof'
  | 'shroud'
  | 'ward'
  | 'indestructible'
  | 'defender'
  | 'flash'
  | 'prowess'
  | 'protection'
  | 'poison'
  | 'annihilator'
  | 'exalted'
  | 'changeling'
  | 'equip'
  | 'enchant'
  | 'vehicle'
  | 'cost'
  | 'sun'
  | 'moon'
  | 'rebirth'
  | 'tokens'
  | 'growth'
  | 'evasion'
  | 'stealth'
  | 'echo-spell'
  | 'boost'
  | 'recast'
  | 'cycle'
  | 'time'
  | 'battle'
  | 'bond'
  | 'monstrous'
  | 'paired';

export type SymbolTone =
  | 'keyword'
  | 'granted'
  | 'attacking'
  | 'blocking'
  | 'sick'
  | 'damage'
  | 'shield'
  | 'target'
  | 'pending'
  | 'status'
  | 'source';

export interface CardSymbolItem {
  key: string;
  symbolId: SymbolId;
  title: string;
  meaning: string;
  tone: SymbolTone;
  /** Short number drawn inside the badge when applicable (such as marked damage). */
  badgeText?: string;
  /** True when the card's hidden status strip does not already announce this item to screen readers. */
  announceOnCard?: boolean;
}

interface KeywordSpec {
  id: SymbolId;
  meaning: string;
}

/** Canonical lower-case CR 702 keyword definitions: original glyph category and plain-English explanation. */
const KEYWORDS: Record<string, KeywordSpec> = {
  absorb: { id: 'shield', meaning: 'Prevents part of the damage that any source would deal to this creature.' },
  affinity: { id: 'cost', meaning: 'Costs less generic mana to cast for each matching permanent you control.' },
  afflict: { id: 'battle', meaning: 'Whenever this creature becomes blocked, the defending player loses life.' },
  afterlife: { id: 'tokens', meaning: 'When this creature dies, create flying 1/1 Spirit creature tokens.' },
  aftermath: { id: 'recast', meaning: 'You can cast the second half of this split card from your graveyard, then exile it.' },
  amplify: { id: 'growth', meaning: 'Enters with +1/+1 counters when you reveal creatures sharing its type from your hand.' },
  annihilator: { id: 'annihilator', meaning: 'Whenever this creature attacks, the defending player sacrifices permanents.' },
  ascend: { id: 'exalted', meaning: 'Gives you the city’s blessing for the rest of the game once you control ten or more permanents.' },
  assist: { id: 'cost', meaning: 'Another player can help pay the generic mana in this spell’s cost.' },
  'aura swap': { id: 'enchant', meaning: 'Pay its swap cost to exchange this Aura on the battlefield with an Aura card in your hand.' },
  awaken: { id: 'growth', meaning: 'Cast for its awaken cost to also turn a land you control into a 0/0 creature with +1/+1 counters.' },
  backup: { id: 'growth', meaning: 'Enters and puts +1/+1 counters on a target creature, sharing its printed abilities below backup this turn.' },
  banding: { id: 'bond', meaning: 'Can form an attacking band with other creatures, letting you divide combat damage dealt to them.' },
  'bands with other': { id: 'bond', meaning: 'Can form an attacking band with creatures of the named quality and divide combat damage.' },
  bargain: { id: 'boost', meaning: 'You may sacrifice an artifact, enchantment, or token as you cast this spell for an extra effect.' },
  'battle cry': { id: 'battle', meaning: 'Whenever this creature attacks, each other attacking creature gets +1/+0 until end of turn.' },
  'beam me up': { id: 'stealth', meaning: 'Lets this permanent move or return using its teleportation ability.' },
  bestow: { id: 'enchant', meaning: 'Can be cast as an Aura enchanting a creature, becoming a creature itself if unattached.' },
  blitz: { id: 'haste', meaning: 'Cast for its blitz cost to gain haste and draw a card when it dies; sacrifice it at end of turn.' },
  bloodthirst: { id: 'growth', meaning: 'Enters with +1/+1 counters if an opponent was dealt damage this turn.' },
  boast: { id: 'battle', meaning: 'An activated ability you can use once each turn only if this creature attacked this turn.' },
  bushido: { id: 'battle', meaning: 'Whenever this creature blocks or becomes blocked, it gets +N/+N until end of turn.' },
  buyback: { id: 'boost', meaning: 'Pay an extra cost as you cast this spell to put it back into your hand as it resolves.' },
  cascade: { id: 'echo-spell', meaning: 'When you cast this spell, exile cards from your library until you hit a cheaper nonland card you may cast for free.' },
  casualty: { id: 'boost', meaning: 'As you cast this spell, you may sacrifice a creature with enough power to copy the spell.' },
  champion: { id: 'bond', meaning: 'When this enters, exile another matching permanent you control until this leaves, or sacrifice this.' },
  changeling: { id: 'changeling', meaning: 'Has every creature type at all times, in every zone.' },
  'choose a background': { id: 'bond', meaning: 'You may have a Background enchantment as a second commander alongside this legendary creature.' },
  cipher: { id: 'echo-spell', meaning: 'Exile this spell encoded on a creature you control; whenever that creature hits a player, cast a copy for free.' },
  cleave: { id: 'boost', meaning: 'Cast for its cleave cost to ignore the words inside square brackets in its rules text.' },
  'commander ninjutsu': { id: 'stealth', meaning: 'Return an unblocked attacker you control to hand to put this commander onto the battlefield tapped and attacking.' },
  companion: { id: 'bond', meaning: 'Can start outside the game if your starting deck meets its deckbuilding rule.' },
  compleated: { id: 'poison', meaning: 'Paying 2 life instead of mana for a Phyrexian mana symbol in its cost makes this planeswalker enter with two fewer loyalty counters for each symbol paid that way.' },
  conspire: { id: 'echo-spell', meaning: 'As you cast this spell, tap two untapped creatures sharing a color with it to copy the spell.' },
  convoke: { id: 'cost', meaning: 'Your creatures can help cast this spell: each creature you tap pays {1} or one mana of its color.' },
  craft: { id: 'equip', meaning: 'Exile this permanent and the listed materials, then return this transformed.' },
  crew: { id: 'vehicle', meaning: 'Tap any number of creatures you control with enough total power to turn this Vehicle into an artifact creature until end of turn.' },
  'cumulative upkeep': { id: 'time', meaning: 'At your upkeep, add an age counter and pay its cost for each age counter, or sacrifice this permanent.' },
  cycling: { id: 'cycle', meaning: 'Pay its cycling cost and discard this card from your hand to draw a card.' },
  dash: { id: 'haste', meaning: 'Cast for its dash cost to gain haste, then return it from the battlefield to its owner’s hand at the end step.' },
  daybound: { id: 'sun', meaning: 'Makes the game track day and night; transforms to its back face when it becomes night.' },
  deathtouch: { id: 'deathtouch', meaning: 'Any amount of damage this deals to a creature is enough to destroy it.' },
  decayed: { id: 'tokens', meaning: 'Cannot block, and when it attacks, sacrifice it at the end of combat.' },
  defender: { id: 'defender', meaning: 'Cannot attack (unless an effect explicitly lets creatures with defender attack).' },
  delve: { id: 'cost', meaning: 'Each card you exile from your graveyard while casting this spell pays for {1}.' },
  demonstrate: { id: 'echo-spell', meaning: 'When you cast this spell, you may copy it; if you do, choose an opponent to also get a copy.' },
  dethrone: { id: 'battle', meaning: 'Whenever this creature attacks the player with the most life (or tied for most), put a +1/+1 counter on it.' },
  devoid: { id: 'color', meaning: 'This card has no color in every zone, regardless of the colored mana in its cost.' },
  devour: { id: 'growth', meaning: 'As this creature enters, you may sacrifice any number of creatures to put +1/+1 counters on it.' },
  disguise: { id: 'facedown', meaning: 'Can be cast face down for {3} as a 2/2 creature with ward {2}, then turned face up for its disguise cost.' },
  disturb: { id: 'rebirth', meaning: 'Can be cast from your graveyard transformed for its disturb cost.' },
  "doctor's companion": { id: 'bond', meaning: 'You can have two commanders if the other is a Time Lord Doctor.' },
  'double agenda': { id: 'choice', meaning: 'Lets a conspiracy name two cards secretly before the game begins.' },
  'double strike': { id: 'double-strike', meaning: 'Deals both first-strike combat damage and regular combat damage.' },
  dredge: { id: 'rebirth', meaning: 'Whenever you would draw a card, you may mill that many cards instead to return this from your graveyard to your hand.' },
  echo: { id: 'time', meaning: 'At your first upkeep after this came under your control, pay its echo cost or sacrifice it.' },
  embalm: { id: 'rebirth', meaning: 'Exile this card from your graveyard and pay its embalm cost to create a white Zombie token copy of it.' },
  emerge: { id: 'cost', meaning: 'Can be cast for its emerge cost by sacrificing a creature and reducing the cost by that creature’s mana value.' },
  enchant: { id: 'enchant', meaning: 'Specifies what kind of object or player this Aura can target and stay attached to.' },
  encore: { id: 'rebirth', meaning: 'Exile this from your graveyard to create hasty token copies attacking each opponent this turn.' },
  enlist: { id: 'battle', meaning: 'As this creature attacks, you may tap a nonattacking creature without summoning sickness to add its power until end of turn.' },
  entwine: { id: 'boost', meaning: 'Pay the entwine cost to choose all modes of this spell instead of just the usual number.' },
  epic: { id: 'echo-spell', meaning: 'For the rest of the game you cannot cast spells, and at each of your upkeeps you copy this spell.' },
  equip: { id: 'equip', meaning: 'Pay its equip cost as a sorcery to attach this Equipment to a target creature you control.' },
  escalate: { id: 'boost', meaning: 'Pay the escalate cost for each extra mode you choose beyond the first.' },
  escape: { id: 'rebirth', meaning: 'Can be cast from your graveyard by paying its escape cost and exiling cards from your graveyard.' },
  eternalize: { id: 'rebirth', meaning: 'Exile this from your graveyard and pay its cost to create a 4/4 black Zombie token copy with no mana cost.' },
  evoke: { id: 'recast', meaning: 'Can be cast for its evoke cost; if you do, it is sacrificed when it enters the battlefield.' },
  evolve: { id: 'growth', meaning: 'Whenever a creature enters under your control with greater power or toughness than this, put a +1/+1 counter on this.' },
  exalted: { id: 'exalted', meaning: 'Whenever a creature you control attacks alone, that creature gets +1/+1 until end of turn.' },
  exhaust: { id: 'boost', meaning: 'An activated ability that can only be activated once while this permanent stays on the battlefield.' },
  exploit: { id: 'battle', meaning: 'When this creature enters the battlefield, you may sacrifice a creature to trigger its bonus ability.' },
  extort: { id: 'lifelink', meaning: 'Whenever you cast a spell, you may pay {W/B}; if you do, each opponent loses 1 life and you gain that much life.' },
  fabricate: { id: 'tokens', meaning: 'When this enters, choose whether to put +1/+1 counters on it or create 1/1 Servo artifact creature tokens.' },
  fading: { id: 'time', meaning: 'Enters with fade counters; at your upkeep remove one, or sacrifice this permanent if you cannot.' },
  fear: { id: 'evasion', meaning: 'Cannot be blocked except by artifact creatures and/or black creatures.' },
  firebending: { id: 'haste', meaning: 'Generates temporary red mana or combat flame bonuses when attacking.' },
  'first strike': { id: 'first-strike', meaning: 'Deals combat damage before creatures without first strike or double strike.' },
  flanking: { id: 'evasion', meaning: 'Whenever a creature without flanking blocks this creature, the blocker gets -1/-1 until end of turn.' },
  flash: { id: 'flash', meaning: 'You may cast this spell any time you could cast an instant, including on an opponent’s turn.' },
  flashback: { id: 'recast', meaning: 'You may cast this card from your graveyard for its flashback cost, then exile it.' },
  flying: { id: 'flying', meaning: 'Cannot be blocked except by creatures with flying or reach.' },
  'for mirrodin!': { id: 'equip', meaning: 'When this Equipment enters, create a 2/2 red Rebel creature token and attach this to it.' },
  forecast: { id: 'cycle', meaning: 'Reveal this card from your hand and pay its cost once during your upkeep for its effect.' },
  foretell: { id: 'recast', meaning: 'During your turn, pay {2} to exile this card from your hand face down; cast it on a later turn for its foretell cost.' },
  fortify: { id: 'equip', meaning: 'Pay its fortify cost as a sorcery to attach this Fortification to a target land you control.' },
  freerunning: { id: 'stealth', meaning: 'Cast for its freerunning cost if an Assassin or commander you control dealt combat damage to a player this turn.' },
  frenzy: { id: 'battle', meaning: 'Whenever this creature attacks and is not blocked, it gets a power boost until end of turn.' },
  fuse: { id: 'boost', meaning: 'From your hand, you may cast both halves of this split card together as one fused spell.' },
  gift: { id: 'boost', meaning: 'You may promise an opponent the stated gift as you cast this spell to get an upgraded effect.' },
  graft: { id: 'growth', meaning: 'Enters with +1/+1 counters; whenever another creature enters, you may move a +1/+1 counter from this onto it.' },
  gravestorm: { id: 'echo-spell', meaning: 'When you cast this spell, copy it for each permanent put into a graveyard from the battlefield this turn.' },
  harmonize: { id: 'recast', meaning: 'Cast from your graveyard for its harmonize cost, optionally tapping a creature to reduce generic mana by its power.' },
  haste: { id: 'haste', meaning: 'Can attack and use tap abilities right away, even on the turn it came under your control.' },
  haunt: { id: 'rebirth', meaning: 'Exiles itself haunting a target creature, triggering its effect again when the haunted creature dies.' },
  hexproof: { id: 'hexproof', meaning: 'Cannot be the target of spells or abilities your opponents control.' },
  'hidden agenda': { id: 'choice', meaning: 'Secretly names a card before the game; turn it face up any time to apply its effect.' },
  hideaway: { id: 'facedown', meaning: 'Looks at the top cards of your library and exiles one face down to play for free when its condition is met.' },
  horsemanship: { id: 'evasion', meaning: 'Cannot be blocked except by creatures with horsemanship.' },
  impending: { id: 'time', meaning: 'Cast for its impending cost to enter with time counters as a noncreature until the last time counter is removed.' },
  improvise: { id: 'cost', meaning: 'Your artifacts can help cast this spell: each untapped artifact you tap pays for {1}.' },
  increment: { id: 'growth', meaning: 'Grows stronger with +1/+1 counters when you spend enough mana or meet its threshold.' },
  indestructible: { id: 'indestructible', meaning: 'Damage and effects that say “destroy” do not destroy this permanent.' },
  infect: { id: 'poison', meaning: 'Deals damage to creatures as -1/-1 counters and to players as poison counters.' },
  infinity: { id: 'echo-spell', meaning: 'Carries an unbounded or repeating cosmic ability while active.' },
  ingest: { id: 'annihilator', meaning: 'Whenever this creature deals combat damage to a player, that player exiles the top card of their library.' },
  intimidate: { id: 'evasion', meaning: 'Cannot be blocked except by artifact creatures and/or creatures that share a color with it.' },
  'job select': { id: 'equip', meaning: 'When this Equipment enters, create a 1/1 Hero token and attach this Equipment to it.' },
  'jump-start': { id: 'recast', meaning: 'Cast from your graveyard by paying its mana cost and discarding a card, then exile it.' },
  kicker: { id: 'boost', meaning: 'You may pay an optional extra cost as you cast this spell to unlock an additional bonus.' },
  landwalk: { id: 'evasion', meaning: 'Cannot be blocked as long as the defending player controls a land of the specified kind.' },
  'level up': { id: 'level', meaning: 'Pay its level-up cost as a sorcery to put a level counter on this creature and unlock higher tiers.' },
  lifelink: { id: 'lifelink', meaning: 'Damage dealt by this also causes its controller to gain that much life.' },
  'living metal': { id: 'vehicle', meaning: 'During your turn, this Vehicle is also an artifact creature automatically.' },
  'living weapon': { id: 'equip', meaning: 'When this Equipment enters, create a 0/0 black Phyrexian Germ creature token and attach this to it.' },
  madness: { id: 'recast', meaning: 'If you discard this card, exile it and you may cast it right away for its madness cost.' },
  'max speed': { id: 'vehicle', meaning: 'Unlocks this permanent’s bonus ability once your speed reaches 4.' },
  mayhem: { id: 'recast', meaning: 'Lets you cast or trigger this card aggressively when its mayhem condition is met.' },
  megamorph: { id: 'facedown', meaning: 'Cast face down as a 2/2 for {3}; turn it face up any time for its megamorph cost and put a +1/+1 counter on it.' },
  melee: { id: 'battle', meaning: 'Whenever this creature attacks, it gets +1/+1 until end of turn for each opponent you attacked this combat.' },
  menace: { id: 'menace', meaning: 'Cannot be blocked except by two or more creatures together.' },
  mentor: { id: 'growth', meaning: 'Whenever this creature attacks, put a +1/+1 counter on a target attacking creature with lesser power.' },
  miracle: { id: 'recast', meaning: 'You may cast this card for its reduced miracle cost when you reveal it as the first card you draw this turn.' },
  mobilize: { id: 'tokens', meaning: 'Whenever this creature attacks, create tapped and attacking Warrior tokens that are sacrificed at end of turn.' },
  modular: { id: 'growth', meaning: 'Enters with +1/+1 counters; when it dies, you may put its +1/+1 counters onto a target artifact creature.' },
  'more than meets the eye': { id: 'dfc', meaning: 'You may cast this card converted on its back face for its alternative cost.' },
  morph: { id: 'facedown', meaning: 'Can be cast face down as a 2/2 creature for {3}, then turned face up any time for its morph cost.' },
  multikicker: { id: 'boost', meaning: 'You may pay the kicker cost any number of times as you cast this spell to scale its bonus.' },
  mutate: { id: 'dfc', meaning: 'Cast for its mutate cost targeting a non-Human creature you own to merge them into one creature with all their abilities.' },
  myriad: { id: 'tokens', meaning: 'Whenever this attacks, for each opponent other than the defender you may create a token copy attacking them until end of combat.' },
  nightbound: { id: 'moon', meaning: 'Transforms back to its daybound front face when night turns to day.' },
  ninjutsu: { id: 'stealth', meaning: 'Pay its cost and return an unblocked attacker you control to hand to put this from your hand onto the battlefield tapped and attacking.' },
  offering: { id: 'cost', meaning: 'Cast any time as though it had flash by sacrificing a matching permanent to help pay its mana cost.' },
  offspring: { id: 'tokens', meaning: 'Pay an extra cost as you cast this creature; when it enters, create a 1/1 token copy of it.' },
  outlast: { id: 'growth', meaning: 'Pay its cost and tap this creature as a sorcery to put a +1/+1 counter on it.' },
  overload: { id: 'boost', meaning: 'Cast for its overload cost to replace each “target” in its text with “each,” affecting everything matching.' },
  paradigm: { id: 'echo-spell', meaning: 'Establishes a lasting rule or repeating copy effect once resolved.' },
  partner: { id: 'bond', meaning: 'You can have two commanders if both have partner.' },
  'partner with': { id: 'bond', meaning: 'Pairs with its named partner; when one enters, a player may search their library for the other.' },
  persist: { id: 'rebirth', meaning: 'When this creature dies, if it had no -1/-1 counters on it, return it to the battlefield with a -1/-1 counter.' },
  phasing: { id: 'phased', meaning: 'Before you untap each turn, this phases out (treated as nonexistent) or phases back in without leaving the battlefield.' },
  plot: { id: 'recast', meaning: 'Pay its plot cost as a sorcery to exile it from your hand; on a later turn you may cast it as a sorcery without paying its mana cost.' },
  poisonous: { id: 'poison', meaning: 'Whenever this creature deals combat damage to a player, that player gets poison counters.' },
  'power-up': { id: 'growth', meaning: 'Pay mana to boost this permanent’s stats or unlock its powered state.' },
  protection: { id: 'protection', meaning: 'Cannot be damaged, enchanted, equipped, fortified, blocked, or targeted by anything with the named quality.' },
  prototype: { id: 'vehicle', meaning: 'You may cast this artifact creature for a smaller prototype cost with smaller power, toughness, and color.' },
  provoke: { id: 'battle', meaning: 'Whenever this attacks, you may untap a target creature the defender controls and force it to block this if able.' },
  prowess: { id: 'prowess', meaning: 'Whenever you cast a noncreature spell, this creature gets +1/+1 until end of turn.' },
  prowl: { id: 'stealth', meaning: 'Cast for its prowl cost if a creature you control of a matching type dealt combat damage to a player this turn.' },
  rampage: { id: 'battle', meaning: 'Whenever this creature becomes blocked, it gets +N/+N until end of turn for each blocker beyond the first.' },
  ravenous: { id: 'growth', meaning: 'Enters with X +1/+1 counters; if X is 5 or more, draw a card when it enters.' },
  reach: { id: 'reach', meaning: 'Can block creatures with flying even though it is on the ground.' },
  'read ahead': { id: 'saga', meaning: 'Choose which chapter this Saga starts on as it enters; earlier chapters are skipped that turn.' },
  rebound: { id: 'echo-spell', meaning: 'If cast from your hand, exile it as it resolves and you may cast it from exile for free at your next upkeep.' },
  reconfigure: { id: 'equip', meaning: 'Pay its cost as a sorcery to attach this Equipment creature to another creature (making it noncreature while attached) or unattach it.' },
  recover: { id: 'rebirth', meaning: 'When a creature goes into your graveyard from the battlefield, pay this card’s recover cost to return it to your hand, or exile it.' },
  reinforce: { id: 'cycle', meaning: 'Pay its reinforce cost and discard this card from your hand to put +1/+1 counters on a target creature.' },
  renown: { id: 'growth', meaning: 'The first time this deals combat damage to a player, put +1/+1 counters on it and it becomes renowned.' },
  replicate: { id: 'echo-spell', meaning: 'Pay its replicate cost any number of times as you cast it to create that many copies of the spell.' },
  retrace: { id: 'recast', meaning: 'You may cast this card from your graveyard by discarding a land card in addition to paying its other costs.' },
  riot: { id: 'haste', meaning: 'Enters the battlefield with your choice of either a +1/+1 counter or haste.' },
  ripple: { id: 'echo-spell', meaning: 'When you cast this spell, reveal the top four cards of your library and cast any with the same name for free.' },
  saddle: { id: 'vehicle', meaning: 'Tap any number of other creatures you control with enough total power as a sorcery to saddle this Mount until end of turn.' },
  scavenge: { id: 'rebirth', meaning: 'Pay its cost and exile this creature card from your graveyard as a sorcery to put +1/+1 counters equal to its power on a creature.' },
  shadow: { id: 'evasion', meaning: 'Can block or be blocked only by creatures that also have shadow.' },
  shroud: { id: 'shroud', meaning: 'Cannot be the target of any spells or abilities — including your own.' },
  skulk: { id: 'evasion', meaning: 'Cannot be blocked by creatures with greater power than this creature.' },
  sneak: { id: 'stealth', meaning: 'Lets this card slip into play using an unblocked attacker.' },
  solved: { id: 'case', meaning: 'Marks abilities on a Case enchantment that work once its condition has been solved.' },
  soulbond: { id: 'bond', meaning: 'Pairs with another unpaired creature when either enters, giving both creatures a shared bonus while paired.' },
  soulshift: { id: 'rebirth', meaning: 'When this creature dies, you may return a Spirit card with low enough mana value from your graveyard to your hand.' },
  'space sculptor': { id: 'choice', meaning: 'Divides the battlefield into sectors as it enters.' },
  spectacle: { id: 'boost', meaning: 'You may cast this spell for its spectacle cost if an opponent lost life this turn.' },
  splice: { id: 'echo-spell', meaning: 'Reveal this card from your hand and pay its splice cost as you cast a matching spell to add this card’s effects to it.' },
  'split second': { id: 'flash', meaning: 'As long as this spell is on the stack, players cannot cast spells or activate non-mana abilities.' },
  spree: { id: 'boost', meaning: 'Choose one or more modes and pay each chosen mode’s listed additional cost.' },
  squad: { id: 'tokens', meaning: 'Pay the squad cost any number of times as you cast it; when it enters, create that many token copies of it.' },
  'start your engines!': { id: 'vehicle', meaning: 'Starts tracking your speed at 1, increasing up to 4 once on each of your turns when an opponent loses life.' },
  station: { id: 'vehicle', meaning: 'Tap creatures you control to add charge counters and bring this Spacecraft online.' },
  'sticker kicker': { id: 'boost', meaning: 'Pay an extra cost as you cast this spell for a sticker-based bonus.' },
  storied: { id: 'exalted', meaning: 'Applies to historic or legendary-themed cards and triggers.' },
  storm: { id: 'echo-spell', meaning: 'When you cast this spell, copy it for each spell cast before it this turn.' },
  sunburst: { id: 'growth', meaning: 'Enters with a +1/+1 or charge counter for each color of mana spent to cast it.' },
  surge: { id: 'cost', meaning: 'You may cast this spell for its surge cost if you or a teammate already cast another spell this turn.' },
  suspend: { id: 'time', meaning: 'Exile from your hand with time counters; remove one each upkeep, and cast it for free when the last is removed (creatures gain haste).' },
  teamwork: { id: 'bond', meaning: 'Rewards creatures attacking or acting together across your team.' },
  tiered: { id: 'boost', meaning: 'Choose a tier cost as you cast this spell to determine its effect.' },
  toxic: { id: 'poison', meaning: 'Whenever this creature deals combat damage to a player, that player also gets poison counters equal to its toxic value.' },
  training: { id: 'growth', meaning: 'Whenever this creature and at least one creature with greater power attack together, put a +1/+1 counter on this.' },
  trample: { id: 'trample', meaning: 'Can deal excess combat damage to the player, planeswalker, or battle it is attacking even if blocked.' },
  'trample over planeswalkers': { id: 'trample', meaning: 'Excess combat damage over blockers and over a planeswalker’s loyalty carries through to that planeswalker’s controller.' },
  transfigure: { id: 'cycle', meaning: 'Pay its cost and sacrifice this permanent as a sorcery to search your library for a creature with the same mana value and put it onto the battlefield.' },
  transmute: { id: 'cycle', meaning: 'Pay its cost and discard this card as a sorcery to search your library for a card with the same mana value.' },
  tribute: { id: 'growth', meaning: 'As this enters, an opponent chooses whether to put +1/+1 counters on it; if they do not, its bonus effect triggers.' },
  typecycling: { id: 'cycle', meaning: 'Pay its cost and discard this card to search your library for a card of the named type.' },
  'umbra armor': { id: 'enchant', meaning: 'If the enchanted permanent would be destroyed, remove all damage from it and destroy this Aura instead.' },
  undaunted: { id: 'cost', meaning: 'Costs {1} less to cast for each opponent you have.' },
  undying: { id: 'rebirth', meaning: 'When this creature dies, if it had no +1/+1 counters on it, return it to the battlefield with a +1/+1 counter.' },
  unearth: { id: 'rebirth', meaning: 'Pay its unearth cost to return this from your graveyard to the battlefield with haste; exile it at the end step or if it would leave play.' },
  unleash: { id: 'growth', meaning: 'You may have this creature enter with a +1/+1 counter on it; it cannot block as long as it has a +1/+1 counter.' },
  vanishing: { id: 'time', meaning: 'Enters with time counters; remove one each upkeep, and sacrifice it when the last time counter is removed.' },
  vigilance: { id: 'vigilance', meaning: 'Attacking does not cause this creature to tap, so it stays untapped to block or use abilities.' },
  visit: { id: 'choice', meaning: 'Triggers on an Attraction when you roll one of its lit numbers at the start of your precombat main phase.' },
  ward: { id: 'ward', meaning: 'Whenever an opponent targets this permanent, counter that spell or ability unless they pay its ward cost.' },
  warp: { id: 'recast', meaning: 'Cast for its warp cost to use it temporarily before exiling it to cast again later.' },
  'web-slinging': { id: 'stealth', meaning: 'Swings into action for an alternate cost when returning a tapped creature you control to hand.' },
  wither: { id: 'poison', meaning: 'Deals damage to creatures in the form of -1/-1 counters.' },
};

const KEYWORD_NAMES_DESC = Object.keys(KEYWORDS).sort((a, b) => b.length - a.length);

function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** Matches a raw ability line (such as "Ward {1}" or "Protection from red") to a known CR 702 keyword when possible. */
export function matchKeywordText(raw: string): string | null {
  const lower = raw.trim().toLowerCase();
  if (KEYWORDS[lower]) return lower;
  for (const kw of KEYWORD_NAMES_DESC) {
    if (lower.startsWith(`${kw} `) || lower.startsWith(`${kw}—`) || lower.startsWith(`${kw} —`) || lower.startsWith(`${kw}:`)) return kw;
  }
  if (/^[a-z]+walk$/.test(lower)) return 'landwalk';
  if (/^[a-z]+cycling\b/.test(lower)) return 'typecycling';
  if (lower.startsWith('hexproof from ')) return 'hexproof';
  return null;
}

/** Returns the symbol ID, formatted title, and plain-English explanation for any CR 702 keyword and its printed/granted text. */
export function keywordSymbolAndMeaning(keyword: string, rawText?: string): { symbolId: SymbolId; title: string; meaning: string } {
  const lower = keyword.trim().toLowerCase();
  const matched = KEYWORDS[lower] ? lower : (matchKeywordText(rawText ?? lower) ?? lower);
  const spec = KEYWORDS[matched];
  const cleanText = (rawText ?? '').trim();
  const title = cleanText !== '' && cleanText.length <= 42 ? capitalize(cleanText) : capitalize(keyword.trim());
  const tail = cleanText.toLowerCase().startsWith(matched) ? cleanText.slice(matched.length).replace(/^[\s—:-]+/, '').trim() : '';

  if (matched === 'ward' && tail) {
    // "Ward—Pay 3 life" is "pay 3 life"; "Ward—Discard a card" is "discard a card", not "pay Discard a card" (CR 702.21a, 118.3)
    const cost = tail.replace(/\.$/, '');
    const action = /^[a-z]/i.test(cost) ? cost.charAt(0).toLowerCase() + cost.slice(1) : `pay ${cost}`;
    return { symbolId: 'ward', title, meaning: `Whenever an opponent targets this permanent, counter that spell or ability unless they ${action}.` };
  }
  if (matched === 'protection' && tail.toLowerCase().startsWith('from ')) {
    const qual = tail.slice(5).trim();
    return { symbolId: 'protection', title, meaning: `Cannot be damaged, enchanted, equipped, fortified, blocked, or targeted by anything ${qual}.` };
  }
  if (matched === 'hexproof' && tail.toLowerCase().startsWith('from ')) {
    const qual = tail.slice(5).trim();
    return { symbolId: 'hexproof', title, meaning: `Cannot be the target of ${qual} spells or abilities your opponents control.` };
  }
  if (matched === 'toxic' && /^\d+$/.test(tail)) {
    const n = Number(tail);
    return { symbolId: 'poison', title, meaning: `Whenever this deals combat damage to a player, that player gets ${n} poison counter${n === 1 ? '' : 's'}.` };
  }
  if (matched === 'annihilator' && /^\d+$/.test(tail)) {
    const n = Number(tail);
    return { symbolId: 'annihilator', title, meaning: `Whenever this creature attacks, the defending player sacrifices ${n} permanent${n === 1 ? '' : 's'}.` };
  }
  if (matched === 'equip' && tail) {
    return { symbolId: 'equip', title, meaning: `Pay ${tail} as a sorcery to attach this Equipment to a target creature you control.` };
  }
  if (matched === 'crew' && /^\d+$/.test(tail)) {
    return { symbolId: 'vehicle', title, meaning: `Tap creatures you control with total power ${tail} or more to make this an artifact creature until end of turn.` };
  }
  if (matched === 'saddle' && /^\d+$/.test(tail)) {
    return { symbolId: 'vehicle', title, meaning: `Tap other creatures you control with total power ${tail} or more as a sorcery to saddle this Mount until end of turn.` };
  }
  if (spec) return { symbolId: spec.id, title, meaning: spec.meaning };
  return { symbolId: 'granted', title, meaning: cleanText && cleanText.toLowerCase() !== lower ? cleanText : `Keyword ability: ${title}.` };
}

function layoutSymbolOf(m: Marker): { symbolId: SymbolId; meaning: string } {
  const ruleText = m.rule ? stripRuleCitations(m.rule) : '';
  if (m.key === 'l:dfc' || m.key === 'l:components') return { symbolId: 'dfc', meaning: ruleText || m.text };
  if (m.key === 'l:saga') return { symbolId: 'saga', meaning: 'Tracks this Saga’s current chapter ability; lore counters advance it on your precombat main phase.' };
  if (m.key === 'l:class' || m.key === 'l:leveler') return { symbolId: 'level', meaning: 'Shows the current unlocked level and stats on this permanent.' };
  if (m.key === 'l:case') return { symbolId: 'case', meaning: m.text === 'Solved' ? 'This Case is solved, so its Solved abilities are active.' : 'Checked at the start of your end step to see if its condition is solved.' };
  if (m.key === 'l:saddled') return { symbolId: 'vehicle', meaning: 'Saddled until end of turn, unlocking its saddled abilities.' };
  if (m.key === 'l:suspected') return { symbolId: 'menace', meaning: 'Has menace and cannot block for as long as it stays suspected.' };
  if (m.key === 'l:goaded') return { symbolId: 'attacking', meaning: ruleText || m.text };
  if (m.key === 'l:renowned') return { symbolId: 'growth', meaning: ruleText || m.text };
  if (m.key === 'l:enchanting') return { symbolId: 'enchant', meaning: 'Attached to that player as an Aura.' };
  if (m.key === 'l:room') return { symbolId: 'room', meaning: 'Shows which doors of this Room enchantment are unlocked.' };
  if (m.key === 'l:color') return { symbolId: 'color', meaning: 'An effect changed this permanent’s colors from what is printed on the card.' };
  if (m.key === 'l:prepared' || m.key === 'l:prepare-copy') return { symbolId: 'recast', meaning: ruleText || m.text };
  if (m.key === 'l:cumulative') return { symbolId: 'time', meaning: ruleText || m.text };
  if (m.key === 'l:prototype') return { symbolId: 'vehicle', meaning: 'Cast for its smaller prototype stats, mana cost, and color.' };
  return { symbolId: 'choice', meaning: ruleText || m.text };
}

export interface CardSymbolsInput {
  view: GameView;
  obj: GameObject;
  chars: Chars | null;
  info: PermanentInfo | null;
  nameOf: (id: string) => string;
  targetMarkers: readonly Marker[];
  promptMark: readonly Marker[];
  /** True when the card's real face is hidden on the battlefield (face-down back shown). */
  hideRealFace?: boolean;
}

/**
 * Builds the ordered list of symbols for a card: battlefield combat/state symbols first, then all current keywords
 * (marking granted ones), then granted non-keyword abilities and layout designations.
 */
/** A granted keyword's callout title: "Flying (granted until end of turn)" when the grant ends, "Flying (granted)" when it lasts. */
function grantedTitle(title: string, gm: Marker | undefined): string {
  return gm?.until ? `${title} (granted ${gm.until})` : `${title} (granted)`;
}

/** Where a granted keyword came from and how long it lasts: "Gained from Jump until end of turn." */
function grantedWhy(gm: Marker | undefined): string {
  return `Gained from ${gm?.from ? gm.from : 'an effect'}${gm?.until ? ` ${gm.until}` : ''}.`;
}

/**
 * Daybound and nightbound on a permanent that is not itself a double-faced card (a Clone of Brutal Cathar or of Moonrage Brute): it still makes the game
 * track day and night, but it can't transform when day or night changes (CR 701.27c, 712.9), so the usual meaning would promise what does not happen.
 */
function cannotTransformMeaning(view: GameView, obj: GameObject, keyword: string): string | null {
  if ((keyword !== 'daybound' && keyword !== 'nightbound') || obj.zone !== 'battlefield') return null;
  const own = Object.hasOwn(view.defs, obj.defId) ? view.defs[obj.defId] : undefined;
  if (!own || hasOtherFace(own)) return null;
  return keyword === 'daybound'
    ? 'Makes the game track day and night. This permanent is not a double-faced card, so it can’t transform when it becomes night.'
    : 'This permanent is not a double-faced card, so it can’t transform when night turns to day: it stays as it is.';
}

/** What a prompt's mark on a card means: the priority prompt marks a permanent whose only usable abilities are mana abilities ("mana") or are applied by
 * hand ("by hand"); other marks are the player's pending choice in the open decision. */
export function promptMarkMeaning(text: string): string {
  if (text === 'mana') return 'You can use its mana ability now; it has no other ability to use at the moment.';
  if (text === 'by hand') return 'It has an ability you can apply by hand now: the game does not carry out that text itself.';
  return 'Your current selection for this decision (not confirmed yet).';
}

export function cardSymbolsOf({ view, obj, chars, info, nameOf, targetMarkers, promptMark, hideRealFace = false }: CardSymbolsInput): CardSymbolItem[] {
  const out: CardSymbolItem[] = [];
  const onBattlefield = obj.zone === 'battlefield';

  for (const pm of promptMark) {
    out.push({
      key: pm.key,
      symbolId: 'pending',
      title: pm.text,
      meaning: promptMarkMeaning(pm.text),
      tone: 'pending',
    });
  }

  if (info) {
    for (const m of permanentMarkers(info, nameOf)) {
      if (m.kind === 'tapped') continue;
      if (m.kind === 'attacking') {
        out.push({
          key: m.key,
          symbolId: 'attacking',
          title: m.text,
          meaning: info.combat.attacking?.blocked
            ? 'Attacking this combat and blocked by one or more creatures.'
            : 'Attacking this combat.',
          tone: 'attacking',
        });
      } else if (m.kind === 'blocking') {
        out.push({
          key: m.key,
          symbolId: 'blocking',
          title: m.text,
          meaning: 'Assigned to block an attacking creature this combat.',
          tone: 'blocking',
        });
      } else if (m.kind === 'sick') {
        const sickWhen = obj.controlledSinceTurn >= view.turn.number ? 'this turn' : obj.controlledSinceTurn === view.turn.number - 1 ? 'last turn' : 'since their last turn began';
        out.push({
          key: m.key,
          symbolId: 'sick',
          title: 'Summoning sick',
          meaning: `Came under its controller’s control ${sickWhen}: cannot attack or use tap ({T}) abilities unless it has haste.`,
          tone: 'sick',
        });
      } else if (m.kind === 'damage') {
        out.push({
          key: m.key,
          symbolId: 'damage',
          title: m.text,
          meaning: `${obj.damage} damage marked on this permanent this turn (removed during cleanup).`,
          tone: 'damage',
          badgeText: String(obj.damage),
        });
      } else if (m.kind === 'shield') {
        out.push({
          key: m.key,
          symbolId: 'shield',
          title: m.text,
          meaning: 'The next time this would be destroyed this turn, instead tap it, remove all damage from it, and remove it from combat.',
          tone: 'shield',
        });
      } else if (m.kind === 'facedown') {
        out.push({
          key: m.key,
          symbolId: 'facedown',
          title: m.text,
          meaning: 'Turned face down on the battlefield as a nameless 2/2 creature; only its controller may look at its front face.',
          tone: 'status',
        });
      } else if (m.kind === 'phased') {
        out.push({
          key: m.key,
          symbolId: 'phased',
          title: 'Phased out',
          meaning: (view.untilMoves ?? []).some((u) => u.phase !== undefined && u.objects.some((x) => x.object.id === obj.id))
            ? 'Treated as though it does not exist until the effect that phased it out ends (see its other markers).'
            : 'Treated as though it does not exist until its controller’s next untap step.',
          tone: 'status',
        });
      } else if (m.key === 'owner') {
        // Whose card it is: hover text never shows (app/noHoverText.ts), so the zoom says who controls it and where it goes when it leaves.
        out.push({ key: m.key, symbolId: 'choice', title: m.text, meaning: (m.rule ? stripRuleCitations(m.rule) : '') || m.text, tone: 'status' });
      }
    }
  }

  for (const tm of targetMarkers) {
    out.push({
      key: tm.key,
      symbolId: 'target',
      title: tm.text,
      meaning: 'Currently targeted by a spell or ability waiting on the stack.',
      tone: 'target',
    });
  }

  for (const sm of sourceMarkers(view, obj.id)) {
    out.push({ key: sm.key, symbolId: 'source', title: sm.text, meaning: 'Its activated or triggered ability is waiting on the stack.', tone: 'source' });
  }

  // Collect granted abilities (`Has: ...`) so granted keywords show their specific keyword symbol with a granted ring
  // instead of a duplicate text badge, and non-keyword granted abilities get their own arcane spark badge.
  const grantedList = onBattlefield && !hideRealFace ? grantedMarkers(view, obj) : [];
  const consumedGranted = new Set<string>();
  const summaryAbilities = view.chars?.[obj.id]?.abilities ?? [];
  const seenKeywords = new Set<string>();

  if (chars) {
    for (const kw of chars.keywords) {
      const kwLower = kw.keyword.toLowerCase();
      let rawText = kw.text || kw.keyword;
      let isGranted = false;
      // A keyword whose quality was chosen as it was gained ("protection from the chosen color", CR 608.2d, 702.16): the view's reading of the granted
      // ability names the choice ("Protection from red"), so that reading is shown.
      const chosenQuality = /\bchosen\b|of your choice/i.test(rawText);
      if (chosenQuality) {
        const named = grantedList.find((gm) => {
          const body = (gm.ability ?? gm.text.replace(/^Has:\s*/i, '').trim());
          return matchKeywordText(body) === kwLower && !/\bchosen\b|of your choice/i.test(body) && !chars.keywords.some((k) => k !== kw && (k.text ?? '').toLowerCase() === body.toLowerCase());
        });
        if (named) rawText = named.ability ?? named.text.replace(/^Has:\s*/i, '').trim();
      }
      let grantedBy: Marker | undefined;

      // Check if an effect granted this keyword (key `g:...`) and has no printed/keyword ability with the same reading.
      const matchingGranted = grantedList.find((gm) => (gm.ability ?? gm.text.replace(/^Has:\s*/i, '').trim()).toLowerCase() === rawText.toLowerCase()) ?? grantedList.find((gm) => {
        const body = (gm.ability ?? gm.text.replace(/^Has:\s*/i, '').trim());
        return matchKeywordText(body) === kwLower || body.toLowerCase() === kwLower;
      });
      if (matchingGranted) grantedBy = matchingGranted;
      if (matchingGranted) {
        const body = (matchingGranted.ability ?? matchingGranted.text.replace(/^Has:\s*/i, '').trim());
        if (rawText.toLowerCase() === kwLower && body.length > rawText.length) rawText = body;
        const alsoPrinted = summaryAbilities.some(
          (a) => !a.key.startsWith('g:') && (a.text.toLowerCase() === body.toLowerCase() || (!chosenQuality && matchKeywordText(a.text) === kwLower)),
        );
        if (!alsoPrinted) isGranted = true;
        consumedGranted.add(matchingGranted.key);
      }

      const { symbolId, title, meaning: kwMeaning } = keywordSymbolAndMeaning(kwLower, rawText);
      const meaning = cannotTransformMeaning(view, obj, kwLower) ?? kwMeaning;
      const dedupeKey = title.toLowerCase();
      if (seenKeywords.has(dedupeKey)) continue;
      seenKeywords.add(dedupeKey);
      out.push({
        key: `kw:${dedupeKey}`,
        symbolId,
        title: isGranted ? grantedTitle(title, grantedBy) : title,
        meaning: isGranted ? `${meaning} ${grantedWhy(grantedBy)}` : meaning,
        tone: isGranted ? 'granted' : 'keyword',
        announceOnCard: !isGranted,
      });
    }
  }

  for (const gm of grantedList) {
    if (consumedGranted.has(gm.key)) continue;
    const body = (gm.ability ?? gm.text.replace(/^Has:\s*/i, '').trim());
    const matchedKw = matchKeywordText(body);
    if (matchedKw) {
      const { symbolId, title, meaning } = keywordSymbolAndMeaning(matchedKw, body);
      const dedupeKey = title.toLowerCase();
      if (seenKeywords.has(dedupeKey)) continue;
      seenKeywords.add(dedupeKey);
      out.push({
        key: gm.key,
        symbolId,
        title: grantedTitle(title, gm),
        meaning: `${meaning} ${grantedWhy(gm)}`,
        tone: 'granted',
      });
    } else {
      out.push({
        key: gm.key,
        symbolId: 'granted',
        title: gm.text,
        meaning: `Ability gained from ${gm.from ?? 'another effect'}${gm.until ? ` ${gm.until}` : ''}: ${body}`,
        tone: 'granted',
      });
    }
  }

  if (onBattlefield && !hideRealFace) {
    // CR 701.37b: the monstrous designation; CR 702.95b: a soulbond pair (named by its partner)
    if (obj.monstrous === true) {
      out.push({
        key: 'state:monstrous',
        symbolId: 'monstrous',
        title: 'Monstrous',
        meaning: 'This creature has become monstrous: its monstrosity ability can no longer be activated to do anything, and abilities that care about monstrous creatures apply.',
        tone: 'status',
      });
    }
    if (obj.pairedWith !== undefined) {
      const partner = nameOf(obj.pairedWith);
      out.push({
        key: 'state:paired',
        symbolId: 'paired',
        title: `Paired with ${partner}`,
        meaning: `Soulbond: paired with ${partner} while you control both creatures.`,
        tone: 'status',
      });
    }
    for (const lm of layoutMarkers(view, obj)) {
      // These two have their own badges above.
      if (lm.key === 'l:monstrous' || lm.key === 'l:paired') continue;
      // Double-faced front-face-up cards need no extra badge on the small permanent; their zoom already shows both faces.
      if (lm.key === 'l:dfc' && lm.text.startsWith('Front face up')) continue;
      const { symbolId, meaning } = layoutSymbolOf(lm);
      out.push({
        key: lm.key,
        symbolId,
        title: lm.text,
        meaning,
        tone: 'status',
      });
    }
  }

  return out;
}

/** Crisp 16x16 original vector icon for each symbol ID. */
export function SymbolGlyph({ id }: { id: SymbolId }) {
  switch (id) {
    case 'sick':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2.2 9.2h4.2l-4.2 4.3h4.2M8.2 2.4h5.6l-5.6 6.2h5.6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'attacking':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2.8 13.2L13.2 2.8M10.2 2.8h3v3M2.5 10.5l3 3M13.2 13.2L2.8 2.8M5.8 2.8h-3v3M13.5 10.5l-3 3" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'blocking':
    case 'defender':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 1.8L13.2 3.8v4.3c0 3.3-2.3 5.3-5.2 6.4-2.9-1.1-5.2-3.1-5.2-6.4V3.8L8 1.8z" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" />
          {id === 'defender' && <path d="M5.5 6.2h5M8 6.2v4.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />}
        </svg>
      );
    case 'damage':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 1.6l2 3.7 4-.8-2.4 3.4 2.8 3-3.9.4L8 14.6l-2.5-3.3-3.9-.4 2.8-3-2.4-3.4 4 .8z" fill="currentColor" />
        </svg>
      );
    case 'shield':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 1.8L13.2 3.8v4.3c0 3.3-2.3 5.3-5.2 6.4-2.9-1.1-5.2-3.1-5.2-6.4V3.8L8 1.8z" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M8 5.4v4.8M5.6 7.8h4.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'target':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.55" />
          <path d="M8 1.4v2.4M8 12.2v2.4M1.4 8h2.4M12.2 8h2.4" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
          <circle cx="8" cy="8" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'source':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M9.2 1.4L3.6 9h3.8l-1 5.6L12.4 7H8.6z" fill="currentColor" />
        </svg>
      );
    case 'pending':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 1.8L14.2 8 8 14.2 1.8 8z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M5.4 8.1l1.8 1.8 3.5-3.7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'facedown':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2 8c1.5-3 3.7-4.5 6-4.5S12.5 5 14 8c-1.5 3-3.7 4.5-6 4.5S3.5 11 2 8z" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M3 13L13 3" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );
    case 'phased':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 2L14 8l-6 6-6-6z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2.2 1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'haste':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2 5.2h5.2M1.5 8.5h4.2M2.5 11.8h3.5" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
          <path d="M7.2 3.2L14.2 8l-7 4.8 2-4.8z" fill="currentColor" />
        </svg>
      );
    case 'flying':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 12.2C6.4 9.2 3.8 7.8 1.6 7.6c1.2-2.6 3.5-4.2 6.4-2.1 2.9-2.1 5.2-.5 6.4 2.1-2.2.2-4.8 1.6-6.4 4.6z" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M3.2 4.3c1.6.1 3.2.9 4.8 2.5 1.6-1.6 3.2-2.4 4.8-2.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'first-strike':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 13L13.2 2.8M9.6 2.8h3.6v3.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M2.6 9.6c1.6-3.2 4.2-5.4 7.2-6.4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'double-strike':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2.2 11.4L10.8 2.8M5.2 13.6L13.8 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M8.2 2.8h2.8v2.8M11 5h2.8v2.8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'trample':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2.4 4.4c1.8 0 3.2 1.2 3.8 3.2L8 4.2l1.8 3.4c.6-2 2-3.2 3.8-3.2-.3 3.2-2.2 5.4-5.6 6.2-3.4-.8-5.3-3-5.6-6.2z" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M3 13.4h10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'vigilance':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M1.8 8.4c1.6-2.8 3.8-4.2 6.2-4.2s4.6 1.4 6.2 4.2c-1.6 2.8-3.8 4.2-6.2 4.2S3.4 11.2 1.8 8.4z" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
          <circle cx="8" cy="8.4" r="1.9" fill="currentColor" />
          <path d="M8 1.7v1.4M4.6 2.4l.7 1.2M11.4 2.4l-.7 1.2" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
        </svg>
      );
    case 'deathtouch':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 1.8c2.4 3.1 4.2 5.4 4.2 7.6a4.2 4.2 0 1 1-8.4 0c0-2.2 1.8-4.5 4.2-7.6z" fill="none" stroke="currentColor" strokeWidth="1.55" />
          <path d="M6.2 8.8l3.6 3M9.8 8.8l-3.6 3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'lifelink':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 13.8S2.3 10.2 2.3 6a3.1 3.1 0 0 1 5.7-1.7A3.1 3.1 0 0 1 13.7 6c0 4.2-5.7 7.8-5.7 7.8z" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M8 6.2v3.6M6.2 8h3.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'reach':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3.2 12.8L12.8 3.2M9.2 3.2h3.6v3.6" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M3 5.2c4.2-.4 7.8 3.2 7.4 7.4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'menace':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M1.8 6.2l5 2.2-3.8 2.2zM14.2 6.2l-5 2.2 3.8 2.2z" fill="currentColor" />
          <path d="M2.2 4.4l4.8 2M13.8 4.4l-4.8 2" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
        </svg>
      );
    case 'hexproof':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 1.6l5.4 3.2v6.4L8 14.4 2.6 11.2V4.8z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="8" cy="8" r="2" fill="currentColor" />
        </svg>
      );
    case 'shroud':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 2c3.4 0 5.4 2.5 5.4 6v5.2H2.6V8C2.6 4.5 4.6 2 8 2z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M5.4 7.4h5.2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'ward':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 1.6L13.8 8 8 14.4 2.2 8z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M8 5v6M5 8h6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'indestructible':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4.6 2.4h6.8L14.2 6 8 14 1.8 6z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M1.8 6h12.4M5.4 2.4L8 6l2.6-3.6" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
        </svg>
      );
    case 'flash':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M9.2 1.6L3.6 8.8h4l-1 5.6 5.8-7.4h-4z" fill="currentColor" />
        </svg>
      );
    case 'prowess':
    case 'echo-spell':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 2.2a5.8 5.8 0 1 1-4.8 2.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M8 5l.9 2.1L11 8l-2.1.9L8 11l-.9-2.1L5 8l2.1-.9z" fill="currentColor" />
        </svg>
      );
    case 'protection':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3.2 4.6a6 6 0 0 1 9.6 0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M8 4.4l4.2 1.6v3.2c0 2.5-1.8 4-4.2 5-2.4-1-4.2-2.5-4.2-5V6z" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
        </svg>
      );
    case 'poison':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="2.2" fill="currentColor" />
          <path d="M8 1.8v3M8 11.2v3M2.6 4.9l2.6 1.5M10.8 9.6l2.6 1.5M13.4 4.9l-2.6 1.5M5.2 9.6l-2.6 1.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'annihilator':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 1.6l1.8 4.6L14.4 8l-4.6 1.8L8 14.4 6.2 9.8 1.6 8l4.6-1.8z" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
          <circle cx="8" cy="8" r="1.5" fill="currentColor" />
        </svg>
      );
    case 'exalted':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2.4 12.2l1-6.4 3 2.6L8 4l1.6 4.4 3-2.6 1 6.4z" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
        </svg>
      );
    case 'changeling':
    case 'dfc':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="6.2" cy="8" r="3.8" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="9.8" cy="8" r="3.8" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'equip':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4.2 3.2h7.6v3.2H4.2z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M8 6.4v7.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'enchant':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <ellipse cx="8" cy="8" rx="5.8" ry="3.2" fill="none" stroke="currentColor" strokeWidth="1.55" />
          <path d="M8 2.2l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="currentColor" />
        </svg>
      );
    case 'vehicle':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" strokeWidth="1.55" />
          <path d="M8 3v10M3 8h10" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'cost':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="4.6" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="4.8" cy="10.6" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="11.2" cy="10.6" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'sun':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="3" fill="currentColor" />
          <path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M12.6 3.4l-1.4 1.4M4.8 11.2l-1.4 1.4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'moon':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M11.8 11.4A5.2 5.2 0 0 1 6.4 3a5.2 5.2 0 1 0 5.4 8.4z" fill="currentColor" />
        </svg>
      );
    case 'rebirth':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="4.6" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.55" />
          <path d="M8 6.8v7M5 9.4h6" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );
    case 'tokens':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2.6" y="4.2" width="6.4" height="8.8" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 2.8h5.8a1.2 1.2 0 0 1 1.2 1.2v7.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'growth':
    case 'level':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3.2 8.2L8 3.4l4.8 4.8M3.2 12.6L8 7.8l4.8 4.8" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'evasion':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2.4 11.6c2-5.4 5.2-7.2 10.8-7.2M10.2 2.2l3.2 2.2-3.2 2.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7.6 9.8v3.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'stealth':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 1.6L10 6l4.4 2L10 10l-2 4.4L6 10 1.6 8 6 6z" fill="currentColor" />
          <circle cx="8" cy="8" r="1.4" fill="#071022" />
        </svg>
      );
    case 'boost':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M6 2.2l1.2 2.8L10 6.2 7.2 7.4 6 10.2 4.8 7.4 2 6.2l2.8-1.2zM11.6 8.6l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" fill="currentColor" />
        </svg>
      );
    case 'recast':
    case 'cycle':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3.2 6.6A5 5 0 0 1 12.4 5M12.8 2.6v2.8H10M12.8 9.4A5 5 0 0 1 3.6 11M3.2 13.4v-2.8H6" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'time':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4.2 2.4h7.6M4.2 13.6h7.6M4.8 2.4L8 8l3.2-5.6M4.8 13.6L8 8l3.2 5.6" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'battle':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 2l5 3v6l-5 3-5-3V5z" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M8 5v6M5.4 7.4L8 5l2.6 2.4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'bond':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M6.4 10.6a3.2 3.2 0 1 1 0-5.2M9.6 5.4a3.2 3.2 0 1 1 0 5.2" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );
    case 'saga':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="3.4" y="2.2" width="9.2" height="11.6" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.55" />
          <path d="M5.6 5.4h4.8M5.6 8h4.8M5.6 10.6h3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'case':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="7.2" cy="7.2" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M10.2 10.2l3.4 3.4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'room':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3.2 13.6V3a1 1 0 0 1 1-1h7.6a1 1 0 0 1 1 1v10.6M2.2 13.6h11.6" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
          <circle cx="10" cy="8.2" r="1" fill="currentColor" />
        </svg>
      );
    case 'color':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 2.2L13.8 12.8H2.2z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'monstrous':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2.6 13.4V6.2l3 2.4L8 3l2.4 5.6 3-2.4v7.2z" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M5.4 11.4h5.2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'paired':
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="5.2" cy="8" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="10.8" cy="8" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'granted':
    case 'choice':
    default:
      return (
        <svg className="overlay-badge-svg" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 1.6l1.7 4.7 4.7 1.7-4.7 1.7L8 14.4 6.3 9.7 1.6 8l4.7-1.7z" fill="currentColor" />
        </svg>
      );
  }
}
