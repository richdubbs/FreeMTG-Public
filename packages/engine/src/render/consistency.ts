/**
 * Model facts the gate checks against each other rather than against words (WP2). First the ability must be of the model's shape at all (the schema: a
 * player where a player goes, an object where an object goes), since the renderer prints some slots without asking what they hold.
 * Some fields of an ability are fixed by the rest of the model, not by any
 * phrase: the renderer prints the same text whatever they hold, so the gate compares them with the model they follow from and refuses a mismatch
 * (`NoRenderer`), never a guess.
 *
 *  - `isMana` (CR 605.1a): a mana ability has no target, is not a loyalty ability, could add mana and moves no card to or from a library (the last is this
 *    project's reading, not the CR's: the parser's, model/library-moves.ts); an ability that has none of those and says "Add" is one.
 *  - step names (CR 608.2c, 603.12): a `step` a condition, quantity or reference reads, and the `did` of a reflexive trigger, must name a step of the
 *    ability. "If you do" / "If you don't" / "When you do" (a plain `did` condition, no `which`) reads the instruction right before it: the nearest named step
 *    before it in the order the ability runs, counting the steps nested in the earlier ones and the step it is part of.
 *  - the zones an ability functions in (CR 113.6, 112.6, 601.2): an ability about casting the object itself (it costs less, can't be countered, can be cast only
 *    when, an additional or alternative cost, "When you cast this spell") works on the stack; an ability that works only on the stack is one of those; the
 *    replacement of how the object itself enters works on the stack and the battlefield.
 *  - "the rest" (CR 608.2c): the group less the cards chosen from it, `{is: <group>, not: {is: <chosen>}}`, names two different groups of the ability that are
 *    tied together (the choice was made among the group, or the group holds the choice), since the words say neither name.
 *  - a target that an instruction moved and named (CR 400.7, 608.2c): what a later instruction acts on is the moved object, its name, never the target, which is
 *    an object that no longer exists (both print as "it").
 *  - targets (CR 601.2d, 115.3): `distinctFrom` names other targets of the ability, never its own spec; a divided amount is the amount of the one instruction
 *    that divides it.
 */
import type { AbilityDef } from '../types/ability';
import { movesLibraryCards } from '../model/library-moves';
import { schemaIssues } from '../model/validate';
import { NoRenderer } from './text';

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => x !== null && typeof x === 'object' && !Array.isArray(x);
const ABILITY_KINDS = new Set(['spell', 'activated', 'triggered', 'static', 'keyword', 'chapter', 'classLevel', 'levelBracket', 'case', 'stickerLine', 'manual']);
/** A nested ability (granted, quoted, a token's): its own facts are its own, not the outer ability's. */
const isNestedAbility = (n: Rec): boolean => typeof n['kind'] === 'string' && ABILITY_KINDS.has(n['kind']) && ('text' in n || 'effect' in n || 'effects' in n || 'keyword' in n);

/** An `addMana` step of this ability's own instructions (not of an ability or token it creates or grants). */
function addsMana(node: unknown, root = true): boolean {
  if (Array.isArray(node)) return node.some((x) => addsMana(x, false));
  if (!isRec(node)) return false;
  if (!root && isNestedAbility(node)) return false;
  if (node['op'] === 'addMana') return true;
  return Object.keys(node).some((k) => k !== 'token' && addsMana(node[k], false));
}

function checkMana(def: Rec): void {
  if (def['kind'] !== 'activated') {
    if (def['isMana'] !== undefined) throw new NoRenderer('a mana ability flag on an ability that is not activated');
    return;
  }
  const effect = def['effect'];
  const cost = def['cost'];
  if (!isRec(effect) || !isRec(cost)) return;
  const targets = Array.isArray(effect['targets']) ? effect['targets'] : [];
  const mana = def['isLoyalty'] !== true && targets.length === 0 && addsMana(effect) && !movesLibraryCards(cost as never, effect as never);
  if (def['isMana'] === true && !mana) throw new NoRenderer('a mana ability that has a target, is a loyalty ability, adds no mana or moves library cards (CR 605.1a)');
  // ... and one that could add mana is flagged, unless its words leave it to the stack as the parser reads them: no "Add" instruction of the controller (only
  // "each player adds"), or the word "target" (a trigger the mana carries)
  const text = typeof def['text'] === 'string' ? def['text'].replace(/"[^"]*"/g, '""') : '';
  const saysAdd = /(^|[.,;:]\s*|\bthen\s+)(add|a player of your choice adds|choose a player\.\s*that player adds|double the amount of each type of unspent mana)\b/i.test(text) && !/\btargets?\b/i.test(text);
  if (def['isMana'] !== true && mana && saysAdd) throw new NoRenderer('"Add <mana>" with no target that is not a mana ability (CR 605.1a)');
}

/** Every step name (`as`) of the ability, in the order the ability runs (a step's nested steps before its own name). */
function declaredNames(node: unknown, out: string[], root = true): string[] {
  if (Array.isArray(node)) {
    for (const x of node) declaredNames(x, out, false);
  } else if (isRec(node) && (root || !isNestedAbility(node))) {
    for (const k of Object.keys(node)) if (k !== 'as') declaredNames(node[k], out, false);
    if (typeof node['as'] === 'string') out.push(node['as']);
  }
  return out;
}

/** A node whose `step` names a step of the ability (not a turn step: those sit in events, durations and turn conditions). */
const STEP_REF_Q = new Set(['resultCount', 'excessDamage', 'damageDealt', 'lifeLost', 'countersRemoved', 'countersPut', 'votes', 'votesFor']);
function stepRefOf(n: Rec): string | undefined {
  const step = n['step'];
  if (typeof step !== 'string') return undefined;
  if (n['cond'] === 'did') return step;
  if (typeof n['q'] === 'string' && STEP_REF_Q.has(n['q'])) return step;
  if (n['ref'] === 'coinSide' || n['ref'] === 'sacrificedThisWay') return step;
  if (n['op'] === 'discard' && 'which' in n && Object.keys(n).length <= 3) return step; // didNot of countPlayers
  return undefined;
}

function checkStepNames(def: Rec): void {
  const all = new Set(declaredNames(def, []));
  const visitAll = (node: unknown, root: boolean): void => {
    if (Array.isArray(node)) {
      for (const x of node) visitAll(x, false);
      return;
    }
    if (!isRec(node) || (!root && isNestedAbility(node))) return;
    const ref = stepRefOf(node);
    if (ref !== undefined && !all.has(ref)) throw new NoRenderer(`a reference to the step ${ref}, which the ability does not have (CR 608.2c)`);
    const when = node['when'];
    if (isRec(when) && typeof when['did'] === 'string' && !all.has(when['did'])) throw new NoRenderer(`a reflexive trigger on the step ${when['did']}, which the ability does not have (CR 603.12)`);
    if (isRec(node['protectionFromVotedColors']) && typeof (node['protectionFromVotedColors'] as Rec)['step'] === 'string' && !all.has((node['protectionFromVotedColors'] as Rec)['step'] as string)) throw new NoRenderer('a vote step the ability does not have');
    for (const k of Object.keys(node)) visitAll(node[k], false);
  };
  visitAll(def, true);
  // "if you do" / "when you do": the nearest named step before the instruction (the steps of earlier instructions, nested ones included, and the step it is part
  // of); any other reference to a step of the instructions names one that ran before it. A name the instructions never give (a cost's, a trigger's) is not ordered here.
  const isStep = (x: unknown): x is Rec => isRec(x) && typeof x['op'] === 'string';
  const isStepList = (v: unknown): v is unknown[] => Array.isArray(v) && v.some(isStep);
  const instr = new Set<string>();
  const refsIn = (node: unknown, out: string[]): string[] => {
    if (Array.isArray(node)) {
      if (!isStepList(node)) for (const x of node) refsIn(x, out);
    } else if (isRec(node) && !isNestedAbility(node)) {
      const r = stepRefOf(node);
      if (r !== undefined) out.push(r);
      for (const k of Object.keys(node)) refsIn(node[k], out);
    }
    return out;
  };
  const walkList = (list: unknown[], visible: string[]): void => {
    const vis = [...visible];
    for (const s of list) {
      if (!isStep(s)) continue;
      const own = typeof s['as'] === 'string' ? [s['as']] : [];
      const cond = s['cond'];
      const plainDid = isRec(cond) && cond['cond'] === 'did' && typeof cond['step'] === 'string' && cond['which'] === undefined && cond['fewerThan'] === undefined ? cond['step'] : undefined;
      const when = isRec(s['when']) && typeof (s['when'] as Rec)['did'] === 'string' ? (s['when'] as Rec)['did'] as string : undefined;
      for (const name of [plainDid, when]) {
        if (name === undefined || !instr.has(name)) continue;
        if (vis[vis.length - 1] !== name) throw new NoRenderer(`"if you do" on the step ${name}, which is not the instruction right before it (CR 608.2c)`);
      }
      const within = declaredNames(s, [], true); // the step's own name and its body's ("repeat this process until no one pays life" reads the run it follows)
      for (const k of Object.keys(s)) {
        if (isStepList(s[k])) continue;
        for (const name of refsIn(s[k], [])) if (instr.has(name) && !vis.includes(name) && !within.includes(name)) throw new NoRenderer(`a reference to the step ${name} before that step runs (CR 608.2c)`);
      }
      const inner = [...vis, ...own];
      for (const k of Object.keys(s)) if (isStepList(s[k])) walkList(s[k] as unknown[], inner);
      declaredNames(s, vis, true);
    }
  };
  const programs = (node: unknown, root: boolean, act: (steps: unknown[]) => void): void => {
    if (Array.isArray(node)) {
      for (const x of node) programs(x, false, act);
      return;
    }
    if (!isRec(node) || (!root && isNestedAbility(node))) return;
    if (Array.isArray(node['steps']) && Array.isArray(node['targets'])) {
      act(node['steps']);
      return;
    }
    for (const k of Object.keys(node)) programs(node[k], false, act);
  };
  programs(def, true, (steps) => { for (const n of declaredNames(steps, [], true)) instr.add(n); });
  programs(def, true, (steps) => walkList(steps, []));
}

/** References to the target spec `id` anywhere under `node`. */
const namesTarget = (node: unknown, id: string): boolean => JSON.stringify(node ?? null).includes(`{"ref":"target","id":${JSON.stringify(id)}}`);

function checkTargets(def: Rec): void {
  const specs: Rec[] = [];
  const programs: Rec[] = [];
  const visit = (node: unknown, root: boolean): void => {
    if (Array.isArray(node)) {
      for (const x of node) visit(x, false);
      return;
    }
    if (!isRec(node) || (!root && isNestedAbility(node))) return;
    if (Array.isArray(node['targets'])) {
      programs.push(node);
      for (const t of node['targets']) if (isRec(t)) specs.push(t);
    }
    for (const k of Object.keys(node)) visit(node[k], false);
  };
  visit(def, true);
  const ids = new Set(specs.map((t) => t['id']).filter((x): x is string => typeof x === 'string'));
  for (const t of specs) {
    const df = t['distinctFrom'];
    if (df === undefined) continue;
    if (!Array.isArray(df) || df.length === 0 || df.some((x) => typeof x !== 'string' || x === t['id'] || !ids.has(x))) throw new NoRenderer('"another target" that names no other target of the ability (CR 115.3)');
  }
  for (const p of programs) {
    for (const t of p['targets'] as unknown[]) {
      if (!isRec(t) || !isRec(t['divide']) || typeof t['id'] !== 'string') continue;
      const id = t['id'];
      const div = t['divide'] as Rec;
      const users: Rec[] = [];
      const find = (node: unknown): void => {
        if (Array.isArray(node)) node.forEach(find);
        else if (isRec(node) && !isNestedAbility(node)) {
          if (div['what'] === 'damage' && node['op'] === 'damage' && node['divided'] === 'announced' && namesTarget(node['to'], id)) users.push(node);
          else if (div['what'] === 'counters' && node['op'] === 'putCounters' && namesTarget(node['on'], id)) users.push(node);
          else if (div['what'] === 'damage' && node['op'] === 'effect' && node['divided'] === true && Array.isArray(node['effects'])) {
            // "prevent the next N damage ... divided as you choose": the budget of the one prevention shield on the target
            for (const e of node['effects'] as unknown[]) if (isRec(e) && isRec(e['body']) && (e['body'] as Rec)['b'] === 'prevent' && namesTarget(e['replaces'], id)) users.push({ amount: (e['body'] as Rec)['amount'] });
          }
          for (const k of Object.keys(node)) find(node[k]);
        }
      };
      find(p['steps'] ?? p['do']);
      if (users.length !== 1) continue;
      const amount = div['what'] === 'damage' ? users[0]!['amount'] : users[0]!['count'];
      if (JSON.stringify(amount) !== JSON.stringify(div['total'])) throw new NoRenderer('a divided total that is not the amount of the instruction that divides it (CR 601.2d)');
    }
  }
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
/** An effect of a static ability about casting the object itself as a spell. */
function castSelf(e: Rec): boolean {
  const s = e['s'];
  if (s === 'additionalCost' || s === 'alternativeCost' || s === 'castWith') return true;
  if (s === 'rule') return e['rule'] === 'castTargetNot' || e['rule'] === 'spendManaOnlyFrom';
  if (s === 'costMod') return isRec(e['applies']) && (e['applies'] as Rec)['self'] === true;
  if (s === 'restrict') return same(e['subject'], { ref: 'self' }) && (e['action'] === 'beCountered' || e['action'] === 'cast' || e['action'] === 'beCopied');
  return false;
}
/** An effect a static ability may have when it works only on the stack (an ability about the spell itself, or "as long as ~ is on the stack"). */
function onStackEffect(e: Rec): boolean {
  if (castSelf(e) || e['s'] === 'continuous') return true;
  if (e['s'] === 'restrict') return same(e['subject'], { ref: 'self' }) || e['action'] === 'preventDamage';
  if (e['s'] === 'costMod') return isRec(e['applies']) && isRec((e['applies'] as Rec)['spells']) && same(((e['applies'] as Rec)['spells'] as Rec)['targets'], { ref: 'self' });
  return false;
}
const selfEnters = (e: Rec): boolean => e['s'] === 'replace' && isRec(e['replaces']) && same({ ...(e['replaces'] as Rec) }, { ev: 'zoneChange', subject: { self: true }, to: 'battlefield' });

function checkZones(def: Rec): void {
  const zone = def['zone'];
  if (zone !== undefined && (!Array.isArray(zone) || zone.length === 0 || new Set(zone).size !== zone.length)) throw new NoRenderer('an ability zone list that is empty or names a zone twice');
  const zones = Array.isArray(zone) ? (zone as unknown[]).map(String) : [];
  const onStack = zones.includes('stack');
  if (def['kind'] === 'static') {
    const effects = Array.isArray(def['effects']) ? (def['effects'] as unknown[]).filter(isRec) : [];
    // (an alternative cost paid as the card is cast from another zone names that zone: "you may cast ~ from your graveyard by paying ...")
    const text = typeof def['text'] === 'string' ? def['text'] : '';
    const offStackAlternative = effects.every((e) => e['s'] === 'alternativeCost') && zones.length > 0 && zones.every((z) => z === 'graveyard' ? /\bfrom your graveyard\b/i.test(text) : z === 'exile' ? /\bfrom exile\b/i.test(text) : false);
    if (zone !== undefined && effects.some(castSelf) && !onStack && !offStackAlternative) throw new NoRenderer('an ability about casting the object itself that does not work on the stack (CR 601.2, 113.6)');
    if (zone !== undefined && effects.some((e) => e['s'] === 'costMod' && castSelf(e)) && !same(zones, ['stack'])) throw new NoRenderer('"this spell costs" that works elsewhere than on the stack (CR 601.2f)');
    if (same(zones, ['stack']) && !effects.every(onStackEffect)) throw new NoRenderer('a static ability that works only on the stack and is not about the spell itself (CR 113.6)');
    if (effects.length > 0 && effects.every(selfEnters) && zone !== undefined && !same([...zones].sort(), ['battlefield', 'stack'])) throw new NoRenderer('how the object itself enters, from a zone other than the stack and the battlefield (CR 614.12)');
  } else if (def['kind'] === 'triggered') {
    const trig = isRec(def['trigger']) && Array.isArray((def['trigger'] as Rec)['on']) ? ((def['trigger'] as Rec)['on'] as unknown[]) : [];
    const castsSelf = trig.some((e) => isRec(e) && e['ev'] === 'cast' && isRec(e['spell']) && (e['spell'] as Rec)['self'] === true);
    if ((castsSelf && zone !== undefined && !onStack) || (!castsSelf && onStack)) throw new NoRenderer(castsSelf ? '"when you cast this spell" that does not work on the stack (CR 603.6, 113.6)' : 'a triggered ability on the stack that is not "when you cast this spell"');
  } else if (onStack && !(def['kind'] === 'activated' && def['anyPlayer'] === true)) {
    throw new NoRenderer(`a ${String(def['kind'])} ability that works on the stack`);
  }
}

function checkRest(def: Rec): void {
  const used = new Set<string>();
  const usedIn = (node: unknown, out: Set<string>): Set<string> => {
    if (Array.isArray(node)) node.forEach((x) => usedIn(x, out));
    else if (isRec(node)) {
      if (node['ref'] === 'bound' && typeof node['name'] === 'string') out.add(node['name']);
      for (const k of Object.keys(node)) usedIn(node[k], out);
    }
    return out;
  };
  usedIn(def, used);
  // the names a step gives (its `as`, and a name field such as revealUntil's `revealed`) are tied to the names it reads
  const parent = new Map<string, string>();
  const find = (x: string): string => { let r = x; while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!; return r; };
  const join = (a: string, b: string): void => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  const declared = new Set<string>();
  const steps = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(steps);
    else if (isRec(node)) {
      if (typeof node['op'] === 'string') {
        const names = Object.entries(node).filter(([k, v]) => k !== 'op' && typeof v === 'string' && (k === 'as' || used.has(v))).map(([, v]) => v as string);
        for (const n of names) declared.add(n);
        const reads = [...usedIn(node, new Set())];
        for (const n of names) for (const r of [...reads, ...names]) join(n, r);
      }
      for (const k of Object.keys(node)) steps(node[k]);
    }
  };
  steps(def);
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(visit);
    else if (isRec(node)) {
      const is = node['is'];
      const not = node['not'];
      if (isRec(is) && is['ref'] === 'bound' && typeof is['name'] === 'string' && isRec(not) && Object.keys(not).length === 1 && isRec(not['is'])) {
        const ni = not['is'] as Rec;
        const chosen = ni['ref'] === 'bound' ? [ni['name']] : ni['ref'] === 'union' && Array.isArray(ni['of']) ? (ni['of'] as unknown[]).map((o) => (isRec(o) && o['ref'] === 'bound' ? o['name'] : undefined)) : [];
        const group = is['name'];
        for (const c of chosen) {
          if (typeof c !== 'string') continue;
          if (c === group) throw new NoRenderer('"the rest" of a group less the group itself');
          if (declared.has(c) && declared.has(group) && find(c) !== find(group)) throw new NoRenderer(`"the rest" of the group ${group} less ${c}, which was not chosen from it (CR 608.2c)`);
        }
      }
      for (const k of Object.keys(node)) visit(node[k]);
    }
  };
  visit(def);
}

function checkMovedTargets(def: Rec): void {
  const ACTS = ['what', 'on', 'affects'];
  const actsOn = (node: unknown, ids: Set<string>): boolean => {
    if (Array.isArray(node)) return node.some((x) => actsOn(x, ids));
    if (!isRec(node) || isNestedAbility(node)) return false;
    for (const k of ACTS) {
      const v = node[k];
      if (isRec(v) && v['ref'] === 'target' && typeof v['id'] === 'string' && ids.has(v['id'])) return true;
    }
    return Object.keys(node).some((k) => actsOn(node[k], ids));
  };
  const lists = (node: unknown, root: boolean): void => {
    if (Array.isArray(node)) {
      if (node.some((x) => isRec(x) && typeof x['op'] === 'string')) {
        const moved = new Set<string>();
        for (const step of node) {
          if (!isRec(step)) continue;
          if (moved.size > 0 && actsOn(step, moved)) throw new NoRenderer('an instruction on a target after another moved it: the moved object is the name that move gave (CR 400.7)');
          const w = step['what'];
          if (step['op'] === 'move' && typeof step['as'] === 'string' && isRec(w) && w['ref'] === 'target' && typeof w['id'] === 'string') moved.add(w['id']);
        }
      }
      for (const x of node) lists(x, false);
    } else if (isRec(node) && (root || !isNestedAbility(node))) {
      for (const k of Object.keys(node)) lists(node[k], false);
    }
  };
  lists(def, true);
}

export function checkConsistency(def: AbilityDef): void {
  if (!isRec(def)) throw new NoRenderer('ability that is not an object');
  const d = def as unknown as Rec;
  // display fields may be absent (design 12.3), and so may a required field the renderer reads with its default; a value of the wrong kind is refused
  const schema = schemaIssues(def, undefined, { stored: true }).filter((i) => !i.message.startsWith('missing required property'));
  if (schema.length > 0) throw new NoRenderer(`an ability not of the model's shape (${schema[0]!.path || '/'}: ${schema[0]!.message})`);
  checkMana(d);
  checkStepNames(d);
  checkTargets(d);
  checkZones(d);
  checkRest(d);
  checkMovedTargets(d);
  // the abilities it grants, its tokens', its levels': each is checked as an ability of its own
  const nested = (node: unknown, root: boolean): void => {
    if (Array.isArray(node)) node.forEach((x) => nested(x, false));
    else if (isRec(node)) {
      if (!root && isNestedAbility(node) && node['kind'] !== 'keyword' && node['kind'] !== 'manual') { nestedChecks(node); return; }
      for (const k of Object.keys(node)) nested(node[k], false);
    }
  };
  nested(d, true);
}

function nestedChecks(d: Rec): void {
  checkMana(d);
  checkStepNames(d);
  checkTargets(d);
  checkZones(d);
  checkRest(d);
  checkMovedTargets(d);
}
