/**
 * edh-d-31 (CR 605.1a, 605.3b, 603.7, 614.1c; Chocobo Camp, Yuna Grand Summoner, Brass Infiniscope): beside adding mana, a mana ability may also set up a waiting
 * effect of the turn, "When you next cast a creature spell this turn, that creature enters with two additional +1/+1 counters on it." or "..., you draw a card
 * and gain half X life, rounded down.": a delayed triggered ability (CR 603.7) created as the mana ability resolves; it does not add to or change the mana, and
 * the mana ability still has no target (CR 605.1a). Pure shape check, shared by parser/lower/ability.ts#onlyAddMana, model/cap-walk.ts and model/lint-nodes.ts
 * (the walker imports no handler, design 5.4): a `delay` step that waits for the next spell of its controller of some description, ends with the turn, fires once,
 * and does only: gives the spell an additional-counters enters replacement, draws a fixed number of cards, or gains life.
 */
const rec = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** One instruction of the waiting effect: the enters replacement of the spell, a fixed draw, or life gained by the controller. */
function riderDoStep(s: unknown): boolean {
  const st = rec(s);
  if (st['guard'] !== undefined || st['as'] !== undefined) return false;
  const who = rec(st['who']);
  const you = who['ref'] === 'you' && Object.keys(who).length === 1;
  if (st['op'] === 'draw') return you && typeof st['count'] === 'number';
  if (st['op'] === 'gainLife') return you && st['also'] === undefined && (typeof st['amount'] === 'number' || typeof st['amount'] === 'object');
  if (st['op'] !== 'effect') return false;
  const d = rec(st['duration']);
  const effects = arr(st['effects']);
  const e = rec(effects[0]);
  const body = rec(e['body']);
  const replaces = rec(e['replaces']);
  const subject = rec(rec(replaces['subject'])['is']);
  return d['d'] === 'permanent' && effects.length === 1 && e['s'] === 'replace' && replaces['ev'] === 'zoneChange' && replaces['to'] === 'battlefield'
    && subject['ref'] === 'event' && subject['role'] === 'spell' && body['b'] === 'enters' && Object.keys(body).every((k) => k === 'b' || k === 'counters') && arr(body['counters']).length > 0;
}

/**
 * edh-k-24 (CR 605.3b, 603.7, 202.3, 406.1, 601.2; Codie, Vociferous Codex): "When you next cast a spell this turn, exile cards from the top of your library until you exile an instant or sorcery card with
 * lesser mana value. Until end of turn, you may cast that card without paying its mana cost. Put each other card exiled this way on the bottom of your library in a random order.": exactly these three
 * instructions of its controller, in this order, naming each other (the card the exile stopped at, then the rest): the exile until a card of some description with a mana value less than the spell cast
 * (the event's spell), a permission until end of turn to cast that card without paying its mana cost, and the move of every other exiled card to the bottom of the library in a random order.
 */
function riderExileUntilCast(steps: unknown[]): boolean {
  if (steps.length !== 3) return false;
  const [a, b, c] = [rec(steps[0]), rec(steps[1]), rec(steps[2])];
  const you = (v: unknown): boolean => { const r = rec(v); return r['ref'] === 'you' && Object.keys(r).length === 1; };
  const bound = (v: unknown, name: string): boolean => { const r = rec(v); return r['ref'] === 'bound' && r['name'] === name && Object.keys(r).length === 2; };
  const keysIn = (o: Record<string, unknown>, ok: string[]): boolean => Object.keys(o).every((k) => ok.includes(k));
  const stop = a['as'];
  const all = a['exiled'];
  if (typeof stop !== 'string' || typeof all !== 'string' || stop === '' || all === '' || stop === all) return false;
  // 1. exile until (the filter's only comparison with the cast spell is a mana value below it)
  const f = rec(a['filter']);
  const mv = rec(f['manaValue']);
  const val = rec(mv['value']);
  const of = rec(val['of']);
  if (a['op'] !== 'exileUntil' || !you(a['who']) || !keysIn(a, ['op', 'who', 'filter', 'as', 'exiled', 'src', 'span']) || a['guard'] !== undefined) return false;
  if (mv['op'] !== '<' || val['q'] !== 'stat' || val['stat'] !== 'manaValue' || of['ref'] !== 'event' || of['role'] !== 'spell' || Object.keys(of).length !== 2 || Object.keys(val).length !== 3 || Object.keys(mv).length !== 2) return false;
  if (f['anyOf'] === undefined && f['types'] === undefined) return false;
  // 2. the permission for the card the exile stopped at, until end of turn, free
  const e = arr(b['effects']);
  const p = rec(e[0]);
  const costChange = rec(p['costChange']);
  const permitOf = rec(rec(p['of'])['is']);
  if (b['op'] !== 'effect' || !keysIn(b, ['op', 'duration', 'effects', 'src', 'span']) || rec(b['duration'])['d'] !== 'endOfTurn' || Object.keys(rec(b['duration'])).length !== 1 || e.length !== 1) return false;
  if (p['s'] !== 'permit' || !you(p['who']) || p['action'] !== 'cast' || !keysIn(p, ['s', 'who', 'action', 'of', 'costChange']) || !bound(permitOf, stop) || Object.keys(rec(p['of'])).length !== 1) return false;
  if (costChange['kind'] !== 'set' || Object.keys(costChange).length !== 2 || Object.keys(rec(costChange['cost'])).length !== 0) return false;
  // 3. the other exiled cards, still in exile, to the bottom of the library in a random order
  const w = rec(rec(c['what'])['filter']);
  const to = rec(c['to']);
  return c['op'] === 'move' && keysIn(c, ['op', 'what', 'to', 'src', 'span']) && rec(c['what'])['ref'] === 'each' && Object.keys(rec(c['what'])).length === 2
    && bound(w['is'], all) && bound(rec(w['not'])['is'], stop) && Object.keys(rec(w['not'])).length === 1 && w['zone'] === 'exile' && Object.keys(w).length === 3
    && to['zone'] === 'library' && to['position'] === 'bottom' && to['order'] === 'random' && Object.keys(to).length === 3 && to['owner'] === undefined;
}

/** Is the step a waiting effect for the next spell its controller casts this turn, of the one shape above? */
export function isNextCastRider(s: unknown): boolean {
  const st = rec(s);
  if (st['op'] !== 'delay' || st['guard'] !== undefined || st['as'] !== undefined || st['once'] !== true || st['batch'] !== undefined || st['wholeBatch'] !== undefined) return false;
  if (arr(st['targets']).length > 0 || st['capture'] !== undefined) return false;
  const when = rec(st['when']);
  const ev = rec(when['event']);
  if (when['at'] !== 'event' || ev['ev'] !== 'cast' || ev['player'] !== 'you') return false;
  const dur = rec(st['duration']);
  if (dur['d'] !== 'endOfTurn') return false;
  const steps = arr(st['do']);
  return steps.length > 0 && (steps.every(riderDoStep) || riderExileUntilCast(steps));
}
