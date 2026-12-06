/**
 * edh-d-49 (CR 706.2, 706.6; Night Shift of the Living Dead, Xenosquirrels, Monitor Monitor): the "after you roll" options of the roller's rule-modifying statics
 * (`rollAdjust`: "you may pay ... If you do, increase or decrease the result by 1"; `rollReroll`: "you may pay {1} to reroll one or more dice you rolled"; types/ability.ts
 * RuleModDef). They are the roller's choices, made when the instruction's dice are rolled and before anything (an event, a trigger, a results table) sees a result, so a rerolled
 * original roll never happened and "whenever you roll a 6" sees the adjusted result. Called by core/dice.ts#rollDice through the hook this builds; the handler
 * effects/handlers/game.ts#rollDie only passes it in. Nothing here proposes an event: paying the cost goes through the ordinary `pay` step.
 */
import { installRollHookProvider, type RollHook, type RolledDie } from '../core/dice';
import type { EffectStep } from '../types/ability';
import type { PlayerId } from '../types/ids';
import { rollOptions } from '../statics/hooks';
import { charsThroughLayer7b } from '../statics/layers';
import type { Game } from '../core/game';
import { makeCtx } from './ctx';
import { runSteps } from './run';

/** The hook for `player`'s roll of N-sided dice, or none when no such option applies to them (so the roll behaves as before). */
export function rollHook(g: Game, player: PlayerId, sides: number): RollHook | undefined {
  // CR 706.2b: when several effects may modify the natural result, the effects that reroll the die are considered first, then those that increase or decrease the result
  const sources = [...rollOptions(g.s, player)].sort((a, b) => Number(b.effect.s === 'rule' && b.effect.rule === 'rollReroll') - Number(a.effect.s === 'rule' && a.effect.rule === 'rollReroll'));
  if (sources.length === 0) return undefined;
  return (dice, reroll) => {
    for (const src of sources) {
      const eff = src.effect;
      if (eff.s !== 'rule' || dice.length === 0) continue;
      const obj = src.source === null ? undefined : g.s.objects[src.source];
      if (!obj || obj.zone !== 'battlefield') continue; // the source must still be there to be asked (CR 400.7)
      if (eff.rule === 'rollExchange') { if (eff.value === sides) exchange(g, player, sides, dice, obj.id); continue; } // edh-j-403: no cost
      if (eff.cost === undefined) continue;
      const stats = g.player(player).turnStats;
      if (eff.oncePerTurn === true && stats.rollOptionsUsed?.includes(obj.id)) continue; // "Do this only once each turn": counted for the source object
      const scx = makeCtx(g, obj, { targets: [], steps: [] });
      scx.controller = src.controller;
      const pay: EffectStep = { op: 'pay', who: { ref: 'you' }, cost: eff.cost };
      if (!runSteps(scx, [pay]).performed) continue; // declined, or the cost can't be paid: nothing changes
      if (eff.oncePerTurn === true) (stats.rollOptionsUsed ??= []).push(obj.id); // used up even if the choice that follows changes nothing (ruling 2022-10-07)
      if (eff.rule === 'rollAdjust') adjust(g, player, sides, dice, typeof eff.value === 'number' ? eff.value : 1, g.nameOf(obj.id));
      else reroll(rerollChoice(g, player, sides, dice, g.nameOf(obj.id)));
    }
  };
}

/**
 * edh-j-403 (CR 706.2, 613.4b; Vedalken Squirrel-Whacker): "you may exchange one result with this creature's base power or base toughness": the roller sees the results and the
 * source's base values, and may pick one die and one of the two; the die takes that base value and the base power or toughness becomes the result (a layer 7b effect with no end,
 * written on the source). A base value that is not a number (a characteristic-defining ability) cannot be exchanged.
 */
function exchange(g: Game, player: PlayerId, sides: number, dice: RolledDie[], sourceId: import('../types/ids').ObjectId): void {
  const base = charsThroughLayer7b(g.s).get(sourceId);
  const num = (v: unknown): number | undefined => (v !== undefined && /^-?\d+$/.test(String(v)) ? Number(v) : undefined);
  const power = num(base?.power), toughness = num(base?.toughness);
  if (power === undefined && toughness === undefined) return;
  const name = g.nameOf(sourceId);
  const options: { id: string; label: string }[] = [{ id: 'none', label: 'Keep the results' }];
  dice.forEach((d, i) => {
    const where = dice.length > 1 ? ` (die ${i + 1})` : '';
    if (power !== undefined) options.push({ id: `${i}:p`, label: `Exchange ${d.result}${where} with base power ${power}` });
    if (toughness !== undefined) options.push({ id: `${i}:t`, label: `Exchange ${d.result}${where} with base toughness ${toughness}` });
  });
  const picked = g.choose({ kind: 'chooseOption', player, prompt: `${name}: you may exchange a d${sides} result with its base power or base toughness.`, options, min: 1, max: 1, rules: ['CR 706.2', 'CR 613.4b'] }).ids[0] ?? 'none';
  const [index, which] = picked.split(':');
  const die = dice[Number(index)];
  if (!die || (which !== 'p' && which !== 't')) return;
  const old = which === 'p' ? power : toughness;
  if (old === undefined) return;
  const result = die.result;
  die.result = old;
  const scx = makeCtx(g, g.s.objects[sourceId]!, { targets: [], steps: [] });
  runSteps(scx, [{ op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: { ref: 'self' }, mods: [{ layer: '7b', ...(which === 'p' ? { power: result } : { toughness: result }) }] }] }]);
  g.log(`${g.player(player).name} exchanges a d${sides} result of ${result} with the base ${which === 'p' ? 'power' : 'toughness'} of ${name} (${old}).`, { rules: ['CR 706.2'], level: 'action' });
}

/** CR 706.2: "increase or decrease the result by N" of ONE die: the roller sees every result first and picks the die and the direction (ruling 2022-10-07). */
function adjust(g: Game, player: PlayerId, sides: number, dice: RolledDie[], by: number, source: string): void {
  const options: { id: string; label: string }[] = [];
  const seen = new Set<number>();
  dice.forEach((d, i) => {
    if (seen.has(d.result)) return; // dice with the same result are the same choice
    seen.add(d.result);
    const where = dice.length > 1 ? ` (die ${i + 1})` : '';
    options.push({ id: `${i}:up`, label: `Increase ${d.result} to ${d.result + by}${where}` }, { id: `${i}:down`, label: `Decrease ${d.result} to ${d.result - by}${where}` });
  });
  const picked = g.choose({
    kind: 'chooseOption', player, prompt: `${source}: change a d${sides} result by ${by}.`, options, min: 1, max: 1, rules: ['CR 706.2'],
  }).ids[0];
  const [index, dir] = (picked ?? '').split(':');
  const die = dice[Number(index)];
  if (!die || (dir !== 'up' && dir !== 'down')) return;
  const before = die.result;
  die.result += dir === 'up' ? by : -by;
  g.log(`${g.player(player).name} changes a d${sides} result from ${before} to ${die.result} (${source}).`, { rules: ['CR 706.2'], level: 'action' });
}

/** "Reroll one or more dice you rolled": the roller picks any of the dice just rolled (the one payment covers all of them, ruling 2022-10-07). */
function rerollChoice(g: Game, player: PlayerId, sides: number, dice: RolledDie[], source: string): number[] {
  if (dice.length === 1) return [0];
  const ids = g.choose({
    kind: 'chooseOption', player, prompt: `${source}: choose the d${sides} to reroll.`, min: 1, max: dice.length, rules: ['CR 706.2'],
    options: dice.map((d, i) => ({ id: String(i), label: `Die ${i + 1}: ${d.result}` })),
  }).ids;
  return ids.map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < dice.length);
}

installRollHookProvider(rollHook); // edh-d-49: a die rolled to pay a cost (rules/pay-parts.ts) reaches the same options
