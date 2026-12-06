/**
 * What an opponent's permanent keeps the bot from doing, in card points, for an effect that would remove it: only what the bot has now that the permanent stops
 * (its creatures that can't attack, its creature abilities that can't be activated, the cards in its hand or graveyard that can't be cast or don't work), so a
 * lock piece that stops nothing of the bot's is worth no more than its card; less when it holds back its controller's own attackers (Moat).
 */
import type { AbilityDef, ObjectFilter, ObjectId, PlayerId } from '@openmtg/engine';
import { battlefield, controller, creatures, hand, pt, type Ctx } from './context';
import { matchesFor } from './stakes';

/** Keywords that let a card be cast or used from its owner's graveyard (CR 702.34 flashback, 702.138 escape, 702.133 jump-start, 702.81 retrace, 702.84 unearth, ...). */
const FROM_GRAVEYARD = ['flashback', 'escape', 'jumpstart', 'jump-start', 'retrace', 'unearth', 'disturb', 'embalm', 'eternalize', 'aftermath', 'scavenge', 'encore'];

type Eff = { s: string; [k: string]: unknown };
type Filterish = { power?: { op?: string; value?: unknown }; [k: string]: unknown };

const defsOf = (ctx: Ctx, id: ObjectId): AbilityDef[] => ctx.chars(id)?.abilities.map((a) => a.def) ?? [];
const graveyard = (ctx: Ctx, p: PlayerId): ObjectId[] => ctx.view.zones.graveyard[p] ?? [];
const usesGraveyard = (ctx: Ctx, id: ObjectId): boolean => defsOf(ctx, id).some((a) => a.kind === 'keyword' && FROM_GRAVEYARD.includes(String(a.keyword)));
const entersTrigger = (ctx: Ctx, id: ObjectId): boolean => defsOf(ctx, id).some((a) => a.kind === 'triggered'
  && a.trigger.on.some((e) => e.ev === 'zoneChange' && (e as { to?: string }).to === 'battlefield' && (e as { subject?: { self?: boolean } }).subject?.self === true));
const activates = (ctx: Ctx, id: ObjectId): number => defsOf(ctx, id).reduce((n, a) => (a.kind === 'activated' && a.isLoyalty !== true ? Math.max(n, a.isMana ? 1 : 1.5) : n), 0);

/** "power greater than the number of cards in your hand" (Ensnaring Bridge): the number the lock's controller has now. */
function resolved(ctx: Ctx, f: ObjectFilter, owner: PlayerId): ObjectFilter {
  const p = (f as Filterish).power;
  const q = p?.value as { q?: string; zone?: string; of?: { ref?: string } } | undefined;
  if (!p || typeof p.value === 'number' || !q) return f;
  if (q.q === 'zoneSize' && q.zone === 'hand' && (q.of?.ref ?? 'you') === 'you') return { ...f, power: { ...p, value: hand(ctx, owner).length } } as ObjectFilter;
  const { power: _p, ...rest } = f as Filterish;
  return rest as ObjectFilter;
}

export function lockedBy(ctx: Ctx, id: ObjectId): number {
  const o = ctx.view.objects[id];
  const owner = controller(ctx, id);
  if (!o || o.zone !== 'battlefield' || !owner || owner === ctx.me) return 0;
  const me = ctx.me;
  const mine = creatures(ctx, me);
  const myHand = hand(ctx, me);
  let worth = 0;
  for (const a of defsOf(ctx, id)) {
    if (a.kind === 'static') {
      for (const e of a.effects as unknown as Eff[]) {
        const subject = e['subject'] as { ref?: string; who?: string; filter?: ObjectFilter } | undefined;
        const action = e['action'] as string | undefined;
        if (e.s === 'restrict' && e['mode'] === 'cant' && subject) {
          const f = subject.filter;
          if (f && (f as { chosen?: unknown }).chosen !== undefined) continue; // a named card (Pithing Needle) is weighed where the name is chosen
          // "Creatures without flying can't attack" (Moat, Ensnaring Bridge; CR 508.1c): each of the bot's creatures it holds back
          if (action === 'attack' && f) for (const c of mine) {
            const power = pt(ctx, c).power;
            if (power > 0 && matchesFor(ctx, c, resolved(ctx, f, owner), owner)) worth += 1 + power * 0.5;
          }
          // ... and its controller's own creatures it holds back, which can't attack the bot while it stays
          if (action === 'attack' && f) for (const c of creatures(ctx, owner)) {
            const power = pt(ctx, c).power;
            if (power > 0 && matchesFor(ctx, c, resolved(ctx, f, owner), owner)) worth -= 1 + power * 0.5;
          }
          // "Activated abilities of creatures can't be activated" (Cursed Totem, Linvala, Keeper of Silence; CR 602.5)
          if (action === 'activate' && f && e['exceptMana'] !== true) for (const p of battlefield(ctx, me)) if (matchesFor(ctx, p, f, owner)) worth += activates(ctx, p);
          // "Players can't cast spells from graveyards" (Grafdigger's Cage), "can't cast spells from anywhere other than their hands" (Drannith Magistrate)
          const notFromHand = action === 'cast' && (e['other'] as { not?: { castFrom?: string } } | undefined)?.not?.castFrom === 'hand';
          if ((action === 'castFromZone' && (e['fromZones'] as string[] | undefined)?.includes('graveyard')) || notFromHand) {
            if (subject.who === 'player' || subject.who === 'opponent') worth += 1.5 * graveyard(ctx, me).filter((g) => usesGraveyard(ctx, g)).length;
          }
          // "Each opponent can cast spells only any time they could cast a sorcery" (Teferi, Time Raveler; CR 307.1): the bot's instants in hand
          if (action === 'castAtInstantSpeed') worth += 0.75 * myHand.filter((h) => ctx.chars(h)?.types.includes('Instant')).length;
          // "Spells with the chosen name can't be cast" (Meddling Mage, CR 201.4): the bot's cards of that name in hand
          const chosen = (e['other'] as { chosen?: { link?: string } } | undefined)?.chosen;
          if (action === 'cast' && chosen?.link) {
            const named = JSON.stringify((o as { links?: Record<string, unknown> }).links?.[chosen.link] ?? '');
            for (const h of myHand) { const c = ctx.chars(h); if (c && !c.types.includes('Land') && named.includes(`"${c.name}"`)) worth += 1.5 + c.manaValue * 0.5; }
          }
        }
        // "Creatures can't attack you unless their controller pays {2} for each creature ..." (Propaganda, Ghostly Prison; CR 508.1d, 508.1h)
        if (e.s === 'rule' && e['rule'] === 'attackTax') for (const c of mine) {
          const power = pt(ctx, c).power;
          if (power > 0 && matchesFor(ctx, c, e['of'] as ObjectFilter | undefined, owner)) worth += 0.5 + power * 0.5;
        }
        // "Creatures entering don't cause abilities to trigger" (Torpor Orb, CR 603.2g): the bot's creature cards in hand with an "enters" trigger
        if (e.s === 'triggerMod' && e['suppress'] === true && (e['cause'] as { to?: string } | undefined)?.to === 'battlefield') {
          worth += myHand.filter((h) => ctx.chars(h)?.types.includes('Creature') && entersTrigger(ctx, h)).length;
        }
        // "If a card would be put into an opponent's graveyard, exile it instead" (Rest in Peace, Leyline of the Void; CR 614.1a): its graveyard cards to come
        if (e.s === 'replace' && (e['replaces'] as { ev?: string; to?: string } | undefined)?.to === 'graveyard'
          && (e['body'] as { destination?: { zone?: string } } | undefined)?.destination?.zone === 'exile') {
          worth += myHand.filter((h) => usesGraveyard(ctx, h)).length;
        }
        // "Nonbasic lands are Mountains" (Blood Moon, CR 305.7, 613.1d): the bot's nonbasic lands lose their own abilities
        if (e.s === 'continuous' && (e['mods'] as { layer?: unknown; subtypes?: { set?: unknown } }[] | undefined)?.some((m) => m.layer === 4 && m.subtypes?.set !== undefined)) {
          const f = (e['affects'] as { filter?: ObjectFilter } | undefined)?.filter;
          if (f) worth += 1.5 * battlefield(ctx, me).filter((l) => ctx.chars(l)?.types.includes('Land') && !ctx.chars(l)?.supertypes.includes('Basic') && matchesFor(ctx, l, f, owner)).length;
        }
      }
    }
    // "Whenever a player casts a spell with mana value equal to the number of charge counters on ~, counter that spell" (Chalice of the Void, CR 107.3)
    if (a.kind === 'triggered' && a.effect.steps.some((st) => st.op === 'counter')) {
      for (const t of a.trigger.on) {
        const mv = (t as { ev?: string; spell?: { manaValue?: { op?: string; value?: { q?: string; kind?: string } } } }).spell?.manaValue;
        if (t.ev !== 'cast' || mv?.op !== '==' || mv.value?.q !== 'counters') continue;
        const n = o.counters[mv.value.kind ?? 'charge'] ?? 0;
        worth += 1.5 * myHand.filter((h) => { const c = ctx.chars(h); return c != null && !c.types.includes('Land') && c.manaValue === n; }).length;
      }
    }
  }
  return Math.max(-6, Math.min(worth, 12));
}
