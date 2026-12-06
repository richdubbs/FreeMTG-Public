/**
 * Pass 8g, that-turn (edh-b-26; CR 603.7a, 611.2a, 514.2; Giant Slug: "At the beginning of your next upkeep, choose a basic land type. This creature gains landwalk of the chosen
 * type until the end of that turn."): "until the end of that turn" (parser/holes/dur.ts, the duration `endOfTurn` with the marker `$thatTurn`) names the turn in which a delayed
 * triggered ability of the same ability triggers: said inside the instructions of a delayed trigger that waits for a step of a turn, it is "until end of turn" as that trigger
 * resolves. The marker is taken away exactly there; anywhere else it stays, and the lint (a leftover marker) leaves the sentence manual (fail closed: "that turn" would name a turn
 * this pass does not know).
 */
import type { Draft, Rec } from './types';
import { cloneDraft, isRec, sequences, visit } from './util';

const MARK = '$thatTurn';
const stepDelay = (r: Rec): boolean => r['op'] === 'delay' && Array.isArray(r['do']) && isRec(r['when']) && r['when']['at'] === 'step';

export function lowerThatTurn(draft: Draft): Draft {
  if (!sequences(draft).some((seq) => seq.some((u) => u.manual === undefined && JSON.stringify(u.steps).includes(MARK)))) return draft;
  const d = cloneDraft(draft);
  for (const seq of sequences(d)) for (const u of seq) {
    if (u.manual !== undefined) continue;
    visit(u.steps, (n) => {
      if (!stepDelay(n)) return undefined;
      visit(n['do'], (m) => {
        if (m['op'] === 'delay') return false; // (a delayed trigger nested inside has its own turn)
        if (m['d'] === 'endOfTurn' && m[MARK] === true) delete m[MARK];
        return undefined;
      });
      return false;
    });
  }
  return d;
}

/**
 * Pass 8h, chosen-landwalk (edh-b-26; CR 607.2d, 608.2d, 702.14a; Giant Slug: "choose a basic land type. This creature gains landwalk of the chosen type ..."): the keyword
 * "landwalk of the chosen type" reads the choice stored under the link `landType` (effects/handlers/lasting-fix.ts, statics/mods.ts; Traveler's Cloak's "As ~ enters, choose a land
 * type"), but the instruction "choose a basic land type" (eff.edhd46.choose.basicLandType) stores its choice under the name its "becomes that type" readers use
 * (`chosenCreatureType`), so the landwalk found no choice and the creature gained nothing. When the instructions of one ability choose a land type that way and a LATER instruction
 * grants landwalk of the chosen type, and nothing else of the ability reads the choice by its old name, the choice is stored under `landType`. Anything else stays as it was.
 */
export function lowerChosenLandwalk(draft: Draft): Draft {
  const OLD = 'chosenCreatureType';
  const NEW = 'landType';
  const wants = (steps: unknown): boolean => { const s = JSON.stringify(steps); return s.includes('"quality":"chosen:landType"') && s.includes(`"what":"landType"`) && s.includes(`"link":"${OLD}"`); };
  if (!sequences(draft).some((seq) => wants(seq.filter((u) => u.manual === undefined).map((u) => u.steps)))) return draft;
  const d = cloneDraft(draft);
  for (const seq of sequences(d)) {
    const units = seq.filter((u) => u.manual === undefined);
    if (!wants(units.map((u) => u.steps))) continue;
    const chooses: Rec[] = [];
    let landwalkAfter = false;
    let otherReader = false;
    for (const u of units) visit(u.steps, (n) => {
      if (n['op'] === 'chooseValue' && n['what'] === 'landType' && n['link'] === OLD && n['as'] === OLD) chooses.push(n);
      else if (n['kind'] === 'keyword' && n['keyword'] === 'landwalk' && n['quality'] === 'chosen:landType') { if (chooses.length === 1) landwalkAfter = true; else otherReader = true; }
      else if (n['chosen'] === OLD || (n['ref'] === 'bound' && n['name'] === OLD) || (n['op'] !== 'chooseValue' && n['link'] === OLD)) otherReader = true;
      return undefined;
    });
    if (chooses.length !== 1 || !landwalkAfter || otherReader) continue;
    chooses[0]!['link'] = NEW;
    chooses[0]!['as'] = NEW;
  }
  return d;
}

/**
 * Pass 8i, others-than-just-exiled (edh-b-26; CR 607.2a, 400.7, 608.2c; Mysterious Limousine: "exile up to one other target creature until ~ leaves the battlefield. If a creature
 * is put into exile this way, return each other card exiled with ~ to the battlefield under its owner's control."): "each other card exiled with ~" leaves out the card the
 * instruction right before exiled. The anaphor names that instruction's object (the target), but in exile it is a new object the target no longer names, so the card just exiled
 * would come straight back. The `not` of the description is rewritten to the name the exile itself is bound to (its `as`, the objects as they are in exile), exactly when: the
 * sentence is one `if` on what the instruction NAMED by its `did` exiled, that instruction is a move to exile of the same object the `not` names, and the cards described are the
 * linked exile's. Anything else stays as it was.
 */
export function lowerOthersThanJustExiled(draft: Draft): Draft {
  const reads = (v: unknown): boolean => { const s = JSON.stringify(v); return s.includes('"cond":"did"') && s.includes('"link":"exiled"') && s.includes('"not":{"is":{"ref":"target"'); };
  if (!sequences(draft).some((seq) => seq.some((u) => u.manual === undefined && reads(u.steps)))) return draft;
  const d = cloneDraft(draft);
  for (const seq of sequences(d)) {
    const exiles = new Map<string, Rec>(); // the top-level moves to exile of the sentences before, by the name they are bound to
    for (const u of seq) {
      if (u.manual !== undefined) { exiles.clear(); continue; }
      for (const st of u.steps) {
        if (st['op'] === 'if' && isRec(st['cond']) && st['cond']['cond'] === 'did' && typeof st['cond']['step'] === 'string' && st['cond']['to'] === 'exile' && Array.isArray(st['then'])) {
          const mv = exiles.get(st['cond']['step']);
          if (mv !== undefined) visit(st['then'], (n) => {
            const is = n['is'];
            const not = n['not'];
            if (!isRec(is) || is['ref'] !== 'linked' || is['link'] !== 'exiled' || !isRec(not) || Object.keys(not).length !== 1 || !isRec(not['is'])) return undefined;
            if (JSON.stringify(not['is']) === JSON.stringify(mv['what'])) n['not'] = { is: { ref: 'bound', name: mv['as'] } };
            return undefined;
          });
        }
        if (st['op'] === 'move' && typeof st['as'] === 'string' && isRec(st['to']) && st['to']['zone'] === 'exile' && isRec(st['what']) && st['what']['ref'] === 'target') exiles.set(st['as'], st);
      }
    }
  }
  return d;
}
