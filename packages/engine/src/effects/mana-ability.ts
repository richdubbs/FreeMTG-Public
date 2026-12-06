/**
 * WP31: the interpreter side of a mana ability whose mana is decided as it resolves (rules/mana.ts#installManaAbilityResolver): "{T}: Add one mana of the
 * chosen color" (Paradise Plume), "Add X mana of any one color", a mana ability with a step beside `addMana`. Owner: WP31 (an addition to the files of design
 * 5.1). A mana ability doesn't use the stack (CR 605.3b): its steps run at once through the op handlers, in a context with no stack object, no targets
 * (CR 605.1a: a mana ability has none) and no triggering event. Loading this module installs the resolver; effects/funnels.ts loads it.
 *
 * PAY1: it also installs the amount reader (rules/mana.ts#installManaAmountReader): the amount of "Add X mana ..." evaluated in the same context as the
 * resolver's, so the auto-payer plans with the amount the ability will add (CR 106.1, 605.3b). The reader only reads: a Game around the state, no decision.
 */
import { Game } from '../core/game';
import type { GameObject, GameState } from '../types/state';
import type { PlayerId } from '../types/ids';
import type { ActivatedInfo } from '../rules/abilities';
import { activatingPaid, activatingX, installManaAbilityResolver, installManaAmountReader, installManaProductionReader, installColoredManaBecomes, installTappedManaCollapse, installTappedManaColorChoice, installTappedManaKeepsColorless, installTappedManaOnlyColorless, installTappedManaOnlyFrom, installTapManaMultiplier } from '../rules/mana';
import { coloredManaBecomes, tapManaMultiplier, tapManaMultiplierSources, tappedManaCollapseAt, tappedManaColorChoice, tappedManaOnlyColorless, tappedManaOnlyFrom, tappedManaOnlyKeepsColorless, withResolvingAbility } from '../statics/hooks';
import type { ExecCtx } from './api';
import { evalQty } from './eval';
import { runSteps } from './run';
import { couldProduceTypes, plannedProduction } from './handlers/cards-mana';
import { installCouldProduceReader } from '../rules/filter';

/** The context a mana ability resolves in (no stack object, no targets, no event). */
function manaCtx(g: Game, player: PlayerId, source: GameObject, info: ActivatedInfo): ExecCtx {
  return {
    g, source: { id: source.id, zone: 'battlefield' }, stackId: null, controller: player, program: info.def.effect, stack: null, targets: new Map(), event: null,
    bindings: new Map(), results: new Map(), vars: new Map(),
    manaAbilityKey: `${source.id}|${info.key}`, // edh-h-35: the Quantity `activatedThisTurn` of a mana ability (CR 602.2, 605.3b)
    ...(activatingPaid(g) !== undefined ? { manaPaid: activatingPaid(g)! } : {}), // edh-top-2: what the cost exiled (ObjRef costExiled)
    choices: new Map(), // std-mana-12 (CR 106.1, 608.2c): what an addMana step with a `link` records ("becomes that color", lasting-fix.ts#fixChosen)
  };
}

installManaAbilityResolver((g, player, source, info) => {
  const x = activatingX(g); // p2-mana-1: the X announced for its cost (rules/mana.ts#counterXPart)
  const cx = { ...manaCtx(g, player, source, info), ...(x !== undefined ? { manaX: x } : {}) };
  // edh-next-122 (CR 605.3b, 113.3c): a mana ability activated while something resolves is its own ability: not part of that resolution (statics/hooks.ts#withResolvingAbility)
  withResolvingAbility(undefined, () => runSteps(cx, info.def.effect.steps));
});

installTapManaMultiplier(tapManaMultiplier, tapManaMultiplierSources); // std-mana-1 (CR 106.12, 614.1a)
installTappedManaCollapse(tappedManaCollapseAt); // edh-next-12 (CR 106.12, 614.1a; Damping Sphere)
installTappedManaKeepsColorless(tappedManaOnlyKeepsColorless); // edh-e-156 (Hall of Gemstone)
installTappedManaColorChoice(tappedManaColorChoice); // edh-e-156 (CR 106.12, 614.1a; Pulse of Llanowar, Harvest Mage)
installColoredManaBecomes(coloredManaBecomes); // edhj514 (CR 106.4, 614.1a; False Dawn)
installTappedManaOnlyFrom(tappedManaOnlyFrom); // edh-m-23 (Quarum Trench Gnomes)
installTappedManaOnlyColorless(tappedManaOnlyColorless); // edh-c-72 (CR 106.12, 614.1a; Ritual of Subdual)

installManaAmountReader((s: GameState, player, source, info, count) => evalQty(manaCtx(new Game(s), player, source, info), count));

installManaProductionReader((s: GameState, player, source, info, step) => plannedProduction(manaCtx(new Game(s), player, source, info), step as Parameters<typeof plannedProduction>[1])); // edh-mana-keywords-3

// edh-b-34 (CR 106.7; Break the Ice): what one permanent's mana abilities could produce now, read as "any type that a land could produce" reads it (each ability as its controller's)
installCouldProduceReader((s: GameState, o: GameObject) => couldProduceTypes({
  g: new Game(s), source: { id: o.id, zone: 'battlefield' }, stackId: null, controller: o.controller, program: { targets: [], steps: [] }, stack: null, targets: new Map(), event: null,
  bindings: new Map(), results: new Map(), vars: new Map(), choices: new Map(),
}, { ref: 'fixed', objects: [{ id: o.id, zone: 'battlefield' }] }, { incomplete: false }, s.objects[o.id]?.zone === 'battlefield' ? undefined : [{ id: o.id, zone: 'battlefield' }] /* edh-b-54 (CR 608.2h): as it last existed */)); // (review) the types its readable abilities give: a land with "{T}: Add {C}" and an ability the engine cannot read still could produce {C} (Nykthos, Gemstone Caverns)
